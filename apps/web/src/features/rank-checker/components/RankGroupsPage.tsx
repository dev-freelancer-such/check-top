import { PAGE_SIZE_OPTIONS, type RankGroupSortField } from '@check-top/shared'
import {
  AlertTriangle,
  Copy,
  FolderOpen,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router-dom'

import {
  bulkDeleteRankGroups,
  createRankGroup,
  deleteRankGroup,
  duplicateRankGroup,
  fetchRankGroupsPage,
  updateRankGroup,
} from '../rank-checker.api'
import type {
  RankCheckerLocationStateInterface,
  RankGroupDraftInterface,
  RankGroupInterface,
} from '../rank-checker.types'

import { RankGroupDeleteDialog, RankGroupEditDialog } from './RankGroupDialogs'

import { PageBody, PageHeader } from '@/components/layout/PageHeader'
import {
  Button,
  Card,
  DataTable,
  type DataTableColumn,
  EmptyState,
  Input,
} from '@/components/ui'
import { IS_MOCK_API } from '@/core/env.config'
import { ApiError } from '@/core/http'
import { queryKeys } from '@/core/query-client'
import { usePaginatedList } from '@/hooks/use-paginated-list'
import { formatDateTime } from '@/lib/format'
import { PATHS } from '@/router/routes'

/** Số domain / keyword xem trước trong 1 ô. */
const PREVIEW_COUNT = 3

function ListPreview({
  items,
  unit,
}: {
  items: readonly string[]
  unit: string
}): ReactElement {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="font-semibold">
        {items.length} {unit}
      </span>
      {items.length > 0 ? (
        <span
          className="max-w-[320px] truncate fs-12 text-muted-foreground"
          title={items.join('\n')}
        >
          {items.slice(0, PREVIEW_COUNT).join(', ')}
          {items.length > PREVIEW_COUNT
            ? ` +${items.length - PREVIEW_COUNT}`
            : ''}
        </span>
      ) : null}
    </div>
  )
}

/** Cột bảng → field sắp xếp phía server (`RANK_GROUP_SORT_FIELDS`). */
const SORTABLE_COLUMNS: readonly string[] = ['name', 'updatedAt']

function isSortField(key: string): key is RankGroupSortField {
  return SORTABLE_COLUMNS.includes(key)
}

