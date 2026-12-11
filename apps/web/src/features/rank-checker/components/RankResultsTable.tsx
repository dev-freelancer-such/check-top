import { Download, ExternalLink, Loader2, SearchX } from 'lucide-react'
import { useState, type ReactElement } from 'react'

import { RankRowStatusEnum, RESULTS_PAGE_SIZE } from '../rank-checker.constants'
import { buildRankCsv, downloadCsv } from '../rank-checker.service'
import type {
  LastRunInterface,
  RankRowInterface,
  SiteHealthInterface,
} from '../rank-checker.types'

import { SiteStatusChip } from './SiteHealthCard'

import {
  Button,
  Card,
  CardDescription,
  CardTitle,
  Chip,
  DataTable,
  type DataTableColumn,
  EmptyState,
  Segmented,
} from '@/components/ui'
import { notify } from '@/lib/notify'
import type { ToneEnumType } from '@/lib/tone'

interface RankResultsTablePropsInterface {
  rows: RankRowInterface[]
  lastRun: LastRunInterface
  isRunning: boolean
  /** Tình trạng truy cập từng domain; trống = ẩn cột */
  siteHealth?: readonly SiteHealthInterface[]
}

const RankFilterEnum = {
  RANKED: 'ranked',
  ALL: 'all',
} as const

type RankFilterEnumType = (typeof RankFilterEnum)[keyof typeof RankFilterEnum]

const RANK_FILTER_OPTIONS = [
  { value: RankFilterEnum.RANKED, label: 'Đang có top' },
  { value: RankFilterEnum.ALL, label: 'Tất cả' },
] as const

function formatDisplayUrl(url: string): string {
  try {
    return decodeURI(url)
  } catch {
    return url
  }
}

function getPositionTone(position: number): ToneEnumType {
  if (position <= 3) return 'success'
  if (position <= 10) return 'primary'
  if (position <= 30) return 'warning'
  return 'neutral'
}

function PositionCell({
  row,
  depth,
}: {
  row: RankRowInterface
  depth: number
}): ReactElement {
  switch (row.status) {
    case RankRowStatusEnum.PENDING:
      return <span className="fs-12.5 text-muted-foreground">Chờ</span>
    case RankRowStatusEnum.CHECKING:
      return (
        <span className="inline-flex items-center gap-1.5 fs-12.5 text-muted-foreground">
          <Loader2 aria-hidden className="size-3.5 animate-spin" />
          Đang tìm
        </span>
      )
    case RankRowStatusEnum.ERROR:
      return (
        <Chip tone="danger" size="sm" title={row.errorMessage}>
          Lỗi
        </Chip>
      )
    case RankRowStatusEnum.DONE:
      return row.position === null ? (
        <Chip tone="neutral" size="sm">
          Ngoài top {depth}
        </Chip>
      ) : (
        <Chip tone={getPositionTone(row.position)} size="sm" hasDot>
          #{row.position}
        </Chip>
      )
  }
}

function RankResultsTable({
  rows,
  lastRun,
  isRunning,
  siteHealth = [],
}: RankResultsTablePropsInterface): ReactElement {
  const healthByDomain = new Map(
    siteHealth.map((health) => [health.domain, health]),
  )
  const [filter, setFilter] = useState<RankFilterEnumType>(
    RankFilterEnum.RANKED,
  )
  const [page, setPage] = useState(1)

  const rankedRows = rows.filter((row) => row.position !== null)
  const visibleRows = filter === RankFilterEnum.RANKED ? rankedRows : rows
  const exportableRows = visibleRows.filter(
    (row) => row.status === RankRowStatusEnum.DONE,
  )

  const columns: DataTableColumn<RankRowInterface>[] = [
    {
      key: 'keyword',
      header: 'Keyword',
      sortable: true,
      cellClassName: 'font-medium',
    },
    { key: 'domain', header: 'Domain', sortable: true },
    ...(siteHealth.length > 0
      ? [
          {
            key: 'siteStatus',
            header: 'Tình trạng site',
            width: 150,
            accessor: (row: RankRowInterface) => (
              <SiteStatusChip health={healthByDomain.get(row.domain)} />
            ),
          },
        ]
      : []),
    {
      key: 'position',
      header: 'Vị trí',
      sortable: true,
      width: 140,
      sortValue: (row) => row.position,
      accessor: (row) => <PositionCell row={row} depth={lastRun.depth} />,
    },
    {
      key: 'url',
      header: 'URL đang xếp hạng',
      accessor: (row) =>
        row.url ? (
          <a
            href={row.url}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex max-w-[420px] items-center gap-1 rounded text-primary hover:underline focus-visible:shadow-focus focus-visible:outline-none"
          >
            <span className="truncate">{formatDisplayUrl(row.url)}</span>
            <ExternalLink aria-hidden className="size-3.5 flex-none" />
          </a>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
  ]

  function handleFilterChange(nextFilter: RankFilterEnumType): void {
    setFilter(nextFilter)
    setPage(1)
  }

  function handleExport(): void {
    const csvContent = buildRankCsv(
      exportableRows,
      lastRun.depth,
      lastRun.checkedAt,
      siteHealth,
    )
    const dateStamp = lastRun.checkedAt.toISOString().slice(0, 10)
    downloadCsv(csvContent, `check-top-${filter}-${dateStamp}.csv`)
    notify({
      message: `Đã xuất ${exportableRows.length} dòng ra file CSV.`,
      tone: 'success',
    })
  }

  return (
    <Card className="overflow-hidden p-0">
      <div className="flex flex-wrap items-center gap-3 px-4 py-5 sm:px-6">
        <div className="min-w-0 flex-1">
          <CardTitle>Kết quả</CardTitle>
          <CardDescription>
            {rankedRows.length} cặp keyword–domain đang nằm trong top{' '}
            {lastRun.depth} · tổng {rows.length} dòng
          </CardDescription>
        </div>
        <Segmented
          ariaLabel="Lọc kết quả"
          options={RANK_FILTER_OPTIONS}
          value={filter}
          onChange={handleFilterChange}
        />
        <Button
          variant="secondary"
          leftIcon={<Download aria-hidden />}
          disabled={exportableRows.length === 0}
          onClick={handleExport}
        >
          Xuất CSV ({exportableRows.length})
        </Button>
      </div>
      <DataTable
        className="border-t border-border"
        columns={columns}
        data={visibleRows}
        rowKey="id"
        defaultSort={{ key: 'position', direction: 'asc' }}
        emptyState={
          <EmptyState
            icon={<SearchX aria-hidden />}
            title={
              isRunning
                ? 'Chưa có domain nào lọt top'
                : 'Không có domain nào trong top'
            }
            description={
              isRunning
                ? 'Đang tiếp tục kiểm tra các keyword còn lại…'
                : `Không domain nào nằm trong top ${String(lastRun.depth)} cho các keyword đã nhập.`
            }
            actions={
              filter === RankFilterEnum.RANKED && rows.length > 0 ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => handleFilterChange(RankFilterEnum.ALL)}
                >
                  Xem tất cả dòng
                </Button>
              ) : undefined
            }
          />
        }
        pagination={{
          page,
          pageSize: RESULTS_PAGE_SIZE,
          onPageChange: setPage,
        }}
      />
    </Card>
  )
}

export { RankResultsTable }
