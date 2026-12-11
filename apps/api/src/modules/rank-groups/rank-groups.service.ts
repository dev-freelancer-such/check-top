import {
  getDuplicateGroupName,
  MAX_LIST_ALL,
  RANK_GROUP_ERROR_MESSAGES,
  RANK_GROUP_VALIDATION_MESSAGES,
  toPaginated,
  type Paginated,
  type RankGroup,
  type RankGroupDraft,
  type RankGroupListQuery,
  type RankGroupUpdate,
} from '@check-top/shared'

import { Prisma } from '../../generated/prisma/client.ts'
import { HttpError } from '../../lib/http-error.ts'
import { fromJsonList } from '../../lib/json-list.ts'
import { prisma } from '../../lib/prisma.ts'

import {
  GROUP_SELECT,
  toGroupColumns,
  toNameKey,
  toRankGroup,
  toSearchKey,
  type RankGroupRow,
} from './rank-groups.mapper.ts'

/**
 * Nghiệp vụ group. Mọi hàm nhận `userId` và chỉ đụng tới group của user đó;
 * group của user khác coi như không tồn tại (404) để không lộ id.
 */

function groupNotFound(): HttpError {
  return new HttpError(404, RANK_GROUP_ERROR_MESSAGES.notFound)
}

/** field sort (API) → cột Prisma / cột SQL (whitelist, không nhận chuỗi tự do) */
const SORT_COLUMNS = {
  updatedAt: { prisma: 'updatedAt', sql: 'updated_at' },
  createdAt: { prisma: 'createdAt', sql: 'created_at' },
  name: { prisma: 'nameSort', sql: 'name_sort' },
} as const

async function assertNameAvailable(
  userId: string,
  name: string,
  exceptId?: string,
): Promise<void> {
  const existing = await prisma.rankGroup.findUnique({
    where: { userId_nameKey: { userId, nameKey: toNameKey(name) } },
    select: { id: true },
  })
  if (existing && existing.id !== exceptId) {
    throw new HttpError(409, RANK_GROUP_ERROR_MESSAGES.nameTaken)
  }
}

async function findOwnGroup(userId: string, id: string) {
  const group = await prisma.rankGroup.findFirst({
    where: { id, userId },
    select: { name: true, domains: true, keywords: true, updatedAt: true },
  })
  if (!group) throw groupNotFound()
  return group
}

/** DATETIME đọc bằng raw SQL có thể là số (ms) hoặc chuỗi tuỳ cách ghi. */
function toDate(value: unknown): Date {
  if (value instanceof Date) return value
  if (typeof value === 'number' || typeof value === 'bigint') {
    return new Date(Number(value))
  }
  return new Date(String(value))
}

/**
 * Tìm bằng `instr()` trên cột `search_text`: không phân biệt hoa thường tiếng Việt
 * (đã hạ chữ lúc ghi) và không coi `%` `_` là ký tự đại diện như LIKE.
 */
async function searchRankGroups(
  userId: string,
  query: RankGroupListQuery,
  needle: string,
): Promise<Paginated<RankGroup>> {
  const column = Prisma.raw(SORT_COLUMNS[query.sort].sql)
  const direction = Prisma.raw(query.order === 'asc' ? 'ASC' : 'DESC')
  const offset = (query.page - 1) * query.pageSize
  const [rows, countRows] = await Promise.all([
    prisma.$queryRaw<Record<string, unknown>[]>`
      SELECT id, name, domains, keywords, updated_at
      FROM rank_groups
      WHERE user_id = ${userId} AND instr(search_text, ${needle}) > 0
      ORDER BY ${column} ${direction}, name_key ASC, created_at ASC
      LIMIT ${query.pageSize} OFFSET ${offset}
    `,
    prisma.$queryRaw<{ total: number | bigint }[]>`
      SELECT count(*) AS total
      FROM rank_groups
      WHERE user_id = ${userId} AND instr(search_text, ${needle}) > 0
    `,
  ])
  const items = rows.map((row) =>
    toRankGroup({
      id: String(row.id),
      name: String(row.name),
      domains: String(row.domains),
      keywords: String(row.keywords),
      updatedAt: toDate(row.updated_at),
    } satisfies RankGroupRow),
  )
  return toPaginated(items, Number(countRows[0]?.total ?? 0), query)
}

