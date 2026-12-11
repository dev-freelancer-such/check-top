import {
  MAX_BULK_DELETE,
  rankGroupBulkDeleteResultSchema,
  type Paginated,
  type RankGroupListQuery,
  type RankRunListQuery,
} from '@check-top/shared'

import * as mock from './rank-checker.mock'
import {
  InvalidDataError,
  parseRankGroup,
  parseRankGroupPage,
  parseRunDetail,
  parseRunPage,
  parseRunSummary,
} from './rank-checker.parsers'
import type {
  RankGroupPatchInterface,
  CreateRankRunDto,
  RankGroupDraftInterface,
  RankGroupInterface,
  RankRunDetailModel,
  RankRunSummaryModel,
} from './rank-checker.types'

import { IS_MOCK_API } from '@/core/env.config'
import { http, runNotified, type HttpNotifyConfig } from '@/core/http'
import { notify } from '@/lib/notify'

/**
 * Contract backend (chưa cấu hình VITE_API_BASE_URL → `rank-checker.mock`):
 *   GET    /rank-runs        ?page&pageSize&sort&order → Paginated<RankRunSummary>
 *   GET    /rank-runs/:id    → RankRunSummary & { results, siteHealth }
 *   POST   /rank-runs        → body CreateRankRunDto, trả RankRunSummary
 *   GET    /rank-groups      ?page&pageSize&q&sort&order → Paginated<RankGroup>
 *   GET    /rank-groups/all  → RankGroup[] (theo tên — ô chọn group)
 *   POST   /rank-groups      → body RankGroupDraft, trả RankGroup (409 trùng tên)
 *   POST   /rank-groups/bulk-delete    → body { ids }, trả { deleted }
 *   POST   /rank-groups/:id/duplicate  → RankGroup (tên "… (bản sao)")
 *   PUT    /rank-groups/:id  → body Partial<RankGroupDraft>, trả RankGroup
 *   DELETE /rank-groups/:id  → 204
 */
const RANK_RUNS_PATH = '/rank-runs'
const RANK_GROUPS_PATH = '/rank-groups'

function itemPath(basePath: string, id: string): string {
  return `${basePath}/${encodeURIComponent(id)}`
}

/**
 * Mock → `runNotified`, API thật → `http`: cả hai báo giống nhau theo `notify`.
 */
function request(
  mockTask: () => unknown,
  realTask: (config: { notify: HttpNotifyConfig }) => Promise<unknown>,
  notify: HttpNotifyConfig,
): Promise<unknown> {
  return IS_MOCK_API ? runNotified(mockTask, notify) : realTask({ notify })
}

function getGroupName(data: unknown): string {
  return parseRankGroup(data)?.name ?? ''
}

function toGroup(input: unknown): RankGroupInterface {
  const group = parseRankGroup(input)
  if (!group) throw new InvalidDataError('rank group')
  return group
}

// ─── Lịch sử ────────────────────────────────────────────────────────────────

/** Trang lịch sử tự hiện lỗi tải → không toast thêm. */
const HISTORY_LOAD_NOTIFY: HttpNotifyConfig = { error: false }

export async function fetchRankRunsPage(
  query: RankRunListQuery,
): Promise<Paginated<RankRunSummaryModel>> {
  return parseRunPage(
    await request(
      () => mock.mockListRankRuns(query),
      (config) => http.get(RANK_RUNS_PATH, { ...config, params: query }),
      HISTORY_LOAD_NOTIFY,
    ),
  )
}

export async function fetchRankRun(id: string): Promise<RankRunDetailModel> {
  return parseRunDetail(
    await request(
      () => mock.mockGetRankRun(id),
      (config) => http.get(itemPath(RANK_RUNS_PATH, id), config),
      HISTORY_LOAD_NOTIFY,
    ),
  )
}

export async function createRankRun(
  dto: CreateRankRunDto,
): Promise<RankRunSummaryModel> {
  return parseRunSummary(
    await request(
      () => mock.mockCreateRankRun(dto),
      (config) => http.post(RANK_RUNS_PATH, dto, config),
      { error: 'Không lưu được lượt kiểm tra vào lịch sử.' },
    ),
  )
}

// ─── Group ──────────────────────────────────────────────────────────────────

