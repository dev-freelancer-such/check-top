import {
  rankGroupPageSchema,
  rankGroupSchema,
  rankRunDetailSchema,
  rankRunPageSchema,
  rankRunSummarySchema,
  siteHealthSchema,
  type Paginated,
  type RankRunSummary,
} from '@check-top/shared'

import {
  EXTENSION_MESSAGE_SOURCE,
  RankRowStatusEnum,
  type RankRowStatusEnumType,
} from './rank-checker.constants'
import type {
  ExtensionMessageType,
  KeywordRankingInterface,
  RankGroupInterface,
  RankResultDto,
  RankRowInterface,
  RankRunDetailModel,
  RankRunSummaryModel,
  SiteHealthInterface,
} from './rank-checker.types'

import { isCount, isRecord } from '@/lib/guards'

/**
 * Mọi dữ liệu đi vào từ bên ngoài (extension, localStorage, API) đều qua đây:
 * kiểm tra đủ kiểu trước khi dùng. Sai shape → `null` / bỏ qua / throw.
 */

export class InvalidDataError extends Error {
  constructor(resource: string) {
    super(`Invalid data: ${resource}`)
    this.name = 'InvalidDataError'
  }
}

const ROW_STATUSES: readonly string[] = Object.values(RankRowStatusEnum)

function isRowStatus(input: unknown): input is RankRowStatusEnumType {
  return typeof input === 'string' && ROW_STATUSES.includes(input)
}

function toNullableString(input: unknown): string | null {
  return typeof input === 'string' ? input : null
}

function toPosition(input: unknown): number | null {
  return isCount(input) ? input : null
}

// ─── Kết quả / tình trạng site ──────────────────────────────────────────────

export function parseRow(input: unknown): RankRowInterface | null {
  if (!isRecord(input)) return null
  const { id, keyword, keywordIndex, domain, position, url, status } = input
  if (
    typeof id !== 'string' ||
    typeof keyword !== 'string' ||
    !isCount(keywordIndex) ||
    typeof domain !== 'string' ||
    !isRowStatus(status)
  ) {
    return null
  }
  return {
    id,
    keyword,
    keywordIndex,
    domain,
    position: toPosition(position),
    url: toNullableString(url),
    status,
  }
}

/**
 * Extension có thể gửi thiếu field phụ → điền mặc định thay vì bỏ cả bản ghi;
 * phần còn lại theo đúng `siteHealthSchema` dùng chung với API.
 */
const lenientSiteHealthSchema = siteHealthSchema.extend({
  httpStatus: siteHealthSchema.shape.httpStatus.catch(null),
  finalUrl: siteHealthSchema.shape.finalUrl.catch(null),
  message: siteHealthSchema.shape.message.catch(''),
  checkedAt: siteHealthSchema.shape.checkedAt.catch(() =>
    new Date().toISOString(),
  ),
})

function parseSiteHealth(input: unknown): SiteHealthInterface | null {
  const result = lenientSiteHealthSchema.safeParse(input)
  return result.success ? result.data : null
}

export function parseSiteHealthList(input: unknown): SiteHealthInterface[] {
  if (!Array.isArray(input)) return []
  return input.map(parseSiteHealth).filter((item) => item !== null)
}

// ─── Group ──────────────────────────────────────────────────────────────────

/** Validate bằng `rankGroupSchema` (@check-top/shared). */
export function parseRankGroup(input: unknown): RankGroupInterface | null {
  const result = rankGroupSchema.safeParse(input)
  return result.success ? result.data : null
}

// ─── Lịch sử ────────────────────────────────────────────────────────────────

function toSummaryModel(summary: RankRunSummary): RankRunSummaryModel {
  return {
    id: summary.id,
    createdAt: new Date(summary.createdAt),
    depth: summary.depth,
    hl: summary.hl,
    gl: summary.gl,
    isCancelled: summary.isCancelled,
    keywordCount: summary.keywordCount,
    domainCount: summary.domainCount,
    rankedPairs: summary.rankedPairs,
    top10Pairs: summary.top10Pairs,
    averagePosition: summary.averagePosition,
    owner: summary.owner ?? null,
  }
}

