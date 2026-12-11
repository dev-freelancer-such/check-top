/** Giới hạn dùng chung cho web, api (và phải khớp `extension/background.js`). */

export const USERNAME_MIN_LENGTH = 3
export const USERNAME_MAX_LENGTH = 32
/** Chữ, số, dấu chấm, gạch dưới, gạch ngang */
export const USERNAME_PATTERN = /^[a-zA-Z0-9._-]+$/

export const PASSWORD_MIN_LENGTH = 8
/** Băm PBKDF2 xử lý cả chuỗi → chặn mật khẩu cực dài làm tốn CPU */
export const PASSWORD_MAX_LENGTH = 128

/** Tên hiển thị (mặc định = username, đổi được ở PATCH /auth/me) */
export const DISPLAY_NAME_MAX_LENGTH = 60

/** Khoá đăng nhập sau N lần sai liên tiếp, trong M phút */
export const LOGIN_MAX_FAILED_ATTEMPTS = 5
export const LOGIN_LOCK_MINUTES = 15

export const MAX_KEYWORDS = 1000
export const MAX_DOMAINS = 500
export const MAX_DEPTH = 100

export const GROUP_NAME_MAX_LENGTH = 120

/** Tình trạng truy cập site — khớp `SiteStatus` trong `extension/background.js`. */
export const SITE_STATUSES = [
  'ok',
  'redirect',
  'blocked',
  'http_error',
  'dns_error',
  'ssl_error',
  'timeout',
  'unreachable',
] as const

/** Phân trang danh sách (GET có `page` / `pageSize`). */
export const DEFAULT_PAGE_SIZE = 20
export const MAX_PAGE_SIZE = 100
export const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const
/** Danh sách đầy đủ (ô chọn group) — trần an toàn. */
export const MAX_LIST_ALL = 1000
