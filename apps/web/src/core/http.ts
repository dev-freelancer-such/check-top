import axios, {
  type AxiosError,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from 'axios'

import { API_BASE_URL } from './env.config'

import { isRecord } from '@/lib/guards'
import { notify } from '@/lib/notify'

/**
 * HTTP client dùng chung (axios): `http.get / post / put / patch / delete`.
 *
 * Thông báo cấu hình theo từng request qua `notify`:
 *   - `success`: chuỗi (hoặc hàm nhận data) → toast xanh khi thành công
 *   - `sound`:   kêu chuông khi thành công (xoá / sửa / lưu)
 *   - `error`:   câu báo lỗi riêng; `false` = không báo (tự xử lý ở nơi gọi)
 * Mặc định: lỗi nào cũng báo (lấy `message` server trả về), thành công thì im.
 *
 * Phiên đăng nhập — token lưu trong cookie httpOnly do API đặt (JS không đọc
 * được, chống đánh cắp token); thông tin user lưu trong React Query (`AuthProvider`):
 *   - Request bị 401 (access token hết hạn / thiếu) → tự gọi `POST /auth/refresh`
 *     (cookie refresh tự gửi kèm; 1 lần cho mọi request lỗi cùng lúc) → API đặt
 *     cookie token mới + trả user → phát `SESSION_REFRESHED_EVENT` để cập nhật
 *     React Query → gọi lại request gốc 1 lần và chạy tiếp như bình thường.
 *   - Refresh thất bại (`REFRESH_INVALID`) → phát `UNAUTHORIZED_EVENT` để
 *     `AuthProvider` đăng xuất.
 */

export interface HttpNotifyConfig {
  success?: string | ((data: unknown) => string)
  sound?: boolean
  error?: string | false
}

declare module 'axios' {
  interface AxiosRequestConfig {
    notify?: HttpNotifyConfig
    /** Request đã được gọi lại sau khi refresh — không refresh lần nữa */
    isAuthRetry?: boolean
    /** Thời điểm gửi (ms) — biết token có được tab khác làm mới sau đó không */
    sentAt?: number
  }
}

export class ApiError extends Error {
  readonly status: number
  /** Mã lỗi máy đọc được từ API (VD `TOKEN_EXPIRED`) */
  readonly code: string | null

  constructor(message: string, status: number, code: string | null = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

/** Phát khi API trả 401 (phiên hết hạn / bị đăng xuất) — `AuthProvider` lắng nghe. */
export const UNAUTHORIZED_EVENT = 'check-top:unauthorized'

/**
 * Phát sau khi refresh token thành công; `event.detail` = user API trả về
 * (`AuthProvider` cập nhật vào React Query).
 */
export const SESSION_REFRESHED_EVENT = 'check-top:session-refreshed'

const REQUEST_TIMEOUT_MS = 60_000

function notifySuccess(config: HttpNotifyConfig | undefined, data: unknown) {
  if (!config?.success) return
  notify({
    message:
      typeof config.success === 'function'
        ? config.success(data)
        : config.success,
    tone: 'success',
    sound: config.sound,
  })
}

function notifyError(config: HttpNotifyConfig | undefined, error: unknown) {
  if (config?.error === false) return
  const detail = error instanceof Error ? error.message : ''
  notify({
    message: config?.error ? `${config.error} ${detail}`.trim() : detail,
    tone: 'danger',
  })
}

function toApiError(error: AxiosError): ApiError {
  if (!error.response) {
    return new ApiError(
      error.code === 'ECONNABORTED'
        ? 'Máy chủ phản hồi quá lâu.'
        : 'Không kết nối được máy chủ.',
      0,
    )
  }
  const { status, data } = error.response
  const message =
    isRecord(data) && typeof data.message === 'string'
      ? data.message
      : `Yêu cầu thất bại (HTTP ${status}).`
  const code =
    isRecord(data) && typeof data.code === 'string' ? data.code : null
  return new ApiError(message, status, code)
}

const REFRESH_PATH = '/auth/refresh'
/** Không refresh cho chính các request đăng nhập / refresh / đăng xuất. */
const NO_REFRESH_PATHS = ['/auth/login', REFRESH_PATH, '/auth/logout']

function canRefreshFor(config: InternalAxiosRequestConfig | undefined) {
  if (!config || config.isAuthRetry) return false
  const url = config.url ?? ''
  return !NO_REFRESH_PATHS.some((path) => url.endsWith(path))
}

/** Đang refresh → mọi request 401 cùng lúc chờ chung 1 promise (single-flight). */
let refreshPromise: Promise<boolean> | null = null

/**
 * Nhiều tab cùng mở: refresh token đổi mới mỗi lần dùng, 2 tab cùng refresh
 * bằng 1 token sẽ bị API coi là dùng lại và thu hồi phiên. Nên các tab xếp
 * hàng qua Web Locks, và tab đến sau thấy vừa có tab refresh xong thì chỉ gọi lại.
 */
const REFRESH_LOCK_NAME = 'check-top:auth-refresh'
const LAST_REFRESH_STORAGE_KEY = 'check-top.auth.last-refresh-at'

function readLastRefreshAt(): number {
  try {
    return Number(localStorage.getItem(LAST_REFRESH_STORAGE_KEY)) || 0
  } catch {
    return 0
  }
}

function writeLastRefreshAt(time: number): void {
  try {
    localStorage.setItem(LAST_REFRESH_STORAGE_KEY, String(time))
  } catch {
    // localStorage bị chặn → bỏ qua (chỉ mất tối ưu đa tab)
  }
}

async function refreshIfStale(requestSentAt: number): Promise<boolean> {
  // Tab khác đã refresh sau khi request này được gửi → cookie đã là token mới
  if (readLastRefreshAt() > requestSentAt) return true
  try {
    const response = await client.post(REFRESH_PATH, undefined, {
      notify: { error: false },
    })
    writeLastRefreshAt(Date.now())
    window.dispatchEvent(
      new CustomEvent(SESSION_REFRESHED_EVENT, { detail: response.data }),
    )
    return true
  } catch {
    return false
  }
}

/** `true` = đã có access token mới (cookie đã được API cập nhật). */
function refreshSession(requestSentAt: number): Promise<boolean> {
  refreshPromise ??= (
    'locks' in navigator
      ? navigator.locks.request(REFRESH_LOCK_NAME, () =>
          refreshIfStale(requestSentAt),
        )
      : refreshIfStale(requestSentAt)
  ).finally(() => {
    refreshPromise = null
  })
  return refreshPromise
}

/** `detail.code` = mã 401 gốc (VD `SESSION_REVOKED`) để chọn câu thông báo. */
function signalUnauthorized(code: string | null): void {
  window.dispatchEvent(
    new CustomEvent(UNAUTHORIZED_EVENT, { detail: { code } }),
  )
}

const client = axios.create({
  baseURL: API_BASE_URL,
  timeout: REQUEST_TIMEOUT_MS,
  // Gửi kèm cookie phiên đăng nhập (httpOnly, do API đặt)
  withCredentials: true,
  headers: { Accept: 'application/json' },
})

client.interceptors.request.use((config) => {
  config.sentAt ??= Date.now()
  return config
})

client.interceptors.response.use(
  (response) => {
    notifySuccess(response.config.notify, response.data)
    return response
  },
  async (error: unknown) => {
    if (!axios.isAxiosError(error)) throw error
    if (axios.isCancel(error)) throw error
    const apiError = toApiError(error)
    const { config } = error

    if (apiError.status === 401) {
      // Mọi 401 (TOKEN_EXPIRED, UNAUTHENTICATED…) → thử lấy token mới 1 lần
      if (
        canRefreshFor(config) &&
        config &&
        (await refreshSession(config.sentAt ?? 0))
      ) {
        // Gọi lại request gốc đúng 1 lần với access token mới rồi chạy tiếp
        return client.request({ ...config, isAuthRetry: true })
      }
      // Hết phiên (không có token / refresh hỏng) → AuthProvider đăng xuất.
      // Không toast lỗi 401 ở đây: AuthProvider báo "phiên đã hết hạn" 1 lần.
      if (canRefreshFor(config) || config?.isAuthRetry) {
        signalUnauthorized(apiError.code)
      }
      throw apiError
    }

    notifyError(config?.notify, apiError)
    throw apiError
  },
)

/** `params` → query string (`?page=1&pageSize=20`), bỏ qua giá trị `undefined`. */
type RequestConfigType = Pick<
  AxiosRequestConfig,
  'notify' | 'signal' | 'params'
>

/** Trả `unknown` để nơi gọi tự validate shape. 204 → `null`. */
async function send(
  config: AxiosRequestConfig & { url: string },
): Promise<unknown> {
  const response = await client.request<unknown>(config)
  return response.status === 204 ? null : response.data
}

export const http = {
  get: (url: string, config?: RequestConfigType) =>
    send({ ...config, url, method: 'GET' }),
  post: (url: string, data?: unknown, config?: RequestConfigType) =>
    send({ ...config, url, method: 'POST', data }),
  put: (url: string, data?: unknown, config?: RequestConfigType) =>
    send({ ...config, url, method: 'PUT', data }),
  patch: (url: string, data?: unknown, config?: RequestConfigType) =>
    send({ ...config, url, method: 'PATCH', data }),
  delete: (url: string, config?: RequestConfigType) =>
    send({ ...config, url, method: 'DELETE' }),
}

/**
 * Chạy 1 thao tác không qua HTTP (mock localStorage) với cùng quy tắc thông báo
 * như `http` — để chế độ mock và API thật báo giống hệt nhau.
 */
export async function runNotified<T>(
  task: () => T | Promise<T>,
  config?: HttpNotifyConfig,
): Promise<T> {
  try {
    const result = await task()
    notifySuccess(config, result)
    return result
  } catch (error) {
    notifyError(config, error)
    throw error
  }
}
