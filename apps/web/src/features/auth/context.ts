import type { AuthUser as SharedAuthUser, LoginInput } from '@check-top/shared'
import { createContext, useContext } from 'react'

/** Type lấy từ schema dùng chung với API (@check-top/shared). */
export type AuthUser = SharedAuthUser
/** Đăng nhập: username + mật khẩu + "ghi nhớ thiết bị" */
export type SignInInput = LoginInput

export interface AuthContextValue {
  user: AuthUser | null
  isAuthenticated: boolean
  /** Đang hỏi server phiên hiện tại — chưa biết đã đăng nhập hay chưa */
  isInitializing: boolean
  signIn: (input: SignInInput) => Promise<AuthUser>
  signOut: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth phải nằm trong <AuthProvider>')
  return context
}
