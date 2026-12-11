import { lazy } from 'react'

export { RequireSuperAdmin } from './RequireSuperAdmin'
export { useUserFilterOptions } from './use-user-filter-options'

/** Trang quản lý user tải theo route (chunk riêng). */
export const UsersPage = lazy(() => import('./components/UsersPage'))
