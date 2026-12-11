import { z } from 'zod'

import {
  DISPLAY_NAME_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
  USERNAME_PATTERN,
} from './constants.ts'

/**
 * Mã lỗi 401 trong body `{ message, code }` — web dựa vào đây để quyết định:
 * TOKEN_EXPIRED → gọi POST /auth/refresh rồi gửi lại request; còn lại (UNAUTHENTICATED,
 * REFRESH_INVALID, SESSION_REVOKED) → về màn đăng nhập.
 */
export const AUTH_ERROR_CODES = {
  /** Access token hết hạn (refresh được) */
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',
  /** Không có / sai access token */
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  /** Refresh token sai, hết hạn, bị thu hồi hoặc bị dùng lại */
  REFRESH_INVALID: 'REFRESH_INVALID',
  /** JWT hợp lệ nhưng phiên đã bị thu hồi (đăng xuất, đổi mật khẩu, xoá tài khoản…) */
  SESSION_REVOKED: 'SESSION_REVOKED',
} as const

export type AuthErrorCode =
  (typeof AUTH_ERROR_CODES)[keyof typeof AUTH_ERROR_CODES]

/** Câu báo lỗi hiện thẳng dưới ô nhập (màn auth dùng tiếng Anh). */
export const AUTH_VALIDATION_MESSAGES = {
  usernameRequired: 'Enter your username',
  usernameTooShort: `Use at least ${USERNAME_MIN_LENGTH} characters`,
  usernameTooLong: `Use at most ${USERNAME_MAX_LENGTH} characters`,
  usernameInvalid: 'Use letters, numbers, dot, dash or underscore only',
  passwordRequired: 'Enter your password',
  passwordTooShort: `Use at least ${PASSWORD_MIN_LENGTH} characters`,
  passwordTooLong: `Use at most ${PASSWORD_MAX_LENGTH} characters`,
  displayNameRequired: 'Enter a display name',
  displayNameTooLong: `Use at most ${DISPLAY_NAME_MAX_LENGTH} characters`,
  newPasswordSameAsCurrent:
    'New password must be different from the current one',
} as const

const M = AUTH_VALIDATION_MESSAGES

/** Username: bỏ khoảng trắng 2 đầu, lưu & so sánh dạng chữ thường. */
export const usernameSchema = z
  .string()
  .trim()
  .min(1, M.usernameRequired)
  .min(USERNAME_MIN_LENGTH, M.usernameTooShort)
  .max(USERNAME_MAX_LENGTH, M.usernameTooLong)
  .regex(USERNAME_PATTERN, M.usernameInvalid)
  .transform((username) => username.toLowerCase())

/** Mật khẩu khi tạo tài khoản. */
export const newPasswordSchema = z
  .string()
  .min(1, M.passwordRequired)
  .min(PASSWORD_MIN_LENGTH, M.passwordTooShort)
  .max(PASSWORD_MAX_LENGTH, M.passwordTooLong)

/** Đăng ký: chỉ cần username + mật khẩu. */
export const registerSchema = z.object({
  username: usernameSchema,
  password: newPasswordSchema,
})

/** Đăng nhập: cùng luật với đăng ký để báo lỗi sớm ở form. */
export const loginSchema = z.object({
  username: usernameSchema,
  password: newPasswordSchema,
  isRememberDevice: z.boolean().default(false),
})

/** User trả về từ API (`/auth/*`). */
export const authUserSchema = z.object({
  id: z.string().min(1),
  username: z.string(),
  /** Tên hiển thị — mặc định = username */
  fullName: z.string(),
  role: z.string(),
})

/** Đổi tên hiển thị (PATCH /auth/me). */
export const updateProfileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(1, M.displayNameRequired)
    .max(DISPLAY_NAME_MAX_LENGTH, M.displayNameTooLong),
})

/** Đổi mật khẩu (POST /auth/change-password) — đăng xuất mọi thiết bị khác. */
export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, M.passwordRequired),
    newPassword: newPasswordSchema,
  })
  .refine((input) => input.currentPassword !== input.newPassword, {
    message: M.newPasswordSameAsCurrent,
    path: ['newPassword'],
  })

/** Xoá tài khoản (DELETE /auth/me) — nhập lại mật khẩu để xác nhận. */
export const deleteAccountSchema = z.object({
  password: z.string().min(1, M.passwordRequired),
})

/** Giá trị form (trước transform) */
export type RegisterFormValues = z.input<typeof registerSchema>
export type LoginFormValues = z.input<typeof loginSchema>
/** Dữ liệu đã validate (gửi lên / server nhận) */
export type RegisterInput = z.output<typeof registerSchema>
export type LoginInput = z.output<typeof loginSchema>
export type AuthUser = z.infer<typeof authUserSchema>
export type UpdateProfileInput = z.output<typeof updateProfileSchema>
export type ChangePasswordInput = z.output<typeof changePasswordSchema>
export type DeleteAccountInput = z.output<typeof deleteAccountSchema>
