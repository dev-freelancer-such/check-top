import { lazy } from 'react'

export { RankCheckerProvider } from './components/RankCheckerProvider'

/** Trang tải theo route (chunk riêng) — chỉ tải khi người dùng mở. */
export const RankCheckerPage = lazy(
  () => import('./components/RankCheckerPage'),
)
export const RankGroupsPage = lazy(() => import('./components/RankGroupsPage'))
export const RankHistoryPage = lazy(
  () => import('./components/RankHistoryPage'),
)
export const DomainTrendPage = lazy(
  () => import('./components/DomainTrendPage'),
)
