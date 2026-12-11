import { ExternalLink, Loader2 } from 'lucide-react'
import type { ReactElement } from 'react'

import { SITE_STATUS_META } from '../rank-checker.constants'
import { isSiteHealthy, sortSiteHealth } from '../rank-checker.service'
import type { SiteHealthInterface } from '../rank-checker.types'

import {
  Card,
  CardDescription,
  CardTitle,
  Chip,
  DataTable,
  type DataTableColumn,
} from '@/components/ui'

interface SiteHealthCardPropsInterface {
  siteHealth: readonly SiteHealthInterface[]
  /** Domain của lượt kiểm tra — domain chưa có kết quả hiện "Đang kiểm tra" */
  domains: readonly string[]
  isRunning: boolean
}

interface SiteHealthRowInterface {
  domain: string
  health: SiteHealthInterface | null
}

export function SiteStatusChip({
  health,
}: {
  health: SiteHealthInterface | null | undefined
}): ReactElement {
  if (!health) {
    return <span className="fs-12.5 text-muted-foreground">—</span>
  }
  const meta = SITE_STATUS_META[health.status]
  return (
    <Chip tone={meta.tone} size="sm" hasDot title={health.message}>
      {meta.label}
    </Chip>
  )
}

/** Bảng tình trạng truy cập từng domain: bị chặn, lỗi DNS/SSL/HTTP, chuyển hướng… */
function SiteHealthCard({
  siteHealth,
  domains,
  isRunning,
}: SiteHealthCardPropsInterface): ReactElement | null {
  const healthByDomain = new Map(
    siteHealth.map((health) => [health.domain, health]),
  )
  const sortedHealth = sortSiteHealth(siteHealth)
  const pendingDomains = domains.filter((domain) => !healthByDomain.has(domain))
  const rows: SiteHealthRowInterface[] = [
    ...sortedHealth.map((health) => ({ domain: health.domain, health })),
    ...pendingDomains.map((domain) => ({ domain, health: null })),
  ]
  if (rows.length === 0) return null

  const problemCount = siteHealth.filter(
    (health) => !isSiteHealthy(health),
  ).length

  const columns: DataTableColumn<SiteHealthRowInterface>[] = [
    {
      key: 'domain',
      header: 'Domain',
      sortable: true,
      cellClassName: 'font-medium',
    },
    {
      key: 'status',
      header: 'Tình trạng',
      width: 170,
      accessor: (row) =>
        row.health ? (
          <SiteStatusChip health={row.health} />
        ) : isRunning ? (
          <span className="inline-flex items-center gap-1.5 fs-12.5 text-muted-foreground">
            <Loader2 aria-hidden className="size-3.5 animate-spin" />
            Đang kiểm tra
          </span>
        ) : (
          <span className="fs-12.5 text-muted-foreground">Chưa kiểm tra</span>
        ),
    },
    {
      key: 'httpStatus',
      header: 'HTTP',
      width: 80,
      accessor: (row) =>
        row.health?.httpStatus ?? (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      key: 'message',
      header: 'Chi tiết',
      accessor: (row) =>
        row.health ? (
          <div className="flex min-w-0 flex-col gap-0.5">
            <span>{row.health.message}</span>
            {row.health.finalUrl ? (
              <a
                href={row.health.finalUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex max-w-[420px] items-center gap-1 rounded fs-12 text-primary hover:underline focus-visible:shadow-focus focus-visible:outline-none"
              >
                <span className="truncate">{row.health.finalUrl}</span>
                <ExternalLink aria-hidden className="size-3 flex-none" />
              </a>
            ) : null}
          </div>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
  ]

  return (
    <Card className="overflow-hidden p-0">
      <div className="px-4 py-5 sm:px-6">
        <CardTitle>Tình trạng site</CardTitle>
        <CardDescription>
          {siteHealth.length}/{domains.length || rows.length} domain đã kiểm tra
          ·{' '}
          {problemCount > 0
            ? `${problemCount} domain bị chặn hoặc có lỗi`
            : 'không phát hiện domain nào bị chặn/lỗi'}{' '}
          · đo từ mạng của máy đang chạy extension
        </CardDescription>
      </div>
      <DataTable
        className="border-t border-border"
        columns={columns}
        data={rows}
        rowKey="domain"
      />
    </Card>
  )
}

export { SiteHealthCard }
