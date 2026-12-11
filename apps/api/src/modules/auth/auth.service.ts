import { HttpError } from '../../lib/http-error.ts'
import {
  DUMMY_PASSWORD_HASH,
  hashPassword,
  verifyPassword,
} from '../../lib/password.ts'
import { prisma } from '../../lib/prisma.ts'
import { signAccessToken } from '../../lib/jwt.ts'
import {
  createRefreshToken,
  hashRefreshToken,
} from '../../lib/session-token.ts'

import type { IssuedTokens } from './auth.cookie.ts'

import {
  ACCESS_ERROR_CODES,
  AUTH_ERROR_CODES,
  USER_ADMIN_MESSAGES,
  LOGIN_LOCK_MINUTES,
  LOGIN_MAX_FAILED_ATTEMPTS,
  type AuthUser,
  type ChangePasswordInput,
  type DeleteAccountInput,
  type LoginInput,
  type UpdateProfileInput,
} from '@check-top/shared'

const DAY_MS = 24 * 60 * 60 * 1000
/** "Ghi nhớ thiết bị": refresh token sống 30 ngày, gia hạn mỗi lần refresh */
const PERSISTENT_SESSION_MS = 30 * DAY_MS
/** Không ghi nhớ: cookie mất khi đóng trình duyệt, server vẫn chặn sau 1 ngày */
const BROWSER_SESSION_MS = DAY_MS
/**
 * 2 tab cùng refresh 1 lúc: tab chậm hơn gửi refresh token vừa bị thay. Trong khoảng
 * này coi là hợp lệ (chỉ cấp access token mới); quá khoảng này = token bị lộ → huỷ phiên.
 */
const REFRESH_REUSE_GRACE_MS = 60 * 1000

const USER_SELECT = {
  id: true,
  username: true,
  fullName: true,
  role: true,
} as const

export interface SessionResult extends IssuedTokens {
  user: AuthUser
}

function accountDisabled(): HttpError {
  return new HttpError(403, USER_ADMIN_MESSAGES.accountDisabled, {
    code: ACCESS_ERROR_CODES.ACCOUNT_DISABLED,
  })
}

/** 401 (không phải 403) để web đi luồng hết phiên → về màn đăng nhập với câu "đã bị khoá". */
function accountDisabledSession(): HttpError {
  return new HttpError(401, USER_ADMIN_MESSAGES.accountDisabled, {
    code: ACCESS_ERROR_CODES.ACCOUNT_DISABLED,
  })
}

function refreshInvalid(): HttpError {
  return new HttpError(401, 'Phiên đăng nhập đã hết hạn, hãy đăng nhập lại', {
    code: AUTH_ERROR_CODES.REFRESH_INVALID,
  })
}

function getSessionExpiry(isPersistent: boolean, from = Date.now()): Date {
  return new Date(
    from + (isPersistent ? PERSISTENT_SESSION_MS : BROWSER_SESSION_MS),
  )
}

/** Cấp access token (JWT) + refresh token cho 1 phiên. */
async function issueTokens(
  user: AuthUser,
  session: { id: string; isPersistent: boolean; expiresAt: Date },
  refreshToken?: string,
): Promise<SessionResult> {
  const access = await signAccessToken({ user, sessionId: session.id })
  return {
    user,
    accessToken: access.token,
    accessTokenExpiresAt: access.expiresAt,
    refreshToken,
    refreshTokenExpiresAt: session.expiresAt,
    isPersistent: session.isPersistent,
  }
}

/** Tạo phiên mới (đăng nhập) trên 1 thiết bị. */
async function createSession(
  user: AuthUser,
  isPersistent: boolean,
  userAgent: string | undefined,
): Promise<SessionResult> {
  const refreshToken = createRefreshToken()
  const session = await prisma.session.create({
    data: {
      userId: user.id,
      refreshTokenHash: await hashRefreshToken(refreshToken),
      isPersistent,
      userAgent: userAgent?.slice(0, 300) ?? null,
      expiresAt: getSessionExpiry(isPersistent),
    },
    select: { id: true, isPersistent: true, expiresAt: true },
  })
  // Dọn phiên hết hạn của user này
  await prisma.session.deleteMany({
    where: { userId: user.id, expiresAt: { lt: new Date() } },
  })
  return issueTokens(user, session, refreshToken)
}

/**
 * Đổi refresh token lấy access token mới + refresh token mới (rotation).
 * Token đã bị thay mà vẫn được dùng sau thời gian ân hạn → huỷ cả phiên.
 */
