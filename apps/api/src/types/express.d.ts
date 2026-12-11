import type { AuthUser } from '@check-top/shared'

declare global {
  namespace Express {
    interface Request {
      /** Gắn bởi `requireAuth` (claim trong JWT access token) */
      authUser?: AuthUser
      /** Gắn bởi `requireAuth` — claim `sid`, id dòng trong bảng `sessions` */
      sessionId?: string
      /** Gắn bởi `validate()` — đọc qua `getValidated()` */
      validated?: unknown
    }
  }
}

export {}