/** Validate bằng `rankRunSummarySchema` (@check-top/shared). */
export function parseRunSummary(input: unknown): RankRunSummaryModel {
  const result = rankRunSummarySchema.safeParse(input)
  if (!result.success) throw new InvalidDataError('rank run')
  return toSummaryModel(result.data)
}

function toRows(results: readonly RankResultDto[]): RankRowInterface[] {
  const keywordIndexes = new Map<string, number>()
  return results.map((result) => {
    const keywordIndex =
      keywordIndexes.get(result.keyword) ?? keywordIndexes.size
    keywordIndexes.set(result.keyword, keywordIndex)
    return {
      id: `${keywordIndex}::${result.domain}`,
      keywordIndex,
      ...result,
      status: RankRowStatusEnum.DONE,
    }
  })
}

/** 1 trang lịch sử — validate bằng `rankRunPageSchema` (@check-top/shared). */
export function parseRunPage(input: unknown): Paginated<RankRunSummaryModel> {
  const result = rankRunPageSchema.safeParse(input)
  if (!result.success) throw new InvalidDataError('rank run page')
  return { ...result.data, items: result.data.items.map(toSummaryModel) }
}

/** 1 trang group — validate bằng `rankGroupPageSchema` (@check-top/shared). */
export function parseRankGroupPage(
  input: unknown,
): Paginated<RankGroupInterface> {
  const result = rankGroupPageSchema.safeParse(input)
  if (!result.success) throw new InvalidDataError('rank group page')
  return result.data
}

/** Validate bằng `rankRunDetailSchema` (@check-top/shared). */
export function parseRunDetail(input: unknown): RankRunDetailModel {
  const result = rankRunDetailSchema.safeParse(input)
  if (!result.success) throw new InvalidDataError('rank run')
  return {
    ...toSummaryModel(result.data),
    rows: toRows(result.data.results),
    siteHealth: result.data.siteHealth,
  }
}

// ─── Extension (window.postMessage) ─────────────────────────────────────────

function parseRanking(input: unknown): KeywordRankingInterface | null {
  if (!isRecord(input) || typeof input.domain !== 'string') return null
  return {
    domain: input.domain,
    position: toPosition(input.position),
    url: toNullableString(input.url),
  }
}

export function parseExtensionMessage(
  input: unknown,
): ExtensionMessageType | null {
  if (!isRecord(input) || input.source !== EXTENSION_MESSAGE_SOURCE) {
    return null
  }
  const payload = isRecord(input.payload) ? input.payload : {}
  const message = typeof payload.message === 'string' ? payload.message : ''

  switch (input.type) {
    case 'PONG':
    case 'VERIFICATION_REQUIRED':
    case 'VERIFICATION_RESOLVED':
    case 'DISCONNECTED':
      return { type: input.type }
    case 'STARTED':
      return isCount(payload.totalKeywords)
        ? { type: 'STARTED', totalKeywords: payload.totalKeywords }
        : null
    case 'PROGRESS':
      return typeof payload.keyword === 'string' &&
        isCount(payload.keywordIndex) &&
        isCount(payload.page)
        ? {
            type: 'PROGRESS',
            keyword: payload.keyword,
            keywordIndex: payload.keywordIndex,
            page: payload.page,
          }
        : null
    case 'KEYWORD_RESULT':
      return isCount(payload.keywordIndex) &&
        isCount(payload.scanned) &&
        Array.isArray(payload.rankings)
        ? {
            type: 'KEYWORD_RESULT',
            keywordIndex: payload.keywordIndex,
            scanned: payload.scanned,
            rankings: payload.rankings
              .map(parseRanking)
              .filter((ranking) => ranking !== null),
          }
        : null
    case 'KEYWORD_ERROR':
      return isCount(payload.keywordIndex)
        ? { type: 'KEYWORD_ERROR', keywordIndex: payload.keywordIndex, message }
        : null
    case 'SITE_STATUS': {
      const health = parseSiteHealth(payload)
      return health ? { type: 'SITE_STATUS', ...health } : null
    }
    case 'FINISHED':
      return { type: 'FINISHED', isCancelled: payload.isCancelled === true }
    case 'ERROR':
      return { type: 'ERROR', message }
    default:
      return null
  }
}
