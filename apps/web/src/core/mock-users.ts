import {
  ACCESS_ERROR_CODES,
  USER_ADMIN_MESSAGES,
  type UserRole,
} from '@check-top/shared'

import { ApiError } from './http'

/**
 * Danh bạ user cho chế độ mock (chưa cấu hình API) — lưu localStorage dùng
 * chung mọi tài khoản trên máy này. Bắt chước quy tắc của API:
 *   - user đầu tiên / username `admin` tự tạo khi đăng nhập = super_admin;
 *     user khác phải do super admin tạo trước (không có đăng ký)
 *   - user bị khoá → đăng nhập báo 403 ACCOUNT_DISABLED, phiên đang mở bị đăng xuất
 *   - đổi role / khoá có hiệu lực ngay (đọc lại mỗi lần hỏi phiên)
 */

const MOCK_USERS_STORAGE_KEY = 'check-top.mock-api.users.v1'
const BOOTSTRAP_SUPER_ADMIN = 'admin'

export interface MockUserRecordInterface {
  id: string
  username: string
  fullName: string
  role: UserRole
  isActive: boolean
  /** ISO string */
  createdAt: string
  lastLoginAt: string | null
  disabledAt: string | null
  disabledReason: string | null
}

export function readMockUsers(): MockUserRecordInterface[] {
  try {
    const raw = localStorage.getItem(MOCK_USERS_STORAGE_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? (parsed as MockUserRecordInterface[]) : []
  } catch {
    return []
  }
}

export function writeMockUsers(users: readonly MockUserRecordInterface[]) {
  localStorage.setItem(MOCK_USERS_STORAGE_KEY, JSON.stringify(users))
}

export function createMockUserRecord(
  username: string,
  fullName: string,
  role: UserRole,
): MockUserRecordInterface {
  return {
    id: `u_${username}`,
    username,
    fullName,
    role,
    isActive: true,
    createdAt: new Date().toISOString(),
    lastLoginAt: null,
    disabledAt: null,
    disabledReason: null,
  }
}

/** Đăng nhập mock: tìm user (hoặc tạo super admin đầu tiên), chặn user bị khoá. */
export function signInMockUser(
  username: string,
  fullName = username,
): MockUserRecordInterface {
  const users = readMockUsers()
  let user = users.find((item) => item.username === username)
  if (!user) {
    if (users.length > 0 && username !== BOOTSTRAP_SUPER_ADMIN) {
      throw new ApiError('Sai tên tài khoản hoặc mật khẩu', 401)
    }
    user = createMockUserRecord(username, fullName, 'super_admin')
    users.push(user)
  }
  if (!user.isActive) {
    throw new ApiError(
      USER_ADMIN_MESSAGES.accountDisabled,
      403,
      ACCESS_ERROR_CODES.ACCOUNT_DISABLED,
    )
  }
  user.lastLoginAt = new Date().toISOString()
  writeMockUsers(users)
  return user
}

export function findMockUser(id: string): MockUserRecordInterface | null {
  return readMockUsers().find((user) => user.id === id) ?? null
}
