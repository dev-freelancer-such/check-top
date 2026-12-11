import {
  getDuplicateGroupName,
  getGroupNameKey,
  getGroupNameSortKey,
  paginateInMemory,
  RANK_GROUP_ERROR_MESSAGES,
  RANK_GROUP_VALIDATION_MESSAGES,
  rankGroupBulkDeleteSchema,
  rankGroupDraftSchema,
  rankGroupUpdateSchema,
  type RankGroupListQuery,
  type RankRunListQuery,
} from '@check-top/shared'
import type { z } from 'zod'

import type { CreateRankRunDto } from './rank-checker.types'

import { ApiError } from '@/core/http'
import { getUserScopedKey } from '@/core/user-scope'

/**
 * Mock backend (khi chưa có VITE_API_BASE_URL): lưu localStorage, trả JSON
 * đúng shape API thật để đi chung đường parse/validate trong `rank-checker.api`.
 * Key localStorage gắn theo user đang đăng nhập (`getUserScopedKey`).
 */

const RUNS_STORAGE_KEY = 'check-top.mock-api.rank-runs.v1'
const GROUPS_STORAGE_KEY = 'check-top.rank-checker.groups.v1'
const MOCK_LATENCY_MS = 250
const MAX_STORED_RUNS = 100
const MAX_STORED_RESULTS = 20000

function wait(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, MOCK_LATENCY_MS))
}

function readList(storageKey: string): Record<string, unknown>[] {
  try {
    const raw = localStorage.getItem(getUserScopedKey(storageKey))
    const parsed: unknown = raw ? JSON.parse(raw) : []
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (item): item is Record<string, unknown> =>
        typeof item === 'object' && item !== null,
    )
  } catch (error) {
    console.warn(`Cannot read ${storageKey}`, error)
    return []
  }
}

function writeList(storageKey: string, items: readonly unknown[]): void {
  localStorage.setItem(getUserScopedKey(storageKey), JSON.stringify(items))
}

// ─── Lịch sử ────────────────────────────────────────────────────────────────

function toSummary(run: Record<string, unknown>): Record<string, unknown> {
  const { results: _results, siteHealth: _siteHealth, ...summary } = run
  return summary
}

/** Cùng quy tắc với `GET /rank-runs` của API (phân trang + sắp xếp). */
export async function mockListRankRuns(
  query: RankRunListQuery,
): Promise<unknown> {
  await wait()
  return paginateInMemory(readList(RUNS_STORAGE_KEY).map(toSummary), query, {
    sortValue: (run, sort) => {
      const value = run[sort]
      return typeof value === 'number' || typeof value === 'string'
        ? value
        : null
    },
  })
}

export async function mockGetRankRun(id: string): Promise<unknown> {
  await wait()
  const run = readList(RUNS_STORAGE_KEY).find((item) => item.id === id)
  if (!run) throw new Error(`Rank run ${id} not found`)
  return run
}

export async function mockCreateRankRun(
  dto: CreateRankRunDto,
): Promise<unknown> {
  await wait()
  const positions = dto.results
    .map((result) => result.position)
    .filter((position) => position !== null)
  const run = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    depth: dto.depth,
    hl: dto.hl,
    gl: dto.gl,
    isCancelled: dto.isCancelled,
    keywordCount: new Set(dto.results.map((result) => result.keyword)).size,
    domainCount: dto.domains.length,
    rankedPairs: positions.length,
    top10Pairs: positions.filter((position) => position <= 10).length,
    averagePosition:
      positions.length > 0
        ? positions.reduce((sum, position) => sum + position, 0) /
          positions.length
        : null,
    results: dto.results.slice(0, MAX_STORED_RESULTS),
    siteHealth: dto.siteHealth,
  }
  writeList(
    RUNS_STORAGE_KEY,
    [run, ...readList(RUNS_STORAGE_KEY)].slice(0, MAX_STORED_RUNS),
  )
  return toSummary(run)
}

// ─── Group ──────────────────────────────────────────────────────────────────
//
// Cùng luật với API (apps/api/src/modules/rank-groups): validate bằng schema của
// @check-top/shared, cùng mã lỗi (400 / 404 / 409) và cùng câu báo lỗi.

interface StoredGroupInterface {
  id: string
  name: string
  domains: string[]
  keywords: string[]
  updatedAt: string
}

function readGroups(): StoredGroupInterface[] {
  return readList(GROUPS_STORAGE_KEY).map((group) => ({
    id: String(group.id),
    name: String(group.name),
    domains: toStringList(group.domains),
    keywords: toStringList(group.keywords),
    updatedAt: String(group.updatedAt),
  }))
}

function toStringList(input: unknown): string[] {
  return Array.isArray(input) ? input.map(String) : []
}