export async function refreshSession(
  refreshToken: string,
): Promise<SessionResult> {
  const tokenHash = await hashRefreshToken(refreshToken)
  const now = Date.now()
  const session = await prisma.session.findUnique({
    where: { refreshTokenHash: tokenHash },
    select: {
      id: true,
      isPersistent: true,
      expiresAt: true,
      user: { select: { ...USER_SELECT, isActive: true } },
    },
  })

  if (!session) {
    const reused = await prisma.session.findUnique({
      where: { previousRefreshTokenHash: tokenHash },
      select: {
        id: true,
        isPersistent: true,
        expiresAt: true,
        rotatedAt: true,
        user: { select: { ...USER_SELECT, isActive: true } },
      },
    })
    if (!reused) throw refreshInvalid()
    if (!reused.user.isActive) throw accountDisabled()
    const isWithinGrace =
      reused.rotatedAt !== null &&
      now - reused.rotatedAt.getTime() <= REFRESH_REUSE_GRACE_MS &&
      reused.expiresAt.getTime() > now
    if (isWithinGrace) {
      // Tab khác vừa refresh xong — trình duyệt đã có refresh token mới, chỉ cấp access token
      return issueTokens(toAuthUser(reused.user), reused)
    }
    await prisma.session.deleteMany({ where: { id: reused.id } })
    throw refreshInvalid()
  }

  if (session.expiresAt.getTime() <= now) {
    await prisma.session.deleteMany({ where: { id: session.id } })
    throw refreshInvalid()
  }
  if (!session.user.isActive) {
    await prisma.session.deleteMany({ where: { userId: session.user.id } })
    throw accountDisabled()
  }

  const nextRefreshToken = createRefreshToken()
  const updated = await prisma.session.update({
    where: { id: session.id },
    data: {
      refreshTokenHash: await hashRefreshToken(nextRefreshToken),
      previousRefreshTokenHash: tokenHash,
      rotatedAt: new Date(now),
      lastUsedAt: new Date(now),
      // Ghi nhớ thiết bị: còn dùng thì gia hạn; không ghi nhớ: giữ hạn cũ (tối đa 1 ngày)
      ...(session.isPersistent
        ? { expiresAt: getSessionExpiry(true, now) }
        : {}),
    },
    select: { id: true, isPersistent: true, expiresAt: true },
  })
  return issueTokens(toAuthUser(session.user), updated, nextRefreshToken)
}

export async function login(
  input: LoginInput,
  userAgent?: string,
): Promise<SessionResult> {
  const user = await prisma.user.findUnique({
    where: { username: input.username },
    select: {
      ...USER_SELECT,
      passwordHash: true,
      failedLoginCount: true,
      lockedUntil: true,
      isActive: true,
    },
  })
  const now = new Date()
  if (user?.lockedUntil && user.lockedUntil > now) {
    const minutesLeft = Math.ceil(
      (user.lockedUntil.getTime() - now.getTime()) / 60_000,
    )
    throw new HttpError(
      429,
      `Nhập sai quá nhiều lần. Thử lại sau ${minutesLeft} phút.`,
    )
  }
  // Luôn chạy verify để thời gian phản hồi như nhau dù sai username hay mật khẩu
  const isValid = await verifyPassword(
    input.password,
    user?.passwordHash ?? DUMMY_PASSWORD_HASH,
  )
  if (!user || !isValid) {
    if (user) await recordFailedLogin(user.id, user.failedLoginCount, now)
    throw new HttpError(401, 'Sai tên tài khoản hoặc mật khẩu')
  }
  if (!user.isActive) throw accountDisabled()
  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: now, failedLoginCount: 0, lockedUntil: null },
  })
  return createSession(toAuthUser(user), input.isRememberDevice, userAgent)
}

/** Sai đủ LOGIN_MAX_FAILED_ATTEMPTS lần liên tiếp → khoá LOGIN_LOCK_MINUTES phút. */
async function recordFailedLogin(
  userId: string,
  failedLoginCount: number,
  now: Date,
): Promise<void> {
  const nextCount = failedLoginCount + 1
  const shouldLock = nextCount >= LOGIN_MAX_FAILED_ATTEMPTS
  await prisma.user.update({
    where: { id: userId },
    data: shouldLock
      ? {
          failedLoginCount: 0,
          lockedUntil: new Date(now.getTime() + LOGIN_LOCK_MINUTES * 60_000),
        }
      : { failedLoginCount: nextCount },
  })
}

