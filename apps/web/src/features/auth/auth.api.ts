import { authUserSchema, loginSchema } from '@check-top/shared'

import type { AuthUser, SignInInput } from './context'

import { IS_MOCK_API } from '@/core/env.config'
import { ApiError, http, runNotified, type HttpNotifyConfig } from '@/core/http'
import {
  findMockUser,
  signInMockUser,
  type MockUserRecordInterface,
} from '@/core/mock-users'

/**
 * Contract backend (phiên đăng nhập = cookie httpOnly do API đặt):
 *   POST /auth/login     { username, password, isRememberDevice }  → AuthUser (401 sai)
 *   POST /auth/logout                                              → 204
 *   GET  /auth/me                                                  → AuthUser (401 chưa đăng nhập)
 * Body + response đều validate bằng schema dùng chung (@check-top/shared).
 * Không có đăng ký — tài khoản do super admin tạo (features/users).
 * Chưa cấu hình API → mock: đăng nhập theo danh bạ mock, nhớ user trong localStorage.
 */
const MOCK_STORAGE_KEY = 'check-top.auth.user.v2'

function parseUser(input: unknown): AuthUser {
  return authUserSchema.parse(input)
}

/**
 * Phiên mock: chỉ lưu id user; role / tên / trạng thái khoá luôn đọc lại từ
 * danh bạ mock (`core/mock-users`) → super admin đổi role, khoá có hiệu lực ngay.
 */
function readMockUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(MOCK_STORAGE_KEY)
    const session = raw ? parseUser(JSON.parse(raw)) : null
    const record = session ? findMockUser(session.id) : null
    if (!record?.isActive) return null
    return toAuthUser(record)
  } catch {
    return null
  }
}

function toAuthUser(record: MockUserRecordInterface): AuthUser {
  const { id, username, fullName, role } = record
  return { id, username, fullName, role }
}

function saveMockUser(record: MockUserRecordInterface): AuthUser {
  const user = toAuthUser(record)
  localStorage.setItem(MOCK_STORAGE_KEY, JSON.stringify(user))
  return user
}

function greet(data: unknown): string {
  const user = data as Partial<AuthUser> | null
  return `Xin chào ${user?.fullName || user?.username || ''}!`.replace(
    ' !',
    '!',
  )
}

/** Màn đăng nhập tự hiện lỗi trong form → không toast lỗi. */
const SIGN_IN_NOTIFY: HttpNotifyConfig = { success: greet, error: false }

/** User của phiên hiện tại; chưa đăng nhập → `null`. */
export async function fetchCurrentUser(): Promise<AuthUser | null> {
  if (IS_MOCK_API) return readMockUser()
  try {
    // 401 = chưa đăng nhập (bình thường) → không báo lỗi
    return parseUser(await http.get('/auth/me', { notify: { error: false } }))
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null
    throw error
  }
}

export async function signInRequest(input: SignInInput): Promise<AuthUser> {
  if (IS_MOCK_API) {
    return runNotified(() => {
      const { username } = loginSchema.parse(input)
      return saveMockUser(signInMockUser(username))
    }, SIGN_IN_NOTIFY)
  }
  return parseUser(
    await http.post('/auth/login', input, { notify: SIGN_IN_NOTIFY }),
  )
}

export async function signOutRequest(): Promise<void> {
  const notify: HttpNotifyConfig = { success: 'Đã đăng xuất.' }
  if (IS_MOCK_API) {
    await runNotified(() => localStorage.removeItem(MOCK_STORAGE_KEY), notify)
    return
  }
  await http.post('/auth/logout', undefined, { notify })
}