function parseOrThrow<TSchema extends z.ZodType>(
  schema: TSchema,
  input: unknown,
): z.output<TSchema> {
  const result = schema.safeParse(input)
  if (!result.success) {
    throw new ApiError(
      result.error.issues[0]?.message ?? 'Invalid request',
      400,
    )
  }
  return result.data
}

function findGroupOrThrow(
  groups: readonly StoredGroupInterface[],
  id: string,
): StoredGroupInterface {
  const group = groups.find((item) => item.id === id)
  if (!group) throw new ApiError(RANK_GROUP_ERROR_MESSAGES.notFound, 404)
  return group
}

function assertNameAvailable(
  groups: readonly StoredGroupInterface[],
  name: string,
  exceptId?: string,
): void {
  const nameKey = getGroupNameKey(name)
  const isTaken = groups.some(
    (group) => group.id !== exceptId && getGroupNameKey(group.name) === nameKey,
  )
  if (isTaken) throw new ApiError(RANK_GROUP_ERROR_MESSAGES.nameTaken, 409)
}

/** Như `GET /rank-groups` (tìm + phân trang + sắp xếp). */
export async function mockListRankGroups(
  query: RankGroupListQuery,
): Promise<unknown> {
  await wait()
  return paginateInMemory(readGroups(), query, {
    searchText: (group) =>
      [group.name, ...group.domains, ...group.keywords].join('\n'),
    sortValue: (group, sort) =>
      sort === 'name' ? getGroupNameSortKey(group.name) : group.updatedAt,
  })
}

/** Như `GET /rank-groups/all`: mọi group, theo tên (thứ tự chữ cái tiếng Việt). */
export function mockListAllRankGroups(): unknown {
  return readGroups().sort((first, second) =>
    getGroupNameSortKey(first.name).localeCompare(
      getGroupNameSortKey(second.name),
    ),
  )
}

/** Như `POST /rank-groups`. */
export function mockCreateRankGroup(input: unknown): unknown {
  const draft = parseOrThrow(rankGroupDraftSchema, input)
  const groups = readGroups()
  assertNameAvailable(groups, draft.name)
  const group: StoredGroupInterface = {
    id: crypto.randomUUID(),
    ...draft,
    updatedAt: new Date().toISOString(),
  }
  writeList(GROUPS_STORAGE_KEY, [...groups, group])
  return group
}

/** Như `PUT /rank-groups/:id`. */
export function mockUpdateRankGroup(id: string, input: unknown): unknown {
  const groups = readGroups()
  const current = findGroupOrThrow(groups, id)
  const patch = parseOrThrow(rankGroupUpdateSchema, input)
  if (
    patch.expectedUpdatedAt !== undefined &&
    patch.expectedUpdatedAt !== current.updatedAt
  ) {
    throw new ApiError(RANK_GROUP_ERROR_MESSAGES.conflict, 409)
  }
  const next: StoredGroupInterface = {
    ...current,
    name: patch.name ?? current.name,
    domains: patch.domains ?? current.domains,
    keywords: patch.keywords ?? current.keywords,
    updatedAt: new Date().toISOString(),
  }
  if (next.domains.length + next.keywords.length === 0) {
    throw new ApiError(RANK_GROUP_VALIDATION_MESSAGES.empty, 400)
  }
  if (patch.name !== undefined) assertNameAvailable(groups, next.name, id)
  writeList(
    GROUPS_STORAGE_KEY,
    groups.map((group) => (group.id === id ? next : group)),
  )
  return next
}

/** Như `POST /rank-groups/:id/duplicate`. */
export function mockDuplicateRankGroup(id: string): unknown {
  const groups = readGroups()
  const source = findGroupOrThrow(groups, id)
  const takenKeys = new Set(groups.map((group) => getGroupNameKey(group.name)))
  const group: StoredGroupInterface = {
    ...source,
    id: crypto.randomUUID(),
    name: getDuplicateGroupName(source.name, (candidate) =>
      takenKeys.has(getGroupNameKey(candidate)),
    ),
    updatedAt: new Date().toISOString(),
  }
  writeList(GROUPS_STORAGE_KEY, [...groups, group])
  return group
}

/** Như `POST /rank-groups/bulk-delete` (id không tồn tại bị bỏ qua). */
export function mockBulkDeleteRankGroups(input: readonly string[]): unknown {
  const { ids } = parseOrThrow(rankGroupBulkDeleteSchema, { ids: input })
  const groups = readGroups()
  const idSet = new Set(ids)
  const remaining = groups.filter((group) => !idSet.has(group.id))
  writeList(GROUPS_STORAGE_KEY, remaining)
  return { deleted: groups.length - remaining.length }
}

/** Như `DELETE /rank-groups/:id`. */
export function mockDeleteRankGroup(id: string): void {
  const groups = readGroups()
  findGroupOrThrow(groups, id)
  writeList(
    GROUPS_STORAGE_KEY,
    groups.filter((group) => group.id !== id),
  )
}
