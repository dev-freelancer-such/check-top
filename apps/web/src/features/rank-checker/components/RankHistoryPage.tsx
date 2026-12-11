import {
  PAGE_SIZE_OPTIONS,
  RANK_RUN_SORT_FIELDS,
  type RankRunSortField,
} from '@check-top/shared'
import {
  AlertTriangle,
  Eye,
  History,
  RefreshCw,
  Search,
  UserRound,
} from 'lucide-react'
import { useState, type ReactElement } from 'react'
import { Link } from 'react-router-dom'

import { fetchRankRunsPage } from '../rank-checker.api'
import { getSearchLocaleLabel } from '../rank-checker.service'
import type { RankRunSummaryModel } from '../rank-checker.types'

import { RankRunDetailDialog } from './RankRunDetailDialog'

import { PageBody, PageHeader } from '@/components/layout/PageHeader'
import {
  Button,
  buttonVariants,
  Card,
  Chip,
  DataTable,
  type DataTableColumn,
  EmptyState,
  Select,
} from '@/components/ui'
import { queryKeys } from '@/core/query-client'
import { useUserFilterOptions } from '@/features/users'
import { usePaginatedList } from '@/hooks/use-paginated-list'
import { formatAveragePosition, formatDateTime } from '@/lib/format'
import { PATHS } from '@/router/routes'

function RankHistoryPage(): ReactElement {
  const list = usePaginatedList(fetchRankRunsPage, {
    baseKey: queryKeys.rankRuns.all,
    defaultSort: 'createdAt' as RankRunSortField,
    defaultFilters: { userId: undefined as string | undefined },
    errorMessage: 'Không tải được lịch sử kiểm tra.',
  })
  const { reload, errorMessage } = list
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null)
  const userFilter = useUserFilterOptions('Mọi user')

  const ownerColumn: DataTableColumn<RankRunSummaryModel> = {
    key: 'owner',
    header: 'Người chạy',
    cellClassName: 'whitespace-nowrap',
    accessor: (run) =>
      run.owner ? (
        <span title={run.owner.fullName}>@{run.owner.username}</span>
      ) : (
        '—'
      ),
  }

  const columns: DataTableColumn<RankRunSummaryModel>[] = [
    {
      key: 'createdAt',
      header: 'Thời gian',
      sortable: true,
      sortValue: (run) => run.createdAt,
      cellClassName: 'font-medium whitespace-nowrap',
      accessor: (run) => formatDateTime(run.createdAt),
    },
    ...(userFilter.isEnabled ? [ownerColumn] : []),
    {
      key: 'gl',
      header: 'Google',
      accessor: (run) => (
        <span className="whitespace-nowrap">
          {getSearchLocaleLabel(run.gl)} · Top {run.depth}
        </span>
      ),
    },
    { key: 'keywordCount', header: 'Keyword', sortable: true, align: 'right' },
    { key: 'domainCount', header: 'Domain', sortable: true, align: 'right' },
    { key: 'rankedPairs', header: 'Lọt top', sortable: true, align: 'right' },
    { key: 'top10Pairs', header: 'Top 10', sortable: true, align: 'right' },
    {
      key: 'averagePosition',
      header: 'Vị trí TB',
      sortable: true,
      align: 'right',
      sortValue: (run) => run.averagePosition,
      accessor: (run) => formatAveragePosition(run.averagePosition),
    },
    {
      key: 'isCancelled',
      header: 'Trạng thái',
      accessor: (run) =>
        run.isCancelled ? (
          <Chip tone="warning" size="sm" hasDot>
            Đã dừng
          </Chip>
        ) : (
          <Chip tone="success" size="sm" hasDot>
            Hoàn tất
          </Chip>
        ),
    },
    {
      key: 'actions',
      header: <span className="sr-only">Hành động</span>,
      align: 'right',
      cellClassName:
        '[&>button]:opacity-0 [&>button]:transition-opacity group-hover:[&>button]:opacity-100 [&>button:focus-visible]:opacity-100',
      accessor: (run) => (
        <Button
          variant="ghost"
          size="sm"
          leftIcon={<Eye aria-hidden />}
          aria-label={`Xem lượt kiểm tra ${formatDateTime(run.createdAt)}`}
          onClick={(event) => {
            event.stopPropagation()
            setSelectedRunId(run.id)
          }}
        >
          Xem
        </Button>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Lịch sử kiểm tra"
        subtitle="Mọi lượt đã tìm kiếm — bấm vào một dòng để xem chi tiết"
        actions={
          <Button
            variant="secondary"
            leftIcon={<RefreshCw aria-hidden />}
            loading={list.isLoading}
            loadingText="Đang tải…"
            onClick={reload}
          >
            Tải lại
          </Button>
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
        {userFilter.isEnabled ? (
          <div className="flex flex-wrap items-center gap-2.5">
            <Select
              className="w-56"
              leftIcon={<UserRound aria-hidden />}
              options={userFilter.options}
              value={list.filters.userId ?? ''}
              onChange={(userId) =>
                list.setFilters({ userId: userId || undefined })
              }
            />
          </div>
        ) : null}
        <Card className="overflow-hidden p-0">
          <DataTable
            columns={columns}
            data={list.items}
            rowKey="id"
            loading={list.isInitialLoading}
            refreshing={list.isLoading && !list.isInitialLoading}
            sort={{ key: list.query.sort, direction: list.query.order }}
            onSortChange={({ key, direction }) => {
              const field = RANK_RUN_SORT_FIELDS.find((item) => item === key)
              if (field) list.setSort(field, direction)
            }}
            emptyState={
              <EmptyState
                icon={<History aria-hidden />}
                title="Chưa có lượt kiểm tra nào"
                description="Mỗi lần kiểm tra thứ hạng xong sẽ được lưu lại ở đây."
                actions={
                  <Link
                    to={PATHS.rankChecker}
                    className={buttonVariants({ size: 'sm' })}
                  >
                    <Search aria-hidden />
                    Kiểm tra thứ hạng
                  </Link>
                }
              />
            }
            onRowClick={(run) => setSelectedRunId(run.id)}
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
      <RankRunDetailDialog
        runId={selectedRunId}
        onClose={() => setSelectedRunId(null)}
      />
    </>
  )
}

export default RankHistoryPage
