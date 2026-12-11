import { PAGE_SIZE_OPTIONS, type DomainAnalytics } from '@check-top/shared'
import { useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  Globe,
  History,
  RefreshCw,
  Search,
  Trophy,
  TrendingUp,
  UserRound,
} from 'lucide-react'
import { useState, type ReactElement } from 'react'
import { Link } from 'react-router-dom'

import { fetchAnalyticsOverview, fetchDomainAnalytics } from '../rank-trend.api'

import { DomainTrendDialog } from './DomainTrendDialog'

import { PageBody, PageHeader } from '@/components/layout/PageHeader'
import {
  Button,
  buttonVariants,
  Card,
  DataTable,
  type DataTableColumn,
  EmptyState,
  Input,
  Select,
  StatCard,
} from '@/components/ui'
import { queryKeys } from '@/core/query-client'
import { useUserFilterOptions } from '@/features/users'
import { formatAveragePosition, formatDateTime } from '@/lib/format'
import { cn } from '@/lib/utils'
import { PATHS } from '@/router/routes'

const DEFAULT_PAGE_SIZE = 20

/**
 * Thay đổi so với lượt trước: "+2" xanh / "−1" đỏ. `isLowerBetter` cho vị trí
 * trung bình (số nhỏ hơn = tốt hơn).
 */
function Delta({
  value,
  isLowerBetter = false,
  digits = 0,
}: {
  value: number | null | undefined
  isLowerBetter?: boolean
  digits?: number
}): ReactElement | null {
  if (value === null || value === undefined) return null
  const rounded = Number(value.toFixed(digits))
  if (rounded === 0) return null
  const isBetter = isLowerBetter ? rounded < 0 : rounded > 0
  return (
    <span
      className={cn(
        'ml-1.5 fs-11.5 font-semibold',
        isBetter ? 'text-success' : 'text-danger',
      )}
    >
      {rounded > 0 ? '+' : '−'}
      {Math.abs(rounded).toFixed(digits)}
    </span>
  )
}

const COLUMNS: DataTableColumn<DomainAnalytics>[] = [
  {
    key: 'domain',
    header: 'Domain',
    sortable: true,
    cellClassName: 'font-medium',
  },
  {
    key: 'runCount',
    header: 'Số lượt',
    sortable: true,
    align: 'right',
  },
  {
    key: 'rankedKeywords',
    header: 'Lọt top',
    sortable: true,
    align: 'right',
    sortValue: (item) => item.latest.rankedKeywords,
    accessor: (item) => (
      <span className="whitespace-nowrap">
        {item.latest.rankedKeywords}
        <Delta value={item.change?.rankedKeywords} />
      </span>
    ),
  },
  {
    key: 'top10Keywords',
    header: 'Top 10',
    sortable: true,
    align: 'right',
    sortValue: (item) => item.latest.top10Keywords,
    accessor: (item) => (
      <span className="whitespace-nowrap">
        {item.latest.top10Keywords}
        <Delta value={item.change?.top10Keywords} />
      </span>
    ),
  },
  {
    key: 'averagePosition',
    header: 'Vị trí TB',
    sortable: true,
    align: 'right',
    sortValue: (item) => item.latest.averagePosition,
    accessor: (item) => (
      <span className="whitespace-nowrap">
        {formatAveragePosition(item.latest.averagePosition)}
        <Delta value={item.change?.averagePosition} isLowerBetter digits={1} />
      </span>
    ),
  },
  {
    key: 'estimatedClicks',
    header: 'Click ước tính',
    sortable: true,
    align: 'right',
    sortValue: (item) => item.latest.estimatedClicks,
    accessor: (item) => (
      <span className="whitespace-nowrap">
        {Math.round(item.latest.estimatedClicks)}
        <Delta value={item.change?.estimatedClicks} />
      </span>
    ),
  },
  {
    key: 'checkedAt',
    header: 'Lượt gần nhất',
    sortable: true,
    sortValue: (item) => item.latest.checkedAt,
    cellClassName: 'whitespace-nowrap',
    accessor: (item) => formatDateTime(new Date(item.latest.checkedAt)),
  },
]

