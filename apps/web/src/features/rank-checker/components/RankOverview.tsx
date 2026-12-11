import { Crown, Globe, Hash, Trophy } from 'lucide-react'
import { useState, type ReactElement } from 'react'

import {
  getCheckedRows,
  getDomainRankStats,
  getKeywordRankStats,
  getPositionDistribution,
  getRankMatrix,
  getRankSummary,
} from '../rank-analytics.service'
import {
  DOMAIN_CHART_LIMIT,
  DOMAIN_LIST_LIMIT,
  KEYWORD_CHART_LIMIT,
  KEYWORD_SERIES,
  MATRIX_DOMAIN_LIMIT,
  MATRIX_KEYWORD_LIMIT,
  POSITION_BUCKETS,
  SHARE_OF_VOICE_LIMIT,
  SHARE_TONES,
} from '../rank-checker.constants'
import type {
  DomainRankStatInterface,
  RankRowInterface,
} from '../rank-checker.types'

import { RankMatrix } from './RankMatrix'

import {
  BarChart,
  BarList,
  Card,
  CardDescription,
  CardTitle,
  DonutChart,
  type DonutSegmentInterface,
  Segmented,
  StatCard,
} from '@/components/ui'
import { formatAveragePosition } from '@/lib/format'

interface RankOverviewPropsInterface {
  rows: readonly RankRowInterface[]
}

const KeywordSortEnum = {
  MOST: 'most',
  LEAST: 'least',
} as const

type KeywordSortEnumType =
  (typeof KeywordSortEnum)[keyof typeof KeywordSortEnum]

const KEYWORD_SORT_OPTIONS = [
  { value: KeywordSortEnum.MOST, label: 'Nhiều domain nhất' },
  { value: KeywordSortEnum.LEAST, label: 'Ít domain nhất' },
] as const

function getShareOfVoiceSegments(
  domainStats: readonly DomainRankStatInterface[],
): DonutSegmentInterface[] {
  const byClicks = [...domainStats]
    .filter((stat) => stat.estimatedClicks > 0)
    .sort((first, second) => second.estimatedClicks - first.estimatedClicks)
  const segments: DonutSegmentInterface[] = byClicks
    .slice(0, SHARE_OF_VOICE_LIMIT)
    .map((stat, index) => ({
      key: stat.domain,
      label: stat.domain,
      value: Math.round(stat.estimatedClicks),
      tone: SHARE_TONES[index % SHARE_TONES.length] ?? 'primary',
    }))
  const otherClicks = byClicks
    .slice(SHARE_OF_VOICE_LIMIT)
    .reduce((sum, stat) => sum + stat.estimatedClicks, 0)
  if (otherClicks > 0) {
    segments.push({
      key: 'other',
      label: 'Khác',
      value: Math.round(otherClicks),
      tone: 'neutral',
    })
  }
  return segments
}

