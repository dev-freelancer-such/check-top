import type { SiteStatus } from '@check-top/shared'

import type { SelectOption } from '@/components/ui'
import type { ToneEnumType } from '@/lib/tone'

// ─── Extension ──────────────────────────────────────────────────────────────

/** Phải khớp với `extension/bridge.js`. */
export const APP_MESSAGE_SOURCE = 'check-top-app'
export const EXTENSION_MESSAGE_SOURCE = 'check-top-extension'

/** Chờ extension trả lời PING trước khi coi là chưa cài. */
export const EXTENSION_DETECT_TIMEOUT_MS = 1500

export const ExtensionStatusEnum = {
  DETECTING: 'detecting',
  READY: 'ready',
  MISSING: 'missing',
} as const

export type ExtensionStatusEnumType =
  (typeof ExtensionStatusEnum)[keyof typeof ExtensionStatusEnum]

// ─── Nhập liệu & giới hạn ───────────────────────────────────────────────────

/** Dùng chung với API (@check-top/shared); phải khớp `extension/background.js`. */
export { MAX_DOMAINS, MAX_KEYWORDS } from '@check-top/shared'

export const DOMAINS_PLACEHOLDER = 'sentrinov.org\nhttps://galileolabs.io'
export const KEYWORDS_PLACEHOLDER = 'mua laptop cũ\nsửa điều hoà tại nhà'

export const DEPTH_OPTIONS: SelectOption<number>[] = [
  { label: 'Top 10', value: 10 },
  { label: 'Top 20', value: 20 },
  { label: 'Top 30', value: 30 },
  { label: 'Top 50', value: 50 },
  { label: 'Top 100', value: 100 },
]

export const DEFAULT_DEPTH = 100

export const SEARCH_LOCALES = [
  { label: 'Việt Nam (vi)', hl: 'vi', gl: 'vn' },
  { label: 'United States (en)', hl: 'en', gl: 'us' },
  { label: 'United Kingdom (en)', hl: 'en', gl: 'gb' },
  { label: 'Singapore (en)', hl: 'en', gl: 'sg' },
  { label: 'Thailand (th)', hl: 'th', gl: 'th' },
] as const

/** Tool chỉ check Google Việt Nam (các locale khác để hiển thị lịch sử cũ). */
export const VIETNAM_LOCALE = SEARCH_LOCALES[0]

// ─── Kết quả ────────────────────────────────────────────────────────────────

export const RESULTS_PAGE_SIZE = 50

export const RankRowStatusEnum = {
  PENDING: 'pending',
  CHECKING: 'checking',
  DONE: 'done',
  ERROR: 'error',
} as const

export type RankRowStatusEnumType =
  (typeof RankRowStatusEnum)[keyof typeof RankRowStatusEnum]

export const CSV_HEADERS = [
  'Keyword',
  'Domain',
  'Position',
  'URL',
  'Depth',
  'Checked at',
  'Site status',
  'Site detail',
] as const

// ─── Tình trạng site ────────────────────────────────────────────────────────

/** Phải khớp với `SiteStatus` trong `extension/background.js` và API. */
export const SiteStatusEnum = {
  OK: 'ok',
  REDIRECT: 'redirect',
  BLOCKED: 'blocked',
  HTTP_ERROR: 'http_error',
  DNS_ERROR: 'dns_error',
  SSL_ERROR: 'ssl_error',
  TIMEOUT: 'timeout',
  UNREACHABLE: 'unreachable',
} as const satisfies Record<string, SiteStatus>

/** = `SiteStatus` của @check-top/shared */
export type SiteStatusEnumType = SiteStatus

export const SITE_STATUS_META: Record<
  SiteStatusEnumType,
  { label: string; tone: ToneEnumType }
