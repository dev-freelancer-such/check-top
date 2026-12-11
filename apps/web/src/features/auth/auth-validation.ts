import { loginSchema } from '@check-top/shared'
import { zodResolver } from '@hookform/resolvers/zod'

import {
  NEW_PASSWORD_MIN_LENGTH,
  PASSWORD_MIN_LENGTH,
  PasswordStrengthEnum,
  type PasswordStrengthEnumType,
} from './auth.constants'

import { PATHS } from '@/router/routes'

/**
 * Validate form đăng nhập / đăng ký bằng đúng schema Zod mà API dùng
 * (@check-top/shared) → lỗi ở form và ở server luôn giống nhau.
 */
export const signInResolver = zodResolver(loginSchema)
export function getPasswordStrength(
  password: string,
): PasswordStrengthEnumType {
  let score = 0
  if (password.length >= PASSWORD_MIN_LENGTH) score += 1
  if (password.length >= NEW_PASSWORD_MIN_LENGTH) score += 1
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1
  if (/\d/.test(password)) score += 1
  if (/[^A-Za-z0-9]/.test(password)) score += 1
  if (score >= 5) return PasswordStrengthEnum.STRONG
  if (score >= 3) return PasswordStrengthEnum.GOOD
  if (score >= 2) return PasswordStrengthEnum.FAIR
  return PasswordStrengthEnum.WEAK
}

/**
 * Đường dẫn quay lại sau đăng nhập (`state.from` do RequireAuth gắn).
 * Chỉ chấp nhận đường dẫn nội bộ, không phải màn auth; mặc định về rank checker.
 */
export function getRedirectPath(state: unknown): string {
  if (
    typeof state === 'object' &&
    state !== null &&
    'from' in state &&
    typeof state.from === 'string' &&
    state.from.startsWith('/') &&
    !state.from.startsWith('//') &&
    !state.from.startsWith('/auth') &&
    state.from !== PATHS.root
  ) {
    return state.from
  }
  return PATHS.rankChecker
}
