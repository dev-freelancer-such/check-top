import { AUTH_VALIDATION_MESSAGES } from '@check-top/shared'

/** Luật username / mật khẩu: định nghĩa 1 lần ở @check-top/shared (dùng chung với API). */
export {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
  USERNAME_PATTERN,
} from '@check-top/shared'

/** Mốc độ dài dùng cho thang đo độ mạnh mật khẩu. */
export const NEW_PASSWORD_MIN_LENGTH = 10

export const DEMO_USERNAME_PLACEHOLDER = 'admin'

/**
 * Tài khoản demo cho máy local — chỉ hiện gợi ý khi chạy dev.
 * Phải khớp với mặc định của `apps/api/scripts/seed-local.mjs` (`yarn db:seed:local`).
 */
export const LOCAL_DEMO_ACCOUNT = {
  username: 'admin',
  password: 'admin1234',
} as const

export const AUTH_ERROR_MESSAGES = {
  ...AUTH_VALIDATION_MESSAGES,
  signInFailed:
    'We could not sign you in. Check your username and password, then try again.',
  usernameTaken: 'This username is already taken. Choose another one.',
} as const

export const PasswordStrengthEnum = {
  WEAK: 'weak',
  FAIR: 'fair',
  GOOD: 'good',
  STRONG: 'strong',
} as const

export type PasswordStrengthEnumType =
  (typeof PasswordStrengthEnum)[keyof typeof PasswordStrengthEnum]

interface PasswordStrengthMetaInterface {
  label: string
  /** Số vạch được tô (trên 4) */
  filledBars: number
  barClassName: string
  textClassName: string
}

export const PASSWORD_STRENGTH_BAR_COUNT = 4

export const PASSWORD_STRENGTH_META: Record<
  PasswordStrengthEnumType,
  PasswordStrengthMetaInterface
> = {
  weak: {
    label: 'Weak password',
    filledBars: 1,
    barClassName: 'bg-danger',
    textClassName: 'text-danger',
  },
  fair: {
    label: 'Fair password',
    filledBars: 2,
    barClassName: 'bg-warning',
    textClassName: 'text-warning',
  },
  good: {
    label: 'Strong password',
    filledBars: 3,
    barClassName: 'bg-success',
    textClassName: 'text-success',
  },
  strong: {
    label: 'Very strong password',
    filledBars: 4,
    barClassName: 'bg-success',
    textClassName: 'text-success',
  },
}