> = {
  ok: { label: 'Hoạt động', tone: 'success' },
  redirect: { label: 'Chuyển hướng', tone: 'warning' },
  blocked: { label: 'Bị chặn', tone: 'danger' },
  http_error: { label: 'Lỗi HTTP', tone: 'danger' },
  dns_error: { label: 'Lỗi DNS', tone: 'danger' },
  ssl_error: { label: 'Lỗi SSL', tone: 'danger' },
  timeout: { label: 'Không phản hồi', tone: 'danger' },
  unreachable: { label: 'Không truy cập được', tone: 'danger' },
}

// ─── Phân tích (chart) ──────────────────────────────────────────────────────

export const PositionBucketEnum = {
  TOP_3: 'top3',
  TOP_10: 'top10',
  TOP_20: 'top20',
  TOP_50: 'top50',
  TOP_100: 'top100',
  NOT_RANKED: 'notRanked',
} as const

export type PositionBucketEnumType =
  (typeof PositionBucketEnum)[keyof typeof PositionBucketEnum]

export const POSITION_BUCKETS: readonly {
  key: PositionBucketEnumType
  label: string
  tone: ToneEnumType
  /** Vị trí lớn nhất thuộc nhóm; `null` = ngoài top */
  maxPosition: number | null
}[] = [
  { key: 'top3', label: 'Top 1–3', tone: 'success', maxPosition: 3 },
  { key: 'top10', label: 'Top 4–10', tone: 'primary', maxPosition: 10 },
  { key: 'top20', label: 'Top 11–20', tone: 'info', maxPosition: 20 },
  { key: 'top50', label: 'Top 21–50', tone: 'warning', maxPosition: 50 },
  { key: 'top100', label: 'Top 51–100', tone: 'terracotta', maxPosition: 100 },
  { key: 'notRanked', label: 'Ngoài top', tone: 'neutral', maxPosition: null },
]

/** Nhóm dùng cho biểu đồ cột (gộp lại cho dễ đọc). */
export const KeywordSeriesEnum = {
  TOP_3: 'top3',
  TOP_10: 'top10',
  BEYOND_10: 'beyond10',
} as const

export type KeywordSeriesEnumType =
  (typeof KeywordSeriesEnum)[keyof typeof KeywordSeriesEnum]

export const KEYWORD_SERIES: readonly {
  key: KeywordSeriesEnumType
  label: string
  tone: ToneEnumType
}[] = [
  { key: 'top3', label: 'Top 1–3', tone: 'success' },
  { key: 'top10', label: 'Top 4–10', tone: 'primary' },
  { key: 'beyond10', label: 'Top 11+', tone: 'warning' },
]

/**
 * CTR organic trung bình theo vị trí (ước lượng ngành, desktop) — dùng tính
 * share of voice. Vị trí ngoài bảng dùng `CTR_BEYOND_TABLE`.
 */
export const CTR_BY_POSITION: readonly number[] = [
  0.28, 0.155, 0.11, 0.08, 0.072, 0.051, 0.04, 0.032, 0.028, 0.025, 0.012,
  0.011, 0.01, 0.009, 0.008, 0.007, 0.006, 0.006, 0.005, 0.005,
]
export const CTR_BEYOND_TABLE = 0.002

/** Bảng màu xoay vòng cho các domain trên donut share of voice. */
export const SHARE_TONES: readonly ToneEnumType[] = [
  'primary',
  'success',
  'info',
  'warning',
  'terracotta',
  'olive',
  'bark',
]
/** Domain còn lại gộp thành "Khác". */
export const SHARE_OF_VOICE_LIMIT = SHARE_TONES.length

/** Số domain tối đa trên biểu đồ cột so sánh domain. */
export const DOMAIN_CHART_LIMIT = 12
/** Giới hạn ma trận keyword × domain để bảng không quá to. */
export const MATRIX_KEYWORD_LIMIT = 30
export const MATRIX_DOMAIN_LIMIT = 10
/** Số keyword tối đa trên biểu đồ cột (nhiều domain lọt top nhất). */
export const KEYWORD_CHART_LIMIT = 20
/** Số domain tối đa trên bảng xếp hạng domain. */
export const DOMAIN_LIST_LIMIT = 15
