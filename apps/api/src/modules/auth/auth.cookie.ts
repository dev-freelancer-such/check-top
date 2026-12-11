import type { CookieOptions, Request, Response } from 'express'

/**
 * 2 cookie httpOnly (JS phía web không đọc được → XSS không lấy được token):
 *   ct_access   JWT access token, gửi kèm mọi request `/api/*`
 *   ct_refresh  refresh token, chỉ gửi tới `/api/auth/*` (refresh / logout)
 */
export const ACCESS_COOKIE_NAME = 'ct_access'
export const REFRESH_COOKIE_NAME = 'ct_refresh'
const REFRESH_COOKIE_PATH = '/api/auth'
/** Cookie phiên cũ (trước khi chuyển sang JWT) — xoá khi gặp */
const LEGACY_SESSION_COOKIE_NAME = 'ct_session'

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '[::1]'])

function getBaseOptions(req: Request, path: string): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    // Local chạy http → không đặt Secure; production (https) luôn Secure
    secure: !LOCAL_HOSTNAMES.has(req.hostname),
    path,
  }
}

/** Đọc 1 cookie từ header (không cần thêm package cookie-parser). */
function readCookie(req: Request, name: string): string | null {
  const header = req.headers.cookie
  if (!header) return null
  for (const part of header.split(';')) {
    const separatorIndex = part.indexOf('=')
    if (separatorIndex === -1) continue
    if (part.slice(0, separatorIndex).trim() === name) {
      return decodeURIComponent(part.slice(separatorIndex + 1).trim())
    }
  }
  return null
}

/** Access token: header `Authorization: Bearer` (script/tool) hoặc cookie (web). */
export function readAccessToken(req: Request): string | null {
  const authorization = req.headers.authorization
  if (authorization?.startsWith('Bearer ')) return authorization.slice(7)
  return readCookie(req, ACCESS_COOKIE_NAME)
}

export function readRefreshToken(req: Request): string | null {
  return readCookie(req, REFRESH_COOKIE_NAME)
}

export interface IssuedTokens {
  accessToken: string
  accessTokenExpiresAt: Date
  /** Không có khi chỉ cấp lại access token (refresh trong thời gian ân hạn) */
  refreshToken?: string
  refreshTokenExpiresAt: Date
  /** "Ghi nhớ thiết bị": cookie có hạn; không thì cookie mất khi đóng trình duyệt */
  isPersistent: boolean
}

export function setAuthCookies(
  req: Request,
  res: Response,
  tokens: IssuedTokens,
): void {
  // Cookie access sống bằng cả phiên (không phải 10 phút): JWT tự hết hạn bên trong,
  // để API trả `TOKEN_EXPIRED` (web refresh) thay vì trình duyệt xoá cookie →
  // request không có token → `UNAUTHENTICATED` → web đăng xuất nhầm.
  res.cookie(ACCESS_COOKIE_NAME, tokens.accessToken, {
    ...getBaseOptions(req, '/'),
    ...(tokens.isPersistent ? { expires: tokens.refreshTokenExpiresAt } : {}),
  })
  if (tokens.refreshToken) {
    res.cookie(REFRESH_COOKIE_NAME, tokens.refreshToken, {
      ...getBaseOptions(req, REFRESH_COOKIE_PATH),
      ...(tokens.isPersistent ? { expires: tokens.refreshTokenExpiresAt } : {}),
    })
  }
  if (readCookie(req, LEGACY_SESSION_COOKIE_NAME)) {
    res.clearCookie(LEGACY_SESSION_COOKIE_NAME, getBaseOptions(req, '/'))
  }
}

export function clearAuthCookies(req: Request, res: Response): void {
  res.clearCookie(ACCESS_COOKIE_NAME, getBaseOptions(req, '/'))
  res.clearCookie(REFRESH_COOKIE_NAME, getBaseOptions(req, REFRESH_COOKIE_PATH))
  res.clearCookie(LEGACY_SESSION_COOKIE_NAME, getBaseOptions(req, '/'))
}
