import type { DomainStat } from '@check-top/shared'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, TrendingUp } from 'lucide-react'
import type { ReactElement } from 'react'

import { KEYWORD_SERIES } from '../rank-checker.constants'
import { fetchDomainTrend } from '../rank-trend.api'

import {
  BarChart,
  Button,
  Card,
  CardDescription,
  CardTitle,
  DataTable,
  type DataTableColumn,
  Dialog,
  Skeleton,
} from '@/components/ui'
import { queryKeys } from '@/core/query-client'
import { formatAveragePosition, formatDateTime } from '@/lib/format'

interface DomainTrendDialogPropsInterface {
  /** `null` = đóng */
  domain: string | null
  /** Super admin đang xem số liệu của user khác */
  userId: string | undefined
  onClose: () => void
}

const DIALOG_WIDTH = 960
/** Số lượt gần nhất hiện trên chart (bảng vẫn hiện đủ) */
const CHART_POINT_LIMIT = 20

const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
})

const COLUMNS: DataTableColumn<DomainStat>[] = [
  {
    key: 'checkedAt',
    header: 'Lượt kiểm tra',
    cellClassName: 'whitespace-nowrap font-medium',
    accessor: (point) => formatDateTime(new Date(point.checkedAt)),
  },
  { key: 'checkedKeywords', header: 'Keyword', align: 'right' },
  { key: 'rankedKeywords', header: 'Lọt top', align: 'right' },
  { key: 'top3Keywords', header: 'Top 3', align: 'right' },
  { key: 'top10Keywords', header: 'Top 10', align: 'right' },
  {
    key: 'bestPosition',
    header: 'Tốt nhất',
    align: 'right',
    accessor: (point) =>
      point.bestPosition === null ? '—' : `#${point.bestPosition}`,
  },
  {
    key: 'averagePosition',
    header: 'Vị trí TB',
    align: 'right',
    accessor: (point) => formatAveragePosition(point.averagePosition),
  },
  {
    key: 'estimatedClicks',
    header: 'Click ước tính',
    align: 'right',
    accessor: (point) => Math.round(point.estimatedClicks),
  },
]

/** Xu hướng 1 domain: số keyword lọt top theo nhóm vị trí qua từng lượt. */
function DomainTrendDialog({
  domain,
  userId,
  onClose,
}: DomainTrendDialogPropsInterface): ReactElement {
  const { data, isPending, isError } = useQuery({
    queryKey: queryKeys.analytics.trend(domain ?? '', userId ?? ''),
    queryFn: () => fetchDomainTrend(domain ?? '', userId),
    enabled: domain !== null,
  })
  const points = data?.points ?? []
  const chartPoints = points.slice(-CHART_POINT_LIMIT)

  return (
    <Dialog
      isOpen={domain !== null}
      onClose={onClose}
      width={DIALOG_WIDTH}
      icon={<TrendingUp aria-hidden />}
      title={domain ?? ''}
      description={
        data ? `${points.length} lượt kiểm tra có domain này` : undefined
      }
      className="top-10 max-h-[calc(100vh-80px)]"
      footer={
        <Button variant="secondary" className="ml-auto" onClick={onClose}>
          Đóng
        </Button>
      }
    >
      <div className="flex flex-col gap-5 bg-background p-4 sm:p-6">
        {isError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-input bg-danger-soft px-3 py-2.5 fs-13 text-danger"
          >
            <AlertTriangle aria-hidden className="mt-px size-4 flex-none" />
            <span>Không tải được xu hướng của domain.</span>
          </div>
        ) : null}
        {isPending && domain !== null ? (
          <Skeleton className="h-64 rounded-card" />
        ) : null}
        {data ? (
          <>
            <Card className="p-4 sm:p-[22px]">
              <CardTitle>Số keyword lọt top qua các lượt</CardTitle>
              <CardDescription>
                Chia theo nhóm vị trí · hiển thị tối đa {CHART_POINT_LIMIT} lượt
                gần nhất
              </CardDescription>
              <BarChart
                className="mt-[22px]"
                series={KEYWORD_SERIES}
                data={chartPoints.map((point) => ({
                  id: point.runId,
                  label: SHORT_DATE_FORMATTER.format(new Date(point.checkedAt)),
                  values: {
                    top3: point.top3Keywords,
                    top10: point.top10Keywords - point.top3Keywords,
                    beyond10: point.rankedKeywords - point.top10Keywords,
                  },
                }))}
                ariaLabel={`Xu hướng thứ hạng của ${domain ?? ''}`}
              />
            </Card>
            <Card className="overflow-hidden p-0">
              <DataTable
                columns={COLUMNS}
                data={[...points].reverse()}
                rowKey="runId"
              />
            </Card>
          </>
        ) : null}
      </div>
    </Dialog>
  )
}

export { DomainTrendDialog }