/** Bảng quản lý group domain + keyword: tìm, tạo, sửa, xoá. */
function RankGroupsPage(): ReactElement {
  const list = usePaginatedList(fetchRankGroupsPage, {
    baseKey: queryKeys.rankGroups.all,
    defaultSort: 'updatedAt' as RankGroupSortField,
    errorMessage: 'Không tải được danh sách group.',
  })
  /** `undefined` = đóng · `null` = tạo mới · group = đang sửa */
  const [editingGroup, setEditingGroup] = useState<
    RankGroupInterface | null | undefined
  >(undefined)
  /** Group chờ xác nhận xoá (1 hoặc nhiều) */
  const [deletingGroups, setDeletingGroups] = useState<RankGroupInterface[]>([])
  const [isDeleting, setIsDeleting] = useState(false)
  /** Đã chọn (giữ cả group ở trang khác) — id → group để hiện tên khi xoá */
  const [selectedGroups, setSelectedGroups] = useState<
    ReadonlyMap<string, RankGroupInterface>
  >(new Map())
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null)
  const navigate = useNavigate()

  const isSearching = list.query.q !== undefined

  /**
   * Lỗi (trùng tên, group bị sửa / xoá ở nơi khác…) ném ra để dialog hiện ngay trong form.
   * Gửi `expectedUpdatedAt` → không ghi đè bản người khác vừa lưu.
   */
  async function handleEditSubmit(
    draft: RankGroupDraftInterface,
  ): Promise<void> {
    try {
      if (editingGroup) {
        await updateRankGroup(
          editingGroup.id,
          { ...draft, expectedUpdatedAt: editingGroup.updatedAt },
          { isInline: true },
        )
      } else {
        await createRankGroup(draft, { isInline: true })
      }
    } catch (error) {
      // Bảng đang hiện dữ liệu cũ → tải lại cho khớp server
      if (error instanceof ApiError && [404, 409].includes(error.status)) {
        list.reload()
      }
      throw error
    }
    setEditingGroup(undefined)
    list.reload()
  }

  async function handleDeleteConfirm(): Promise<void> {
    const [firstGroup] = deletingGroups
    if (!firstGroup) return
    setIsDeleting(true)
    try {
      if (deletingGroups.length === 1) {
        await deleteRankGroup(firstGroup.id, firstGroup.name)
      } else {
        await bulkDeleteRankGroups(deletingGroups.map((group) => group.id))
      }
      const deletedIds = new Set(deletingGroups.map((group) => group.id))
      setSelectedGroups(
        (current) =>
          new Map([...current].filter(([id]) => !deletedIds.has(id))),
      )
      setDeletingGroups([])
      list.reload()
    } catch (error) {
      console.error('Delete rank group failed', error)
    } finally {
      setIsDeleting(false)
    }
  }

  async function handleDuplicate(group: RankGroupInterface): Promise<void> {
    setDuplicatingId(group.id)
    try {
      await duplicateRankGroup(group.id)
      list.reload()
    } catch (error) {
      console.error('Duplicate rank group failed', error)
    } finally {
      setDuplicatingId(null)
    }
  }

  function handleUseForCheck(group: RankGroupInterface): void {
    const state: RankCheckerLocationStateInterface = { groupId: group.id }
    void navigate(PATHS.rankChecker, { state })
  }

  function handleSelectionChange(selectedKeys: Set<string>): void {
    setSelectedGroups((current) => {
      const next = new Map<string, RankGroupInterface>()
      for (const id of selectedKeys) {
        const group =
          current.get(id) ?? list.items.find((item) => item.id === id)
        if (group) next.set(id, group)
      }
      return next
    })
  }

  const columns: DataTableColumn<RankGroupInterface>[] = [
    {
      key: 'name',
      header: 'Tên group',
      sortable: true,
      cellClassName: 'font-semibold',
    },
    {
      key: 'domains',
      header: 'Domain',
      accessor: (group) => <ListPreview items={group.domains} unit="domain" />,
    },
    {
      key: 'keywords',
      header: 'Keyword',
      accessor: (group) => (
        <ListPreview items={group.keywords} unit="keyword" />
      ),
    },
    {
      key: 'updatedAt',
      header: 'Cập nhật',
      sortable: true,
      width: 170,
      sortValue: (group) => new Date(group.updatedAt),
      cellClassName: 'whitespace-nowrap text-muted-foreground',
      accessor: (group) => formatDateTime(new Date(group.updatedAt)),
    },
    {
      key: 'actions',
      header: <span className="sr-only">Hành động</span>,
      align: 'right',
      width: 200,
      accessor: (group) => (
        <div
          className="flex justify-end gap-1"
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => event.stopPropagation()}
          role="presentation"
        >
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={`Kiểm tra thứ hạng với group ${group.name}`}
            title="Dùng để kiểm tra"
            onClick={() => handleUseForCheck(group)}
          >
            <Play aria-hidden />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={`Nhân bản group ${group.name}`}
            title="Nhân bản"
            loading={duplicatingId === group.id}
            onClick={() => void handleDuplicate(group)}
          >
            <Copy aria-hidden />
          </Button>
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<Pencil aria-hidden />}
            onClick={() => setEditingGroup(group)}
          >
            Sửa
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            className="text-danger"
            aria-label={`Xoá group ${group.name}`}
            title="Xoá group"
            onClick={() => setDeletingGroups([group])}
          >
            <Trash2 aria-hidden />
          </Button>
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Quản lý group"
        subtitle={
          IS_MOCK_API
            ? `${list.total} group · lưu trên trình duyệt này (chưa nối API)`
            : `${list.total} group · lưu trên server`
        }
        actions={
          <Button
            leftIcon={<Plus aria-hidden />}
            onClick={() => setEditingGroup(null)}
          >
            Tạo group
          </Button>
        }
      />
      <PageBody>
        <Card className="overflow-hidden p-0">
          <div className="flex flex-wrap items-center gap-3 px-4 py-4 sm:px-6">
            <div className="relative w-80 max-w-full">
              <Search
                aria-hidden
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                type="search"
                aria-label="Tìm group"
                placeholder="Tìm theo tên, domain hoặc keyword"
                className="pl-9"
                value={list.search}
                onChange={(event) => list.setSearch(event.target.value)}
              />
            </div>
            {isSearching && !list.isLoading ? (
              <span className="fs-12.5 text-muted-foreground">
                {list.total} group khớp “{list.query.q}”
              </span>
            ) : null}
          </div>
          {selectedGroups.size > 0 ? (
            <div
              role="region"
              aria-label="Thao tác với group đã chọn"
              className="mx-4 mb-4 flex flex-wrap items-center gap-2 rounded-input border border-primary bg-primary-soft px-3 py-2 fs-13 sm:mx-6"
            >
              <span className="font-semibold text-primary">
                Đã chọn {selectedGroups.size} group
              </span>
              <div className="ml-auto flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  leftIcon={<X aria-hidden />}
                  onClick={() => setSelectedGroups(new Map())}
                >
                  Bỏ chọn
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  leftIcon={<Trash2 aria-hidden />}
                  onClick={() =>
                    setDeletingGroups([...selectedGroups.values()])
                  }
                >
                  Xoá {selectedGroups.size} group
                </Button>
              </div>
            </div>
          ) : null}
          {list.errorMessage ? (
            <div
              role="alert"
              className="mx-4 mb-4 flex items-center gap-2 rounded-input bg-danger-soft px-3 py-2.5 fs-13 text-danger sm:mx-6"
            >
              <AlertTriangle aria-hidden className="size-4 flex-none" />
              <span className="flex-1">{list.errorMessage}</span>
              <Button
                variant="destructive-soft"
                size="xs"
                onClick={list.reload}
              >
                Thử lại
              </Button>
            </div>
          ) : null}
          <DataTable
            className="border-t border-border"
            columns={columns}
            data={list.items}
            rowKey="id"
            loading={list.isInitialLoading}
            refreshing={list.isLoading && !list.isInitialLoading}
            sort={{ key: list.query.sort, direction: list.query.order }}
            onSortChange={({ key, direction }) => {
              if (isSortField(String(key))) {
                list.setSort(String(key) as RankGroupSortField, direction)
              }
            }}
            onRowClick={(group) => setEditingGroup(group)}
            selection={{
              selectedKeys: new Set(selectedGroups.keys()),
              onChange: handleSelectionChange,
              getRowLabel: (group) => `Chọn group ${group.name}`,
            }}
            emptyState={
              <EmptyState
                icon={<FolderOpen aria-hidden />}
                title={
                  isSearching ? 'Không có group nào khớp' : 'Chưa có group nào'
                }
                description={
                  isSearching
                    ? 'Thử từ khoá khác hoặc xoá ô tìm kiếm.'
                    : 'Tạo group để lưu sẵn bộ domain + keyword, dùng lại cho các lần kiểm tra sau.'
                }
                actions={
                  isSearching ? undefined : (
                    <Button
                      size="sm"
                      leftIcon={<Plus aria-hidden />}
                      onClick={() => setEditingGroup(null)}
                    >
                      Tạo group
                    </Button>
                  )
                }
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

      <RankGroupEditDialog
        isOpen={editingGroup !== undefined}
        group={editingGroup ?? null}
        groups={list.items}
        onSubmit={handleEditSubmit}
        onClose={() => setEditingGroup(undefined)}
      />
      <RankGroupDeleteDialog
        groups={deletingGroups}
        isDeleting={isDeleting}
        onConfirm={() => void handleDeleteConfirm()}
        onClose={() => setDeletingGroups([])}
      />
    </>
  )
}

export default RankGroupsPage
