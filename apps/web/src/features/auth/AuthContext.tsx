import {
  ACCESS_ERROR_CODES,
  AUTH_ERROR_CODES,
  authUserSchema,
  USER_ADMIN_MESSAGES,
} from '@check-top/shared'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, type ReactNode } from 'react'

import { fetchCurrentUser, signInRequest, signOutRequest } from './auth.api'
import {
  AuthContext,
  type AuthContextValue,
  type AuthUser,
  type SignInInput,
} from './context'

import { SESSION_REFRESHED_EVENT, UNAUTHORIZED_EVENT } from '@/core/http'
import { queryKeys } from '@/core/query-client'
import { setStorageUserScope } from '@/core/user-scope'
import { notify } from '@/lib/notify'

/** Hỏi server phiên hiện tại (cookie httpOnly gửi kèm) — gắn scope dữ liệu theo user. */
async function loadSessionUser(): Promise<AuthUser | null> {
  const user = await fetchCurrentUser()
  setStorageUserScope(user?.id ?? null)
  return user
}

/**
 * Phiên đăng nhập = query `queryKeys.auth.me` (React Query).
 * Cookie phiên là httpOnly → JS không đọc được; "đã đăng nhập" nghĩa là
 * `GET /auth/me` trả về user (mock: user lưu trong localStorage).
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const sessionQuery = useQuery({
    queryKey: queryKeys.auth.me,
    queryFn: loadSessionUser,
    // Phiên chỉ đổi khi đăng nhập/đăng xuất/401 — không tự refetch
    staleTime: Infinity,
  })
  const user = sessionQuery.data ?? null

  /** Đổi user → bỏ toàn bộ cache dữ liệu của user cũ, chỉ giữ phiên mới. */
  const setSessionUser = useCallback(
    (nextUser: AuthUser | null) => {
      setStorageUserScope(nextUser?.id ?? null)
      queryClient.removeQueries({
        predicate: (query) => query.queryKey[0] !== queryKeys.auth.me[0],
      })
      queryClient.setQueryData(queryKeys.auth.me, nextUser)
    },
    [queryClient],
  )

  // Axios vừa refresh token → cập nhật thông tin đăng nhập trong React Query
  useEffect(() => {
    function handleRefreshed(event: Event): void {
      const parsed = authUserSchema.safeParse(
        event instanceof CustomEvent ? event.detail : null,
      )
      if (!parsed.success) return
      const current = queryClient.getQueryData<AuthUser | null>(
        queryKeys.auth.me,
      )
      if (current?.id === parsed.data.id) {
        // Cùng user → chỉ cập nhật thông tin (tên, vai trò…), giữ cache dữ liệu
        queryClient.setQueryData(queryKeys.auth.me, parsed.data)
      } else {
        setSessionUser(parsed.data)
      }
    }
    window.addEventListener(SESSION_REFRESHED_EVENT, handleRefreshed)
    return () =>
      window.removeEventListener(SESSION_REFRESHED_EVENT, handleRefreshed)
  }, [queryClient, setSessionUser])

  // Phiên hết hạn / bị xoá ở server (API trả 401) → về màn đăng nhập
  useEffect(() => {
    function handleUnauthorized(event: Event): void {
      // Chỉ báo khi đang đăng nhập (lúc mở app chưa có phiên thì im lặng)
      if (!queryClient.getQueryData(queryKeys.auth.me)) return
      const detail: unknown =
        event instanceof CustomEvent ? event.detail : undefined
      const code =
        typeof detail === 'object' && detail !== null && 'code' in detail
          ? detail.code
          : null
      setSessionUser(null)
      notify({
        message:
          code === ACCESS_ERROR_CODES.ACCOUNT_DISABLED
            ? USER_ADMIN_MESSAGES.accountDisabled
            : code === AUTH_ERROR_CODES.SESSION_REVOKED
              ? 'Phiên đã bị đăng xuất từ thiết bị khác. Vui lòng đăng nhập lại.'
              : 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
        tone: 'info',
      })
    }
    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized)
    return () =>
      window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized)
  }, [queryClient, setSessionUser])

  const signIn = useCallback(
    async (input: SignInInput): Promise<AuthUser> => {
      const signedInUser = await signInRequest(input)
      setSessionUser(signedInUser)
      return signedInUser
    },
    [setSessionUser],
  )

  const signOut = useCallback(() => {
    setSessionUser(null)
    signOutRequest().catch((error: unknown) => {
      console.error('Sign out failed', error)
    })
  }, [setSessionUser])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: !!user,
      // Lỗi mạng khi hỏi phiên → coi như chưa đăng nhập (không kẹt màn chờ)
      isInitializing: sessionQuery.isPending,
      signIn,
      signOut,
    }),
    [user, sessionQuery.isPending, signIn, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
