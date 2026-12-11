import type { Prisma } from '../../generated/prisma/client.ts'
import { notFound } from '../../lib/http-error.ts'
import { fromJsonList, toJsonList } from '../../lib/json-list.ts'
import { prisma } from '../../lib/prisma.ts'

import { getDomainStats } from '../../lib/rank-metrics.ts'

import {
  toPaginated,
  type CreateRankRunInput,
  type RankRunListQuery,
} from '@check-top/shared'

/**
 * Ghi / xoá: chỉ lượt của chính user. Đọc: thêm phạm vi của super admin
 * (`userId` undefined = mọi user) — controller quyết định qua `resolveReadScope`.
 */

/**
 * D1: tối đa ~2MB/dòng và giới hạn số câu lệnh mỗi request → kết quả được nén
 * thành tuple `[keywordIndex, domainIndex, position, url]` rồi chia khúc ~500KB.
 */
const CHUNK_MAX_CHARS = 500_000

type ResultTuple = [number, number, number | null, string | null]

export interface RankResult {
  keyword: string
  domain: string
  position: number | null
  url: string | null
}

const SUMMARY_SELECT = {
  id: true,
  createdAt: true,
  depth: true,
  hl: true,
  gl: true,
  isCancelled: true,
  keywordCount: true,
  domainCount: true,
  keywordsWithTop10: true,
  rankedPairs: true,
  top10Pairs: true,
  averagePosition: true,
  user: { select: { id: true, username: true, fullName: true } },
} as const

type SummaryRow = Prisma.RankRunGetPayload<{ select: typeof SUMMARY_SELECT }>

function toSummary<TRow extends SummaryRow>(row: TRow) {
  const { user, ...summary } = row
  return { ...summary, owner: user }
}

/** Danh sách không trùng, giữ thứ tự; trả kèm map value → index. */
function buildIndex(values: Iterable<string>) {
  const list: string[] = []
  const indexes = new Map<string, number>()
  for (const value of values) {
    if (indexes.has(value)) continue
    indexes.set(value, list.length)
    list.push(value)
  }
  return { list, indexes }
}

function encodeChunks(
  results: readonly RankResult[],
  keywordIndexes: ReadonlyMap<string, number>,
  domainIndexes: ReadonlyMap<string, number>,
): string[] {
  const chunks: string[] = []
  let parts: string[] = []
  let size = 2
  for (const result of results) {
    const tuple: ResultTuple = [
      keywordIndexes.get(result.keyword) ?? 0,
      domainIndexes.get(result.domain) ?? 0,
      result.position,
      result.url,
    ]
    const part = JSON.stringify(tuple)
    if (parts.length > 0 && size + part.length + 1 > CHUNK_MAX_CHARS) {
      chunks.push(`[${parts.join(',')}]`)
      parts = []
      size = 2
    }
    parts.push(part)
    size += part.length + 1
  }
  if (parts.length > 0) chunks.push(`[${parts.join(',')}]`)
  return chunks
}

function decodeChunk(
  data: string,
  keywords: readonly string[],
  domains: readonly string[],
): RankResult[] {
  const tuples = JSON.parse(data) as ResultTuple[]
  return tuples.map(([keywordIndex, domainIndex, position, url]) => ({
    keyword: keywords[keywordIndex] ?? '',
    domain: domains[domainIndex] ?? '',
    position,
    url,
  }))
}