/** 1 trang group; `q` tìm trong tên, domain, keyword. */
export async function listRankGroups(
  userId: string,
  query: RankGroupListQuery,
): Promise<Paginated<RankGroup>> {
  const needle = query.q ? toSearchKey(query.q) : ''
  if (needle) return searchRankGroups(userId, query, needle)
  const where = { userId }
  const [rows, total] = await Promise.all([
    prisma.rankGroup.findMany({
      where,
      select: GROUP_SELECT,
      orderBy: [
        { [SORT_COLUMNS[query.sort].prisma]: query.order },
        { nameKey: 'asc' },
        { createdAt: 'asc' },
      ],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.rankGroup.count({ where }),
  ])
  return toPaginated(rows.map(toRankGroup), total, query)
}

/** Mọi group (ô chọn group ở form kiểm tra), theo tên. */
export async function listAllRankGroups(userId: string): Promise<RankGroup[]> {
  const rows = await prisma.rankGroup.findMany({
    where: { userId },
    select: GROUP_SELECT,
    orderBy: [{ nameSort: 'asc' }, { nameKey: 'asc' }],
    take: MAX_LIST_ALL,
  })
  return rows.map(toRankGroup)
}

export async function getRankGroup(
  userId: string,
  id: string,
): Promise<RankGroup> {
  const row = await prisma.rankGroup.findFirst({
    where: { id, userId },
    select: GROUP_SELECT,
  })
  if (!row) throw groupNotFound()
  return toRankGroup(row)
}

export async function createRankGroup(
  userId: string,
  input: RankGroupDraft,
): Promise<RankGroup> {
  await assertNameAvailable(userId, input.name)
  const row = await prisma.rankGroup.create({
    select: GROUP_SELECT,
    data: { userId, ...toGroupColumns(input) },
  })
  return toRankGroup(row)
}

/**
 * Sửa 1 phần; kết quả sau khi sửa vẫn phải có ≥ 1 domain hoặc keyword.
 * Có `expectedUpdatedAt` mà group đã bị sửa ở nơi khác → 409 (không ghi đè).
 */
export async function updateRankGroup(
  userId: string,
  id: string,
  patch: RankGroupUpdate,
): Promise<RankGroup> {
  const current = await findOwnGroup(userId, id)
  if (
    patch.expectedUpdatedAt !== undefined &&
    current.updatedAt.toISOString() !== patch.expectedUpdatedAt
  ) {
    throw new HttpError(409, RANK_GROUP_ERROR_MESSAGES.conflict)
  }
  const next = {
    name: patch.name ?? current.name,
    domains: patch.domains ?? fromJsonList(current.domains),
    keywords: patch.keywords ?? fromJsonList(current.keywords),
  }
  if (next.domains.length + next.keywords.length === 0) {
    throw new HttpError(400, RANK_GROUP_VALIDATION_MESSAGES.empty)
  }
  if (patch.name !== undefined) {
    await assertNameAvailable(userId, next.name, id)
  }
  const row = await prisma.rankGroup.update({
    where: { id },
    select: GROUP_SELECT,
    data: toGroupColumns(next),
  })
  return toRankGroup(row)
}

/** Nhân bản group (tên tự thêm "(bản sao)", không trùng). */
export async function duplicateRankGroup(
  userId: string,
  id: string,
): Promise<RankGroup> {
  const source = await findOwnGroup(userId, id)
  const takenRows = await prisma.rankGroup.findMany({
    where: { userId },
    select: { nameKey: true },
  })
  const takenKeys = new Set(takenRows.map((row) => row.nameKey))
  const name = getDuplicateGroupName(source.name, (candidate) =>
    takenKeys.has(toNameKey(candidate)),
  )
  const row = await prisma.rankGroup.create({
    select: GROUP_SELECT,
    data: {
      userId,
      ...toGroupColumns({
        name,
        domains: fromJsonList(source.domains),
        keywords: fromJsonList(source.keywords),
      }),
    },
  })
  return toRankGroup(row)
}

/** D1: tối đa 100 tham số / câu lệnh → `IN (...)` chia đợt (chừa chỗ cho `userId`). */
const DELETE_BATCH_SIZE = 90

/** Xoá nhiều group của user; id không thuộc user bị bỏ qua. */
export async function bulkDeleteRankGroups(
  userId: string,
  ids: string[],
): Promise<{ deleted: number }> {
  let deleted = 0
  for (let start = 0; start < ids.length; start += DELETE_BATCH_SIZE) {
    const { count } = await prisma.rankGroup.deleteMany({
      where: {
        userId,
        id: { in: ids.slice(start, start + DELETE_BATCH_SIZE) },
      },
    })
    deleted += count
  }
  return { deleted }
}

export async function deleteRankGroup(userId: string, id: string) {
  const { count } = await prisma.rankGroup.deleteMany({ where: { id, userId } })
  if (count === 0) throw groupNotFound()
}
