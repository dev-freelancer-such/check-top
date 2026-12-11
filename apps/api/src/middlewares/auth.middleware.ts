import {
  ACCESS_ERROR_CODES,
  AUTH_ERROR_CODES,
  isSuperAdmin,
  USER_ADMIN_MESSAGES,
  type AuthUser,
} from '@check-top/shared'
import type { Request, RequestHandler } from 'express'

import { HttpError } from '../lib/http-error.ts'
import { verifyAccessToken } from '../lib/jwt.ts'
import { readAccessToken } from '../modules/auth/auth.cookie.ts'
import { getActiveSessionUser } from '../modules/auth/auth.service.ts'

/**
 * Bắt buộc đăng nhập:
 *   1. Kiểm tra JWT access token (chữ ký, issuer, audience, hạn).
 *   2. Kiểm tra phiên (`sid`) còn trong DB → thu hồi có hiệu lực ngay (1 truy vấn theo khoá chính).
 * Gắn `req.authUser` (đọc mới từ DB) + `req.sessionId`.
 *   JWT hết hạn       → 401 `TOKEN_EXPIRED`   (web tự gọi /auth/refresh rồi gửi lại)
 *   Phiên bị thu hồi  → 401 `SESSION_REVOKED` (về màn đăng nhập)
 *   Tài khoản bị khoá → 401 `ACCOUNT_DISABLED` (về màn đăng nhập)
 *   Thiếu / sai token → 401 `UNAUTHENTICATED` (về màn đăng nhập)
 */
export const requireAuth: RequestHandler = async (req, _res, next) => {
  const token = readAccessToken(req)
  const result = token ? await verifyAccessToken(token) : null
  if (result?.status === 'valid') {
    const { user, sessionId } = result.claims
    const activeUser = await getActiveSessionUser(sessionId, user.id)
    if (!activeUser) {
      throw new HttpError(401, 'Phiên đăng nhập đã bị thu hồi', {
        code: AUTH_ERROR_CODES.SESSION_REVOKED,
      })
    }
    req.authUser = activeUser
    req.sessionId = sessionId
    next()
    return
  }
  throw result?.status === 'expired'
    ? new HttpError(401, 'Phiên truy cập đã hết hạn', {
        code: AUTH_ERROR_CODES.TOKEN_EXPIRED,
      })
    : new HttpError(401, 'Bạn cần đăng nhập', {
        code: AUTH_ERROR_CODES.UNAUTHENTICATED,
      })
}

/** Chỉ super admin — đặt sau `requireAuth`; role khác → 403 `FORBIDDEN`. */
export const requireSuperAdmin: RequestHandler = (req, _res, next) => {
  if (!isSuperAdmin(getAuthUser(req).role)) {
    throw new HttpError(403, USER_ADMIN_MESSAGES.forbidden, {
      code: ACCESS_ERROR_CODES.FORBIDDEN,
    })
  }
  next()
}

/** User đang đăng nhập (từ JWT) — chỉ dùng trong route đã qua `requireAuth`. */
export function getAuthUser(req: Request): AuthUser {
  if (!req.authUser) {
    throw new HttpError(401, 'Bạn cần đăng nhập', {
      code: AUTH_ERROR_CODES.UNAUTHENTICATED,
    })
  }
  return req.authUser
}

/** Id phiên (claim `sid`) — chỉ dùng trong route đã qua `requireAuth`. */
export function getSessionId(req: Request): string {
  if (!req.sessionId) {
    throw new HttpError(401, 'Bạn cần đăng nhập', {
      code: AUTH_ERROR_CODES.UNAUTHENTICATED,
    })
  }
  return req.sessionId
}