function toAuthUser(user: AuthUser): AuthUser {
  return {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    role: user.role,
  }
}

/** Kiểm tra mật khẩu hiện tại của user đang đăng nhập (đổi mật khẩu / xoá tài khoản). */
async function assertPassword(userId: string, password: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true },
  })
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    throw new HttpError(400, 'Mật khẩu hiện tại không đúng')
  }
}

export async function updateProfile(
  userId: string,
  input: UpdateProfileInput,
): Promise<AuthUser> {
  return prisma.user.update({
    where: { id: userId },
    data: { fullName: input.fullName },
    select: USER_SELECT,
  })
}

/** Đổi mật khẩu + đăng xuất mọi thiết bị khác (giữ phiên hiện tại). */
export async function changePassword(
  userId: string,
  currentSessionId: string,
  input: ChangePasswordInput,
): Promise<void> {
  await assertPassword(userId, input.currentPassword)
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await hashPassword(input.newPassword) },
  })
  // Thiết bị khác mất refresh token ngay; access token của họ còn tối đa ACCESS_TOKEN_TTL
  await prisma.session.deleteMany({
    where: { userId, id: { not: currentSessionId } },
  })
}

/** Đăng xuất mọi thiết bị (kể cả thiết bị hiện tại). */
export async function logoutAll(userId: string): Promise<void> {
  await prisma.session.deleteMany({ where: { userId } })
}

/** Xoá tài khoản — cascade xoá phiên, group, lịch sử, số liệu phân tích. */
export async function deleteAccount(
  userId: string,
  input: DeleteAccountInput,
): Promise<void> {
  await assertPassword(userId, input.password)
  await prisma.user.delete({ where: { id: userId } })
}

/** Đăng xuất thiết bị hiện tại: xoá phiên theo refresh token (cả token vừa bị thay). */
export async function logout(refreshToken: string): Promise<void> {
  const tokenHash = await hashRefreshToken(refreshToken)
  await prisma.session.deleteMany({
    where: {
      OR: [
        { refreshTokenHash: tokenHash },
        { previousRefreshTokenHash: tokenHash },
      ],
    },
  })
}

/** Thu hồi 1 phiên theo id (claim `sid` của access token). */
export async function revokeSession(
  userId: string,
  sessionId: string,
): Promise<void> {
  await prisma.session.deleteMany({ where: { id: sessionId, userId } })
}

/**
 * Phiên của access token còn hiệu lực không (gọi mỗi request trong `requireAuth`).
 * Đăng xuất / đổi mật khẩu / xoá tài khoản / refresh token bị lộ đều xoá dòng session
 * → JWT gắn với phiên đó mất hiệu lực ngay, không phải đợi hết 10 phút.
 * Trả user mới nhất từ DB (tên, role vừa đổi) thay vì claim cũ trong JWT.
 */
export async function getActiveSessionUser(
  sessionId: string,
  userId: string,
): Promise<AuthUser | null> {
  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    select: {
      userId: true,
      expiresAt: true,
      user: { select: { ...USER_SELECT, isActive: true } },
    },
  })
  if (!session || session.userId !== userId) {
    // Khoá tài khoản xoá luôn phiên → báo đúng lý do thay vì "phiên bị thu hồi"
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { isActive: true },
    })
    if (user && !user.isActive) throw accountDisabledSession()
    return null
  }
  if (session.expiresAt.getTime() <= Date.now()) return null
  if (!session.user.isActive) throw accountDisabledSession()
  return toAuthUser(session.user)
}

/** User mới nhất từ DB (tên hiển thị có thể vừa đổi, access token còn giữ tên cũ). */
export async function getCurrentUser(userId: string): Promise<AuthUser> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: USER_SELECT,
  })
  if (!user) throw refreshInvalid()
  return user
}

/**
 * Cấp lại access token cho phiên hiện tại (sau khi đổi tên → claim trong JWT mới).
 * Phiên đã bị thu hồi → 401.
 */
export async function reissueAccessToken(
  user: AuthUser,
  sessionId: string,
): Promise<SessionResult> {
  const session = await prisma.session.findFirst({
    where: { id: sessionId, userId: user.id, expiresAt: { gt: new Date() } },
    select: { id: true, isPersistent: true, expiresAt: true },
  })
  if (!session) throw refreshInvalid()
  return issueTokens(user, session)
}
