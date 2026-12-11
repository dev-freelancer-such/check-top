import {
  adminUserPageSchema,
  adminUserSchema,
  paginateInMemory,
  USER_ADMIN_MESSAGES,
  type AdminUser,
  type AdminUserListQuery,
  type AdminUserSortField,
  type CreateAdminUserBody,
  type ListQuery,
  type Paginated,
  type UpdateAdminUserInput,
} from '@check-top/shared'

import { IS_MOCK_API } from '@/core/env.config'
import { ApiError, http, runNotified, type HttpNotifyConfig } from '@/core/http'
import {
  createMockUserRecord,
  readMockUsers,
  writeMockUsers,
  type MockUserRecordInterface,
} from '@/core/mock-users'

/**
 * Quản lý user — chỉ super_admin (API trả 403 FORBIDDEN cho role khác):
 *   GET   /admin/users                      ?page&pageSize&q&sort&order&role&status
 *   POST  /admin/users                      → AdminUser (409 trùng username)
 *   PATCH /admin/users/:id                  { fullName?, role?, isActive?, disabledReason? }
 *   POST  /admin/users/:id/revoke-sessions  → 204
 *   DELETE /admin/users/:id                 → 204
 * Chưa cấu hình API → mock trên danh bạ `core/mock-users` (cùng quy tắc).
 */
const ADMIN_USERS_PATH = '/admin/users'

/** Bộ lọc `?role&status` — mapped type để dùng được với `usePaginatedList`. */
export type AdminUserFiltersType = Partial<Record<'role' | 'status', string>>

export type UpdateAdminUserPatchType = Partial<UpdateAdminUserInput> & {
  /** Lý do khoá (gửi kèm `isActive: false`) */
  disabledReason?: string
}

function userPath(id: string): string {
  return `${ADMIN_USERS_PATH}/${encodeURIComponent(id)}`
}

function request<T>(
  mockTask: () => T,
  realTask: (config: { notify: HttpNotifyConfig }) => Promise<unknown>,
  notify: HttpNotifyConfig,
): Promise<unknown> {
  return IS_MOCK_API ? runNotified(mockTask, notify) : realTask({ notify })
}

function parseUser(input: unknown): AdminUser {
  return adminUserSchema.parse(input)
}

// ─── Mock ───────────────────────────────────────────────────────────────────

/** Số group / lượt kiểm tra mock của 1 user (key localStorage theo user). */
function countStored(baseKey: string, userId: string): number {
  try {
    const parsed: unknown = JSON.parse(
      localStorage.getItem(`${baseKey}:${userId}`) ?? '[]',
    )
    return Array.isArray(parsed) ? parsed.length : 0
  } catch {
    return 0
  }
}

function toAdminUser(record: MockUserRecordInterface): AdminUser {
  return {
    ...record,
    groupCount: countStored('check-top.rank-checker.groups.v1', record.id),
    runCount: countStored('check-top.mock-api.rank-runs.v1', record.id),
    activeSessionCount: 0,
  }
}

function mockList(query: AdminUserListQuery): Paginated<AdminUser> {
  const users = readMockUsers()
    .map(toAdminUser)
    .filter(
      (user) =>
        (!query.role || user.role === query.role) &&
        (!query.status || (query.status === 'active') === user.isActive),
    )
  return paginateInMemory(users, query, {
    searchText: (user) => `${user.username}\n${user.fullName}`,
    sortValue: (user, sort) =>
      sort === 'username'
        ? user.username
        : sort === 'lastLoginAt'
          ? user.lastLoginAt
          : user.createdAt,
  })
}

function countActiveSuperAdmins(users: readonly MockUserRecordInterface[]) {
  return users.filter((user) => user.role === 'super_admin' && user.isActive)
    .length
}

