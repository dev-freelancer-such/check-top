import { Suspense, type ReactNode } from 'react'
import { createBrowserRouter, Navigate } from 'react-router-dom'

import { PATHS } from './routes'

import { AppShell } from '@/components/layout/AppShell'
import { GuestLayout, ProtectedLayout } from '@/features/auth'
import {
  DomainTrendPage,
  RankCheckerPage,
  RankCheckerProvider,
  RankGroupsPage,
  RankHistoryPage,
} from '@/features/rank-checker'
import { RequireSuperAdmin, UsersPage } from '@/features/users'
import { SignIn } from '@/pages/auth'

/** Trang lazy: chưa tải xong thì để trống (thường chỉ vài chục ms). */
function withSuspense(page: ReactNode): ReactNode {
  return <Suspense fallback={null}>{page}</Suspense>
}

/** Bỏ dấu "/" đầu để dùng làm child path dưới "/" */
function toChildPath(path: string): string {
  return path.slice(1)
}

export const router = createBrowserRouter([
  // Layout admin: phải có phiên đăng nhập hợp lệ
  {
    path: PATHS.root,
    element: (
      <ProtectedLayout>
        <RankCheckerProvider>
          <AppShell />
        </RankCheckerProvider>
      </ProtectedLayout>
    ),
    children: [
      { index: true, element: <Navigate to={PATHS.rankChecker} replace /> },
      {
        path: toChildPath(PATHS.rankChecker),
        element: withSuspense(<RankCheckerPage />),
      },
      {
        path: toChildPath(PATHS.rankGroups),
        element: withSuspense(<RankGroupsPage />),
      },
      {
        path: toChildPath(PATHS.rankAnalytics),
        element: withSuspense(<RankHistoryPage />),
      },
      {
        path: toChildPath(PATHS.domainTrends),
        element: withSuspense(<DomainTrendPage />),
      },
      {
        path: toChildPath(PATHS.adminUsers),
        element: (
          <RequireSuperAdmin>{withSuspense(<UsersPage />)}</RequireSuperAdmin>
        ),
      },
    ],
  },
  // Layout khách (đăng nhập): đã đăng nhập thì vào thẳng app
  {
    element: <GuestLayout />,
    children: [{ path: PATHS.authLogin, element: withSuspense(<SignIn />) }],
  },
  { path: '*', element: <Navigate to={PATHS.root} replace /> },
])
