import type { AuthUser } from '@check-top/shared'
import { errors, jwtVerify, SignJWT } from 'jose'

import { env } from '../config/env.ts'

/**
 * JWT access token (HS256). Sống ngắn (ACCESS_TOKEN_TTL_SECONDS); hết hạn thì web gọi
 * /auth/refresh. `requireAuth` còn kiểm tra phiên `sid` trong DB → thu hồi tức thì.
 */
export const ACCESS_TOKEN_TTL_SECONDS = 10 * 60

const ISSUER = 'check-top-api'
const AUDIENCE = 'check-top-web'
const ALGORITHM = 'HS256'
/** HS256 cần khoá ≥ 256 bit */
const MIN_SECRET_LENGTH = 32

let cachedKey: Uint8Array | null = null

function getSigningKey(): Uint8Array {
  if (cachedKey) return cachedKey
  const secret = env.JWT_SECRET
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `Thiếu JWT_SECRET (≥ ${MIN_SECRET_LENGTH} ký tự): local đặt trong apps/api/.dev.vars, ` +
        'production dùng `wrangler secret put JWT_SECRET`',
    )
  }
  cachedKey = new TextEncoder().encode(secret)
  return cachedKey
}

/** Claim trong access token: `sub` = user id, `sid` = session id. */
export interface AccessTokenClaims {
  user: AuthUser
  sessionId: string
}

export async function signAccessToken({
  user,
  sessionId,
}: AccessTokenClaims): Promise<{ token: string; expiresAt: Date }> {
  const issuedAt = Math.floor(Date.now() / 1000)
  const expiresAtSeconds = issuedAt + ACCESS_TOKEN_TTL_SECONDS
  const token = await new SignJWT({
    sid: sessionId,
    username: user.username,
    name: user.fullName,
    role: user.role,
  })
    .setProtectedHeader({ alg: ALGORITHM, typ: 'JWT' })
    .setSubject(user.id)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt(issuedAt)
    .setExpirationTime(expiresAtSeconds)
    .sign(getSigningKey())
  return { token, expiresAt: new Date(expiresAtSeconds * 1000) }
}

export type VerifyAccessTokenResult =
  | { status: 'valid'; claims: AccessTokenClaims }
  | { status: 'expired' }
  | { status: 'invalid' }

/** Kiểm tra chữ ký, issuer, audience, hạn dùng; chỉ nhận HS256. */
export async function verifyAccessToken(
  token: string,
): Promise<VerifyAccessTokenResult> {
  try {
    const { payload } = await jwtVerify(token, getSigningKey(), {
      algorithms: [ALGORITHM],
      issuer: ISSUER,
      audience: AUDIENCE,
    })
    const { sub, sid, username, name, role } = payload
    if (
      typeof sub !== 'string' ||
      typeof sid !== 'string' ||
      typeof username !== 'string' ||
      typeof name !== 'string' ||
      typeof role !== 'string'
    ) {
      return { status: 'invalid' }
    }
    return {
      status: 'valid',
      claims: {
        user: { id: sub, username, fullName: name, role },
        sessionId: sid,
      },
    }
  } catch (error) {
    if (error instanceof errors.JWTExpired) return { status: 'expired' }
    return { status: 'invalid' }
  }
}