/** Bộ chart đánh giá nhanh 1 lượt kiểm tra: KPI · domain theo keyword · keyword theo domain · phân bổ vị trí. */
function RankOverview({
  rows,
}: RankOverviewPropsInterface): ReactElement | null {
  const [keywordSort, setKeywordSort] = useState<KeywordSortEnumType>(
    KeywordSortEnum.MOST,
  )

  const checkedRows = getCheckedRows(rows)
  if (checkedRows.length === 0) return null

  const summary = getRankSummary(checkedRows)
  const distribution = getPositionDistribution(checkedRows)
  const keywordStats = getKeywordRankStats(checkedRows)
  const allDomainStats = getDomainRankStats(checkedRows)
  const domainStats = allDomainStats.slice(0, DOMAIN_LIST_LIMIT)
  const shareSegments = getShareOfVoiceSegments(allDomainStats)
  const totalEstimatedClicks = shareSegments.reduce(
    (sum, segment) => sum + segment.value,
    0,
  )
  const matrix = getRankMatrix(
    checkedRows,
    MATRIX_KEYWORD_LIMIT,
    MATRIX_DOMAIN_LIMIT,
  )
  const visibleKeywordStats = (
    keywordSort === KeywordSortEnum.MOST
      ? keywordStats
      : [...keywordStats].reverse()
  ).slice(0, KEYWORD_CHART_LIMIT)

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-[18px] xl:grid-cols-4">
        <StatCard
          label="Keyword đã kiểm tra"
          value={summary.checkedKeywords}
          icon={<Hash />}
          tone="info"
        />
        <StatCard
          label="Cặp keyword–domain lọt top"
          value={summary.rankedPairs}
          icon={<Globe />}
          tone="primary"
        />
        <StatCard
          label="Cặp đang top 10"
          value={summary.top10Pairs}
          icon={<Trophy />}
          tone="success"
        />
        <StatCard
          label="Vị trí trung bình"
          value={formatAveragePosition(summary.averagePosition)}
          icon={<Crown />}
          tone="warning"
        />
      </div>

      <Card className="p-4 sm:p-[22px]">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-col gap-[3px]">
            <CardTitle>Số domain đang top theo keyword</CardTitle>
            <CardDescription className="mt-0">
              {summary.keywordsWithTop10}/{summary.checkedKeywords} keyword có
              ít nhất 1 domain trong top 10 · hiển thị tối đa{' '}
              {KEYWORD_CHART_LIMIT} keyword
            </CardDescription>
          </div>
          <Segmented
            ariaLabel="Sắp xếp keyword"
            options={KEYWORD_SORT_OPTIONS}
            value={keywordSort}
            onChange={setKeywordSort}
          />
        </div>
        <BarChart
          className="mt-[22px]"
          series={KEYWORD_SERIES}
          data={visibleKeywordStats.map((stat) => ({
            id: stat.keyword,
            label: stat.keyword,
            values: stat.counts,
          }))}
          ariaLabel="Số domain lọt top theo keyword"
        />
      </Card>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Card className="p-4 sm:p-[22px]">
          <CardTitle>Số keyword đang top theo domain</CardTitle>
          <CardDescription>
            {summary.domains} domain · hiển thị tối đa {DOMAIN_LIST_LIMIT}{' '}
            domain mạnh nhất
          </CardDescription>
          <BarList
            className="mt-5"
            maxValue={summary.checkedKeywords}
            items={domainStats.map((stat) => ({
              id: stat.domain,
              label: stat.domain,
              value: stat.rankedKeywords,
              caption: `${stat.top10Keywords} top 10 · TB ${formatAveragePosition(stat.averagePosition)}`,
              tone: stat.top10Keywords > 0 ? 'success' : 'primary',
            }))}
          />
        </Card>
        <Card className="p-4 sm:p-[22px]">
          <CardTitle>Phân bổ vị trí</CardTitle>
          <CardDescription>Mọi cặp keyword–domain đã kiểm tra</CardDescription>
          <DonutChart
            className="mt-5"
            ariaLabel="Phân bổ vị trí"
            segments={POSITION_BUCKETS.map((bucket) => ({
              key: bucket.key,
              label: bucket.label,
              tone: bucket.tone,
              value: distribution[bucket.key],
            }))}
            centerContent={
              <div>
                <div className="font-serif fs-24 font-medium leading-none">
                  {checkedRows.length}
                </div>
                <div className="mt-1 fs-11 text-muted-foreground">cặp</div>
              </div>
            }
          />
        </Card>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Card className="p-4 sm:p-[22px]">
          <CardTitle>So sánh domain theo nhóm vị trí</CardTitle>
          <CardDescription>
            Số keyword lọt top của mỗi domain, chia theo nhóm vị trí · hiển thị
            tối đa {DOMAIN_CHART_LIMIT} domain
          </CardDescription>
          <BarChart
            className="mt-[22px]"
            series={KEYWORD_SERIES}
            data={allDomainStats.slice(0, DOMAIN_CHART_LIMIT).map((stat) => ({
              id: stat.domain,
              label: stat.domain,
              values: stat.counts,
            }))}
            ariaLabel="Số keyword theo nhóm vị trí của từng domain"
          />
        </Card>
        <Card className="p-4 sm:p-[22px]">
          <CardTitle>Share of voice</CardTitle>
          <CardDescription>
            Click ước tính trên 100 lượt tìm mỗi keyword, theo CTR trung bình
            của từng vị trí
          </CardDescription>
          {totalEstimatedClicks > 0 ? (
            <DonutChart
              className="mt-5"
              ariaLabel="Share of voice theo domain"
              segments={shareSegments}
              centerContent={
                <div>
                  <div className="font-serif fs-24 font-medium leading-none">
                    {totalEstimatedClicks}
                  </div>
                  <div className="mt-1 fs-11 text-muted-foreground">click</div>
                </div>
              }
            />
          ) : (
            <p className="mt-5 grid h-[150px] place-items-center fs-13 text-muted-foreground">
              Chưa domain nào lọt top để ước tính click.
            </p>
          )}
        </Card>
      </div>

      <Card className="p-4 sm:p-[22px]">
        <CardTitle>Ma trận vị trí keyword × domain</CardTitle>
        <CardDescription>
          Vị trí của từng domain cho từng keyword · “—” là ngoài top · hiển thị
          tối đa {MATRIX_KEYWORD_LIMIT} keyword × {MATRIX_DOMAIN_LIMIT} domain
          mạnh nhất
        </CardDescription>
        <RankMatrix className="mt-5" matrix={matrix} />
      </Card>
    </div>
  )
}

export { RankOverview }
