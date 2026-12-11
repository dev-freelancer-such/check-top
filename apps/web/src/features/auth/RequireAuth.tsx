import { Loader2 } from 'lucide-react'
import type { ReactElement } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'

import { useAuth } from './context'

import { PATHS } from '@/router/routes'

/** Màn chờ khi đang hỏi server phiên đăng nhập — tránh nháy sang màn khác. */
function SessionLoader(): ReactElement {
  return (
    <div
      role="status"
      aria-live="polite"
      className="grid min-h-[100dvh] place-items-center bg-background text-muted-foreground"
    >
      <span className="flex items-center gap-2 fs-13">
        <Loader2 aria-hidden className="size-4 animate-spin" />
        Đang kiểm tra phiên đăng nhập…
      </span>
    </div>
  )
}

/**
 * Layout route cho khu admin: chưa đăng nhập (không có phiên hợp lệ) →
 * chuyển sang màn đăng nhập, nhớ trang đang mở để quay lại sau.
 */
export function ProtectedLayout({
  children,
}: {
  /** Khung bọc các trang con (VD: AppShell) — mặc định chỉ `<Outlet />` */
  children?: ReactElement
}): ReactElement {
  const { isAuthenticated, isInitializing } = useAuth()
  const location = useLocation()

  if (isInitializing) return <SessionLoader />
  if (!isAuthenticated) {
    return (
      <Navigate
        to={PATHS.authLogin}
        replace
        state={{ from: location.pathname + location.search }}
      />
    )
  }
  return children ?? <Outlet />
}

/** Layout route cho màn đăng nhập/đăng ký: đã đăng nhập → vào thẳng app. */
export function GuestLayout(): ReactElement {
  const { isAuthenticated, isInitializing } = useAuth()
  if (isInitializing) return <SessionLoader />
  if (isAuthenticated) return <Navigate to={PATHS.root} replace />
  return <Outlet />
}
