import { isSuperAdmin } from '@check-top/shared'
import {
  BarChart3,
  FolderCog,
  LineChart,
  Search,
  UsersRound,
  type LucideIcon,
} from 'lucide-react'

import { PATHS } from '@/router/routes'

interface NavItemInterface {
  label: string
  icon: LucideIcon
  to: string
  /** Chỉ super admin thấy */
  isSuperAdminOnly?: boolean
}

/** Sidebar menu + command palette (⌘K) — thêm màn mới thì thêm 1 dòng ở đây. */
export const NAV_ITEMS: readonly NavItemInterface[] = [
  { label: 'Kiểm tra thứ hạng', icon: Search, to: PATHS.rankChecker },
  { label: 'Quản lý group', icon: FolderCog, to: PATHS.rankGroups },
  { label: 'Phân tích', icon: BarChart3, to: PATHS.rankAnalytics },
  { label: 'Xu hướng domain', icon: LineChart, to: PATHS.domainTrends },
  {
    label: 'Quản lý user',
    icon: UsersRound,
    to: PATHS.adminUsers,
    isSuperAdminOnly: true,
  },
]

/** Menu theo quyền của user đang đăng nhập. */
export function getNavItems(
  role: string | null | undefined,
): readonly NavItemInterface[] {
  const canSeeAdmin = isSuperAdmin(role)
  return NAV_ITEMS.filter((item) => !item.isSuperAdminOnly || canSeeAdmin)
}
