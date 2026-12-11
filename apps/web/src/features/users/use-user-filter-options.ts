import { isSuperAdmin, MAX_PAGE_SIZE } from '@check-top/shared'
import { useQuery } from '@tanstack/react-query'

import { fetchAdminUsersPage } from './users.api'

import type { SelectOption } from '@/components/ui'
import { queryKeys } from '@/core/query-client'
import { useAuth } from '@/features/auth'

interface UserFilterOptionsResultInterface {
  /** Chỉ super admin mới lọc theo user (API bỏ qua `userId` của staff) */
  isEnabled: boolean
  options: SelectOption[]
}

/**
 * Ô "Người chạy" cho super admin: option đầu = `allLabel` (giá trị ''), sau đó
 * tối đa MAX_PAGE_SIZE user theo tên tài khoản.
 */
export function useUserFilterOptions(
  allLabel: string,
): UserFilterOptionsResultInterface {
  const { user } = useAuth()
  const isEnabled = isSuperAdmin(user?.role)
  const { data } = useQuery({
    queryKey: [...queryKeys.adminUsers.all, 'filter-options'],
    queryFn: () =>
      fetchAdminUsersPage({
        page: 1,
        pageSize: MAX_PAGE_SIZE,
        sort: 'username',
        order: 'asc',
      }),
    enabled: isEnabled,
  })
  return {
    isEnabled,
    options: [
      { value: '', label: allLabel },
      ...(data?.items ?? []).map((item) => ({
        value: item.id,
        label: item.id === user?.id ? `${item.username} (bạn)` : item.username,
      })),
    ],
  }
}