/** Xu hướng domain qua nhiều lượt kiểm tra — bấm 1 domain để xem chi tiết. */
function DomainTrendPage(): ReactElement {
  const userFilter = useUserFilterOptions('Của tôi')
  const [userId, setUserId] = useState<string | undefined>(undefined)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
  const [selectedDomain, setSelectedDomain] = useState<string | null>(null)

  const overview = useQuery({
    queryKey: queryKeys.analytics.overview(userId ?? ''),
    queryFn: () => fetchAnalyticsOverview(userId),
  })
  const domains = useQuery({
    queryKey: queryKeys.analytics.domains(userId ?? ''),
    queryFn: () => fetchDomainAnalytics(userId),
  })

  const needle = search.trim().toLowerCase()
  const visibleDomains = (domains.data ?? []).filter((item) =>
    item.domain.includes(needle),
  )
  const isError = overview.isError || domains.isError
  const isFetching = overview.isFetching || domains.isFetching

  function reload(): void {
    void overview.refetch()
    void domains.refetch()
  }

  function changeUser(nextUserId: string | null): void {
    setUserId(nextUserId || undefined)
    setPage(1)
  }

  return (
    <>
      <PageHeader
        title="Xu hướng domain"
        subtitle="Thứ hạng của từng domain qua các lượt kiểm tra — số màu là thay đổi so với lượt trước"
        actions={
          <Button
            variant="secondary"
            leftIcon={<RefreshCw aria-hidden />}
            loading={isFetching}
            loadingText="Đang tải…"
            onClick={reload}
          >
            Tải lại
          </Button>
        }
      />
      <PageBody>
        {isError ? (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-input bg-danger-soft px-3 py-2.5 fs-13 text-danger"
          >
            <AlertTriangle aria-hidden className="size-4 flex-none" />
            <span className="flex-1">Không tải được số liệu phân tích.</span>
            <Button variant="destructive-soft" size="xs" onClick={reload}>
              Thử lại
            </Button>
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-[18px] xl:grid-cols-4">
          <StatCard
            label="Lượt kiểm tra"
            value={overview.data?.runCount ?? '—'}
            icon={<History />}
            tone="info"
          />
          <StatCard
            label="Domain đã theo dõi"
            value={overview.data?.trackedDomains ?? '—'}
            icon={<Globe />}
            tone="primary"
          />
          <StatCard
            label="Tổng cặp lọt top"
            value={overview.data?.totalRankedPairs ?? '—'}
            icon={<TrendingUp />}
            tone="warning"
          />
          <StatCard
            label="Tổng cặp top 10"
            value={overview.data?.totalTop10Pairs ?? '—'}
            icon={<Trophy />}
            tone="success"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1">
            <Search
              aria-hidden
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setPage(1)
              }}
              placeholder="Tìm domain"
              aria-label="Tìm domain"
              className="pl-9"
            />
          </div>
          {userFilter.isEnabled ? (
            <Select
              className="w-56"
              leftIcon={<UserRound aria-hidden />}
              options={userFilter.options}
              value={userId ?? ''}
              onChange={changeUser}
            />
          ) : null}
        </div>

        <Card className="overflow-hidden p-0">
          <DataTable
            columns={COLUMNS}
            data={visibleDomains}
            rowKey="domain"
            loading={domains.isPending}
            refreshing={domains.isFetching && !domains.isPending}
            onRowClick={(item) => setSelectedDomain(item.domain)}
            emptyState={
              <EmptyState
                icon={<TrendingUp aria-hidden />}
                title={needle ? 'Không có domain phù hợp' : 'Chưa có số liệu'}
                description={
                  needle
                    ? 'Thử từ khoá khác.'
                    : 'Chạy kiểm tra thứ hạng để bắt đầu theo dõi xu hướng domain.'
                }
                actions={
                  needle ? undefined : (
                    <Link
                      to={PATHS.rankChecker}
                      className={buttonVariants({ size: 'sm' })}
                    >
                      <Search aria-hidden />
                      Kiểm tra thứ hạng
                    </Link>
                  )
                }
              />
            }
            pagination={{
              page,
              pageSize,
              onPageChange: setPage,
              onPageSizeChange: (nextPageSize) => {
                setPageSize(nextPageSize)
                setPage(1)
              },
              pageSizeOptions: PAGE_SIZE_OPTIONS,
            }}
          />
        </Card>
      </PageBody>
      <DomainTrendDialog
        domain={selectedDomain}
        userId={userId}
        onClose={() => setSelectedDomain(null)}
      />
    </>
  )
}

export default DomainTrendPage
