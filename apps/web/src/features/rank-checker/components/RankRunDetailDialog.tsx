import { AlertTriangle, History } from 'lucide-react'
import type { ReactElement } from 'react'

import { getSearchLocaleLabel } from '../rank-checker.service'
import { useRankRun } from '../use-rank-history'

import { RankOverview } from './RankOverview'
import { RankResultsTable } from './RankResultsTable'
import { SiteHealthCard } from './SiteHealthCard'

import { Button, Dialog, Skeleton } from '@/components/ui'
import { useAuth } from '@/features/auth'
import { formatDateTime } from '@/lib/format'

interface RankRunDetailDialogPropsInterface {
  /** `null` = đóng */
  runId: string | null
  onClose: () => void
}

const DIALOG_WIDTH = 1080

function DetailSkeleton(): ReactElement {
  return (
    <div className="flex flex-col gap-4" aria-busy="true">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {['a', 'b', 'c', 'd'].map((key) => (
          <Skeleton key={key} className="h-28 rounded-card" />
        ))}
      </div>
      <Skeleton className="h-64 rounded-card" />
      <Skeleton className="h-48 rounded-card" />
    </div>
  )
}

/** Modal xem lại 1 lượt kiểm tra: chart tổng quan + bảng kết quả + xuất CSV. */
function RankRunDetailDialog({
  runId,
  onClose,
}: RankRunDetailDialogPropsInterface): ReactElement {
  const { data: run, isLoading, errorMessage } = useRankRun(runId)
  const { user } = useAuth()
  const ownerLabel =
    run?.owner && run.owner.id !== user?.id ? ` · @${run.owner.username}` : ''

  const description = run
    ? `${formatDateTime(run.createdAt)}${ownerLabel} · ${getSearchLocaleLabel(run.gl)} · Top ${run.depth} · ${run.keywordCount} keyword × ${run.domainCount} domain${run.isCancelled ? ' · đã dừng giữa chừng' : ''}`
    : undefined

  return (
    <Dialog
      isOpen={runId !== null}
      onClose={onClose}
      width={DIALOG_WIDTH}
      icon={<History aria-hidden />}
      title="Chi tiết lượt kiểm tra"
      description={description}
      className="top-10 max-h-[calc(100vh-80px)]"
      footer={
        <Button variant="secondary" className="ml-auto" onClick={onClose}>
          Đóng
        </Button>
      }
    >
      <div className="flex flex-col gap-5 bg-background p-4 sm:p-6">
        {isLoading ? <DetailSkeleton /> : null}
        {errorMessage ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-input bg-danger-soft px-3 py-2.5 fs-13 text-danger"
          >
            <AlertTriangle aria-hidden className="mt-px size-4 flex-none" />
            <span>{errorMessage}</span>
          </div>
        ) : null}
        {run ? (
          <>
            <RankOverview rows={run.rows} />
            {run.siteHealth.length > 0 ? (
              <SiteHealthCard
                siteHealth={run.siteHealth}
                domains={[]}
                isRunning={false}
              />
            ) : null}
            <RankResultsTable
              rows={run.rows}
              lastRun={{ depth: run.depth, checkedAt: run.createdAt }}
              isRunning={false}
              siteHealth={run.siteHealth}
            />
          </>
        ) : null}
      </div>
    </Dialog>
  )
}

export { RankRunDetailDialog }
