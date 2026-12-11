import { isSuperAdmin, type AuthUser } from '@check-top/shared'

/**
 * Phạm vi dữ liệu được đọc:
 *   staff        → luôn chỉ dữ liệu của mình (bỏ qua `?userId=`)
 *   super admin  → `?userId=` = 1 user; không có → `fallback`
 * `undefined` = mọi user (chỉ super admin).
 */
export function resolveReadScope(
  authUser: AuthUser,
  requestedUserId: string | undefined,
  fallback: 'self' | 'all',
): string | undefined {
  if (!isSuperAdmin(authUser.role)) return authUser.id
  if (requestedUserId) return requestedUserId
  return fallback === 'all' ? undefined : authUser.id
}
