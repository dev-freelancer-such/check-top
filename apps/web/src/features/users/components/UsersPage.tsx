import {
  ADMIN_USER_SORT_FIELDS,
  PAGE_SIZE_OPTIONS,
  USER_ROLE_LABELS,
  USER_ROLES,
  type AdminUser,
  type AdminUserSortField,
} from '@check-top/shared'
import {
  AlertTriangle,
  Lock,
  LockOpen,
  RefreshCw,
  Search,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react'
import { useState, type ReactElement } from 'react'

import {
  deleteAdminUser,
  fetchAdminUsersPage,
  updateAdminUser,
  type AdminUserFiltersType,
} from '../users.api'

import {
  UserConfirmDialog,
  type UserConfirmActionType,
} from './UserConfirmDialog'
import { UserCreateDialog } from './UserCreateDialog'

import { PageBody, PageHeader } from '@/components/layout/PageHeader'
import {
  Avatar,
  Button,
  Card,
  Chip,
  DataTable,
  type DataTableColumn,
  EmptyState,
  Input,
  Select,
} from '@/components/ui'
import { queryKeys } from '@/core/query-client'
import { useAuth } from '@/features/auth'
import { usePaginatedList } from '@/hooks/use-paginated-list'
import { formatDateTime } from '@/lib/format'

const ALL = ''

const ROLE_FILTER_OPTIONS = [
  { value: ALL, label: 'Mọi quyền' },
  ...USER_ROLES.map((role) => ({ value: role, label: USER_ROLE_LABELS[role] })),
]

const STATUS_FILTER_OPTIONS = [
  { value: ALL, label: 'Mọi trạng thái' },
  { value: 'active', label: 'Đang hoạt động' },
  { value: 'disabled', label: 'Đã khoá' },
]

function formatOptionalDate(iso: string | null): string {
  return iso ? formatDateTime(new Date(iso)) : '—'
}

/** Quản lý tài khoản — chỉ super admin vào được (route bọc `RequireSuperAdmin`). */
function UsersPage(): ReactElement {
  const { user: currentUser } = useAuth()
  const actorId = currentUser?.id ?? null
  const list = usePaginatedList<
    AdminUser,
    AdminUserSortField,
    AdminUserFiltersType
  >(fetchAdminUsersPage, {
    baseKey: queryKeys.adminUsers.all,
    defaultSort: 'createdAt',
    errorMessage: 'Không tải được danh sách user.',
  })
  const { reload, errorMessage } = list
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [confirm, setConfirm] = useState<{
    action: UserConfirmActionType
    user: AdminUser
  } | null>(null)
  const [pendingUserId, setPendingUserId] = useState<string | null>(null)

  async function enableUser(user: AdminUser): Promise<void> {
    setPendingUserId(user.id)
    try {
      await updateAdminUser(
        actorId,
        user.id,
        { isActive: true },
        `Đã mở khoá “${user.username}”`,
      )
      reload()
    } catch {
      // Lỗi đã được toast
    } finally {
      setPendingUserId(null)
    }
  }

  async function handleConfirm(reason: string): Promise<void> {
    if (!confirm) return
    const { action, user } = confirm
    if (action === 'delete') {
      await deleteAdminUser(actorId, user)
    } else {
      await updateAdminUser(
        actorId,
        user.id,
        { isActive: false, disabledReason: reason || undefined },
        `Đã khoá “${user.username}”`,
      )
    }
    reload()
  }

  const columns: DataTableColumn<AdminUser>[] = [
    {
      key: 'username',
      header: 'Tài khoản',
      sortable: true,
      accessor: (user) => (
        <div className="flex items-center gap-2.5">
          <Avatar
            name={user.fullName || user.username}
            size={30}
            className="fs-12"
          />
          <div className="min-w-0">
            <div className="truncate font-semibold">
              {user.fullName}
              {user.id === actorId ? (
                <span className="ml-1.5 fs-11.5 font-normal text-muted-foreground">
                  (bạn)
                </span>
              ) : null}
            </div>
            <div className="truncate fs-12 text-muted-foreground">
              @{user.username}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Quyền',
      accessor: (user) => (
        <Chip
          tone={user.role === 'super_admin' ? 'primary' : 'neutral'}
          size="sm"
        >
          {USER_ROLE_LABELS[user.role]}
        </Chip>
      ),
    },
    {
      key: 'isActive',
      header: 'Trạng thái',
      accessor: (user) =>
        user.isActive ? (
          <Chip tone="success" size="sm" hasDot>
            Hoạt động
          </Chip>
        ) : (
          <span title={user.disabledReason ?? undefined}>
            <Chip tone="danger" size="sm" hasDot>
              Đã khoá
            </Chip>
          </span>
        ),
    },
    { key: 'groupCount', header: 'Group', align: 'right' },
    { key: 'runCount', header: 'Lượt kiểm tra', align: 'right' },
    {
      key: 'lastLoginAt',
      header: 'Đăng nhập gần nhất',
      sortable: true,
      cellClassName: 'whitespace-nowrap',
      accessor: (user) => formatOptionalDate(user.lastLoginAt),
    },
    {
      key: 'createdAt',
      header: 'Ngày tạo',
      sortable: true,
      cellClassName: 'whitespace-nowrap',
      accessor: (user) => formatOptionalDate(user.createdAt),
    },
    {
      key: 'actions',
      header: <span className="sr-only">Hành động</span>,
      align: 'right',
      accessor: (user) => {
        const isSelf = user.id === actorId
        return (
          <div className="flex justify-end gap-1">
            {user.isActive ? (
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<Lock aria-hidden />}
                disabled={isSelf}
                onClick={() => setConfirm({ action: 'disable', user })}
              >
                Khoá
              </Button>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<LockOpen aria-hidden />}
                loading={pendingUserId === user.id}
                onClick={() => void enableUser(user)}
              >
                Mở khoá
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<Trash2 aria-hidden />}
              disabled={isSelf}
              className="text-danger"
              aria-label={`Xoá ${user.username}`}
              onClick={() => setConfirm({ action: 'delete', user })}
            >
              Xoá
            </Button>
          </div>
        )
      },
    },
  ]

  return (
    <>
      <PageHeader
        title="Quản lý user"
        subtitle="Tạo, khoá và xoá tài khoản — chỉ super admin thấy trang này"
        actions={
          <>
            <Button
              variant="secondary"
              leftIcon={<RefreshCw aria-hidden />}
              loading={list.isLoading}
              loadingText="Đang tải…"
              onClick={reload}
            >
              Tải lại
            </Button>
            <Button
              leftIcon={<UserPlus aria-hidden />}
              onClick={() => setIsCreateOpen(true)}
            >
              Tạo tài khoản
            </Button>
          </>
        }
      />
      <PageBody>
        {errorMessage ? (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-input bg-danger-soft px-3 py-2.5 fs-13 text-danger"
          >
            <AlertTriangle aria-hidden className="size-4 flex-none" />
            <span className="flex-1">{errorMessage}</span>
            <Button variant="destructive-soft" size="xs" onClick={reload}>
              Thử lại
            </Button>
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1">
            <Search
              aria-hidden
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              value={list.search}
              onChange={(event) => list.setSearch(event.target.value)}
              placeholder="Tìm theo tài khoản hoặc tên"
              aria-label="Tìm user"
              className="pl-9"
            />
          </div>
          <Select
            className="w-44"
            options={ROLE_FILTER_OPTIONS}
            value={list.filters.role ?? ALL}
            onChange={(role) => list.setFilters({ role: role || undefined })}
          />
          <Select
            className="w-44"
            options={STATUS_FILTER_OPTIONS}
            value={list.filters.status ?? ALL}
            onChange={(status) =>
              list.setFilters({ status: status || undefined })
            }
          />
        </div>
        <Card className="overflow-hidden p-0">
          <DataTable
            columns={columns}
            data={list.items}
            rowKey="id"
            loading={list.isInitialLoading}
            refreshing={list.isLoading && !list.isInitialLoading}
            sort={{ key: list.query.sort, direction: list.query.order }}
            onSortChange={({ key, direction }) => {
              const field = ADMIN_USER_SORT_FIELDS.find((item) => item === key)
              if (field) list.setSort(field, direction)
            }}
            emptyState={
              <EmptyState
                icon={<Users aria-hidden />}
                title="Không có user nào"
                description="Thử đổi bộ lọc hoặc tạo tài khoản mới."
              />
            }
            pagination={{
              page: list.query.page,
              pageSize: list.query.pageSize,
              total: list.total,
              onPageChange: list.setPage,
              onPageSizeChange: list.setPageSize,
              pageSizeOptions: PAGE_SIZE_OPTIONS,
            }}
          />
        </Card>
      </PageBody>
      <UserCreateDialog
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreated={reload}
      />
      <UserConfirmDialog
        key={confirm ? `${confirm.action}-${confirm.user.id}` : 'none'}
        action={confirm?.action ?? null}
        user={confirm?.user ?? null}
        onClose={() => setConfirm(null)}
        onConfirm={handleConfirm}
      />
    </>
  )
}

export default UsersPage