function mockUpdate(
  actorId: string | null,
  id: string,
  patch: UpdateAdminUserPatchType,
): AdminUser {
  const users = readMockUsers()
  const user = users.find((item) => item.id === id)
  if (!user) throw new ApiError('Không tìm thấy user', 404)
  const isDemoting = patch.role === 'staff' && user.role === 'super_admin'
  const isDisabling = patch.isActive === false && user.isActive
  if (id === actorId && (isDemoting || isDisabling)) {
    throw new ApiError(USER_ADMIN_MESSAGES.cannotChangeSelf, 400)
  }
  if (
    (isDemoting || isDisabling) &&
    user.role === 'super_admin' &&
    countActiveSuperAdmins(users) <= 1
  ) {
    throw new ApiError(USER_ADMIN_MESSAGES.lastSuperAdmin, 409)
  }
  if (patch.fullName) user.fullName = patch.fullName
  if (patch.role) user.role = patch.role
  if (patch.isActive !== undefined && patch.isActive !== user.isActive) {
    user.isActive = patch.isActive
    user.disabledAt = patch.isActive ? null : new Date().toISOString()
    user.disabledReason = patch.isActive ? null : patch.disabledReason || null
  }
  writeMockUsers(users)
  return toAdminUser(user)
}

function mockCreate(body: CreateAdminUserBody): AdminUser {
  const users = readMockUsers()
  const username = body.username.trim().toLowerCase()
  if (users.some((user) => user.username === username)) {
    throw new ApiError(USER_ADMIN_MESSAGES.usernameTaken, 409)
  }
  const record = createMockUserRecord(
    username,
    body.fullName?.trim() || username,
    body.role ?? 'staff',
  )
  writeMockUsers([...users, record])
  return toAdminUser(record)
}

function mockDelete(actorId: string | null, id: string): void {
  const users = readMockUsers()
  const user = users.find((item) => item.id === id)
  if (!user) throw new ApiError(USER_ADMIN_MESSAGES.userNotFound, 404)
  if (id === actorId) {
    throw new ApiError(USER_ADMIN_MESSAGES.cannotDeleteSelf, 400)
  }
  if (
    user.role === 'super_admin' &&
    user.isActive &&
    countActiveSuperAdmins(users) <= 1
  ) {
    throw new ApiError(USER_ADMIN_MESSAGES.lastSuperAdmin, 409)
  }
  writeMockUsers(users.filter((item) => item.id !== id))
}

// ─── API ────────────────────────────────────────────────────────────────────

/** Bảng quản lý user — trang tự hiện lỗi tải → không toast thêm. */
export async function fetchAdminUsersPage(
  query: ListQuery<AdminUserSortField> & AdminUserFiltersType,
): Promise<Paginated<AdminUser>> {
  const typedQuery = query as AdminUserListQuery
  return adminUserPageSchema.parse(
    await request(
      () => mockList(typedQuery),
      (config) => http.get(ADMIN_USERS_PATH, { ...config, params: query }),
      { error: false },
    ),
  )
}

/** `isInline`: dialog tự hiện lỗi trong form → không toast lỗi. */
export async function createAdminUser(
  body: CreateAdminUserBody,
): Promise<AdminUser> {
  return parseUser(
    await request(
      () => mockCreate(body),
      (config) => http.post(ADMIN_USERS_PATH, body, config),
      {
        success: (data) =>
          `Đã tạo tài khoản “${adminUserSchema.safeParse(data).data?.username ?? body.username}”`,
        sound: true,
        error: false,
      },
    ),
  )
}

export async function updateAdminUser(
  actorId: string | null,
  id: string,
  patch: UpdateAdminUserPatchType,
  successMessage: string,
): Promise<AdminUser> {
  return parseUser(
    await request(
      () => mockUpdate(actorId, id, patch),
      (config) => http.patch(userPath(id), patch, config),
      {
        success: successMessage,
        sound: true,
        error: 'Không cập nhật được user.',
      },
    ),
  )
}

/** Xoá tài khoản + toàn bộ dữ liệu của user. */
export async function deleteAdminUser(
  actorId: string | null,
  user: AdminUser,
): Promise<void> {
  await request(
    () => mockDelete(actorId, user.id),
    (config) => http.delete(userPath(user.id), config),
    {
      success: `Đã xoá tài khoản “${user.username}”`,
      sound: true,
      error: 'Không xoá được user.',
    },
  )
}

/** Đăng xuất user khỏi mọi thiết bị. */
export async function revokeUserSessions(
  id: string,
  username: string,
): Promise<void> {
  await request(
    () => undefined,
    (config) => http.post(`${userPath(id)}/revoke-sessions`, undefined, config),
    {
      success: `Đã đăng xuất “${username}” khỏi mọi thiết bị`,
      sound: true,
      error: 'Không đăng xuất được user.',
    },
  )
}
