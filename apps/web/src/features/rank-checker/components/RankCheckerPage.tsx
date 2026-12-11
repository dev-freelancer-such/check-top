import { AlertTriangle, Puzzle, RefreshCw, ShieldAlert } from 'lucide-react'
import type { ReactElement } from 'react'

import { ExtensionStatusEnum } from '../rank-checker.constants'
import { useRankChecker } from '../rank-checker.context'

import { RankInputForm } from './RankInputForm'
import { RankOverview } from './RankOverview'
import { RankResultsTable } from './RankResultsTable'
import { SiteHealthCard } from './SiteHealthCard'

import { PageBody, PageHeader } from '@/components/layout/PageHeader'
import { Button, Card, ProgressBar } from '@/components/ui'

function ExtensionMissingNotice({
  onRetry,
}: {
  onRetry: () => void
}): ReactElement {
  return (
    <Card className="flex flex-wrap items-start gap-4 border-warning/40 bg-warning-soft p-5">
      <Puzzle aria-hidden className="mt-0.5 size-5 flex-none text-warning" />
      <div className="min-w-0 flex-1 basis-[220px] fs-13.5">
        <p className="font-semibold">Chưa kết nối extension Check Top</p>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-text-secondary">
          <li>
            Mở <code className="font-mono">chrome://extensions</code> và bật{' '}
            <b>Developer mode</b>.
          </li>
          <li>
            Bấm <b>Load unpacked</b>, chọn thư mục{' '}
            <code className="font-mono">check-top/extension</code>.
          </li>
          <li>Tải lại trang này.</li>
        </ol>
      </div>
      <Button
        variant="secondary"
        size="sm"
        leftIcon={<RefreshCw aria-hidden />}
        onClick={onRetry}
      >
        Kiểm tra lại
      </Button>
    </Card>
  )
}

function RankCheckerPage(): ReactElement {
  const {
    extensionStatus,
    rows,
    siteHealth,
    progress,
    lastRun,
    isRunning,
    isAwaitingVerification,
    jobError,
    detectExtension,
    startCheck,
    stopCheck,
  } = useRankChecker()

  const runDomains = [...new Set(rows.map((row) => row.domain))]

  const progressPercent =
    progress && progress.totalKeywords > 0
      ? (progress.completedKeywords / progress.totalKeywords) * 100
      : 0

  return (
    <>
      <PageHeader
        title="Kiểm tra thứ hạng Google"
        subtitle="Đánh số kết quả organic như SEOquake (bỏ quảng cáo, People also ask, carousel), chạy ngay trong Chrome của bạn."
      />
      <PageBody>
        <RankOverview rows={rows} />
        {extensionStatus === ExtensionStatusEnum.MISSING ? (
          <ExtensionMissingNotice onRetry={detectExtension} />
        ) : null}

        {jobError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-input bg-danger-soft px-3 py-2.5 fs-13 text-danger"
          >
            <AlertTriangle aria-hidden className="mt-px size-4 flex-none" />
            <span>{jobError}</span>
          </div>
        ) : null}

        {progress ? (
          <Card className="p-5">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 fs-13">
              <span className="font-semibold">
                {progress.completedKeywords}/{progress.totalKeywords} keyword
              </span>
              {isRunning && progress.currentKeyword ? (
                <span className="min-w-0 truncate text-muted-foreground">
                  Đang tìm “{progress.currentKeyword}” · trang{' '}
                  {progress.currentPage}
                </span>
              ) : null}
            </div>
            <ProgressBar
              className="mt-3"
              percent={progressPercent}
              tone={isRunning ? 'primary' : 'success'}
              ariaLabel="Tiến độ kiểm tra"
            />
            {isAwaitingVerification ? (
              <p
                role="alert"
                className="mt-3 flex items-center gap-2 fs-13 text-warning"
              >
                <ShieldAlert aria-hidden className="size-4 flex-none" />
                Google đang yêu cầu xác minh — hãy giải captcha trong cửa sổ
                Chrome vừa bật lên, việc kiểm tra sẽ tự chạy tiếp.
              </p>
            ) : null}
          </Card>
        ) : null}

        <RankInputForm
          isRunning={isRunning}
          isExtensionReady={extensionStatus === ExtensionStatusEnum.READY}
          onStart={startCheck}
          onStop={stopCheck}
        />

        {lastRun ? (
          <SiteHealthCard
            siteHealth={siteHealth}
            domains={runDomains}
            isRunning={isRunning}
          />
        ) : null}

        {lastRun ? (
          <RankResultsTable
            rows={rows}
            lastRun={lastRun}
            isRunning={isRunning}
            siteHealth={siteHealth}
          />
        ) : null}
      </PageBody>
    </>
  )
}

export default RankCheckerPage