/** Bảng quản lý group — trang tự hiện lỗi tải → không toast thêm. */
export async function fetchRankGroupsPage(
  query: RankGroupListQuery,
): Promise<Paginated<RankGroupInterface>> {
  return parseRankGroupPage(
    await request(
      () => mock.mockListRankGroups(query),
      (config) => http.get(RANK_GROUPS_PATH, { ...config, params: query }),
      { error: false },
    ),
  )
}

/** Mọi group (ô chọn group ở form kiểm tra). */
export async function fetchAllRankGroups(): Promise<RankGroupInterface[]> {
  const payload = await request(
    () => mock.mockListAllRankGroups(),
    (config) => http.get(`${RANK_GROUPS_PATH}/all`, config),
    { error: 'Không tải được danh sách group.' },
  )
  if (!Array.isArray(payload)) throw new InvalidDataError('rank groups')
  // Mock: localStorage có thể chứa dữ liệu hỏng → bỏ qua thay vì lỗi cả danh sách
  return IS_MOCK_API
    ? payload.map(parseRankGroup).filter((group) => group !== null)
    : payload.map(toGroup)
}

/**
 * Gọi từ dialog (`isInline`) → không toast lỗi, để dialog hiện lỗi ngay trong form;
 * thành công vẫn toast + chuông như thường.
 */
interface GroupMutationOptionsInterface {
  isInline?: boolean
}

export async function createRankGroup(
  draft: RankGroupDraftInterface,
  { isInline = false }: GroupMutationOptionsInterface = {},
): Promise<RankGroupInterface> {
  return toGroup(
    await request(
      () => mock.mockCreateRankGroup(draft),
      (config) => http.post(RANK_GROUPS_PATH, draft, config),
      {
        success: (data) => `Đã tạo group “${getGroupName(data)}”`,
        sound: true,
        error: isInline ? false : 'Không tạo được group.',
      },
    ),
  )
}

/** `expectedUpdatedAt`: group đã bị sửa ở nơi khác → API trả 409 thay vì ghi đè. */
export async function updateRankGroup(
  id: string,
  patch: RankGroupPatchInterface,
  { isInline = false }: GroupMutationOptionsInterface = {},
): Promise<RankGroupInterface> {
  return toGroup(
    await request(
      () => mock.mockUpdateRankGroup(id, patch),
      (config) => http.put(itemPath(RANK_GROUPS_PATH, id), patch, config),
      {
        success: (data) => `Đã lưu group “${getGroupName(data)}”`,
        sound: true,
        error: isInline ? false : 'Không lưu được group.',
      },
    ),
  )
}

export async function deleteRankGroup(id: string, name: string): Promise<void> {
  await request(
    () => mock.mockDeleteRankGroup(id),
    (config) => http.delete(itemPath(RANK_GROUPS_PATH, id), config),
    {
      success: `Đã xoá group “${name}”`,
      sound: true,
      error: 'Không xoá được group.',
    },
  )
}

export async function duplicateRankGroup(
  id: string,
): Promise<RankGroupInterface> {
  return toGroup(
    await request(
      () => mock.mockDuplicateRankGroup(id),
      (config) =>
        http.post(
          `${itemPath(RANK_GROUPS_PATH, id)}/duplicate`,
          undefined,
          config,
        ),
      {
        success: (data) => `Đã nhân bản thành “${getGroupName(data)}”`,
        sound: true,
        error: 'Không nhân bản được group.',
      },
    ),
  )
}

/**
 * Xoá nhiều group; tự chia đợt theo `MAX_BULK_DELETE` của API.
 * Báo 1 thông báo tổng (kèm chuông) sau khi xoá xong; trả số group đã xoá.
 */
export async function bulkDeleteRankGroups(
  ids: readonly string[],
): Promise<number> {
  let deleted = 0
  for (let start = 0; start < ids.length; start += MAX_BULK_DELETE) {
    const batch = ids.slice(start, start + MAX_BULK_DELETE)
    const result = rankGroupBulkDeleteResultSchema.safeParse(
      await request(
        () => mock.mockBulkDeleteRankGroups(batch),
        (config) =>
          http.post(`${RANK_GROUPS_PATH}/bulk-delete`, { ids: batch }, config),
        { error: 'Không xoá được các group đã chọn.' },
      ),
    )
    if (!result.success) throw new InvalidDataError('bulk delete result')
    deleted += result.data.deleted
  }
  notify({ message: `Đã xoá ${deleted} group`, tone: 'success', sound: true })
  return deleted
}