function parseSiteHealth(raw: string): unknown[] {
  try {
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

/**
 * 1 trang lịch sử; sắp theo field yêu cầu, hoà thì mới nhất trước.
 * `userId` undefined = mọi user (super admin — xem `resolveReadScope`).
 */
export async function listRankRuns(
  userId: string | undefined,
  query: RankRunListQuery,
) {
  const where = userId ? { userId } : {}
  const [items, total] = await Promise.all([
    prisma.rankRun.findMany({
      where,
      select: SUMMARY_SELECT,
      orderBy: [
        { [query.sort]: query.order },
        ...(query.sort === 'createdAt' ? [] : [{ createdAt: 'desc' as const }]),
      ],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.rankRun.count({ where }),
  ])
  return toPaginated(items.map(toSummary), total, query)
}

/** `userId` undefined = lượt của bất kỳ user nào (super admin). */
export async function getRankRun(userId: string | undefined, id: string) {
  const run = await prisma.rankRun.findFirst({
    where: userId ? { id, userId } : { id },
    select: {
      ...SUMMARY_SELECT,
      keywords: true,
      domains: true,
      siteHealth: true,
      chunks: { select: { data: true }, orderBy: { seq: 'asc' } },
    },
  })
  if (!run) throw notFound('Rank run')
  const { keywords, domains, chunks, siteHealth, ...summary } = run
  const keywordList = fromJsonList(keywords)
  const domainList = fromJsonList(domains)
  return {
    ...toSummary(summary),
    siteHealth: parseSiteHealth(siteHealth),
    results: chunks.flatMap((chunk) =>
      decodeChunk(chunk.data, keywordList, domainList),
    ),
  }
}

export async function createRankRun(userId: string, input: CreateRankRunInput) {
  const keywordIndex = buildIndex([
    ...input.keywords,
    ...input.results.map((result) => result.keyword),
  ])
  const domainIndex = buildIndex([
    ...input.domains,
    ...input.results.map((result) => result.domain),
  ])
  const positions = input.results
    .map((result) => result.position)
    .filter((position) => position !== null)
  const keywordsWithTop10 = new Set(
    input.results
      .filter((result) => result.position !== null && result.position <= 10)
      .map((result) => result.keyword),
  ).size

  const run = await prisma.rankRun.create({
    select: SUMMARY_SELECT,
    data: {
      userId,
      startedAt: new Date(input.startedAt),
      depth: input.depth,
      hl: input.hl,
      gl: input.gl,
      isCancelled: input.isCancelled,
      keywords: toJsonList(keywordIndex.list),
      domains: toJsonList(domainIndex.list),
      keywordCount: new Set(input.results.map((result) => result.keyword)).size,
      domainCount: new Set(input.domains).size,
      resultCount: input.results.length,
      rankedPairs: positions.length,
      top10Pairs: positions.filter((position) => position <= 10).length,
      keywordsWithTop10,
      siteHealth: JSON.stringify(input.siteHealth),
      averagePosition:
        positions.length > 0
          ? positions.reduce((sum, position) => sum + position, 0) /
            positions.length
          : null,
    },
  })

  // D1 không có interactive transaction → lỗi giữa chừng thì xoá run (cascade chunk)
  try {
    const chunks = encodeChunks(
      input.results,
      keywordIndex.indexes,
      domainIndex.indexes,
    )
    for (const [seq, data] of chunks.entries()) {
      await prisma.rankRunChunk.create({ data: { runId: run.id, seq, data } })
    }
    await insertDomainStats(run.id, userId, input)
  } catch (error) {
    await prisma.rankRun.delete({ where: { id: run.id } }).catch(() => null)
    throw error
  }
  return toSummary(run)
}

/**
 * Lưu số liệu từng domain (bảng phân tích) bằng 1 câu lệnh: gửi JSON 1 tham số
 * rồi bung bằng `json_each` — tránh giới hạn 100 tham số/câu lệnh của D1.
 */
async function insertDomainStats(
  runId: string,
  userId: string,
  input: CreateRankRunInput,
): Promise<void> {
  const siteStatusByDomain = new Map(
    input.siteHealth.map((health) => [health.domain, health.status]),
  )
  const stats = getDomainStats(input.results).map((stat) => ({
    ...stat,
    siteStatus: siteStatusByDomain.get(stat.domain) ?? null,
  }))
  if (stats.length === 0) return
  await prisma.$executeRaw`
    INSERT INTO rank_run_domain_stats (
      run_id, user_id, domain, checked_at, checked_keywords, ranked_keywords,
      top3_keywords, top10_keywords, average_position, best_position,
      estimated_clicks, site_status
    )
    SELECT
      ${runId}, ${userId},
      json_extract(value, '$.domain'),
      (SELECT created_at FROM rank_runs WHERE id = ${runId}),
      json_extract(value, '$.checkedKeywords'),
      json_extract(value, '$.rankedKeywords'),
      json_extract(value, '$.top3Keywords'),
      json_extract(value, '$.top10Keywords'),
      json_extract(value, '$.averagePosition'),
      json_extract(value, '$.bestPosition'),
      json_extract(value, '$.estimatedClicks'),
      json_extract(value, '$.siteStatus')
    FROM json_each(${JSON.stringify(stats)})
  `
}

export async function deleteRankRun(userId: string, id: string) {
  const { count } = await prisma.rankRun.deleteMany({ where: { id, userId } })
  if (count === 0) throw notFound('Rank run')
}
