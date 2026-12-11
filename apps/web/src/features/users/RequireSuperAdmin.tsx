import { isSuperAdmin } from '@check-top/shared'
import type { ReactElement, ReactNode } from 'react'
import { Navigate } from 'react-router-dom'

import { useAuth } from '@/features/auth'
import { PATHS } from '@/router/routes'

/** Trang chỉ dành cho super admin — role khác về trang chính (API cũng trả 403). */
export function RequireSuperAdmin({
  children,
}: {
  children: ReactNode
}): ReactElement {
  const { user } = useAuth()
  if (!isSuperAdmin(user?.role)) {
    return <Navigate to={PATHS.rankChecker} replace />
  }
  return <>{children}</>
}
