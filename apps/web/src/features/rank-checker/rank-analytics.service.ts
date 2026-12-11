import {
  CTR_BEYOND_TABLE,
  CTR_BY_POSITION,
  KeywordSeriesEnum,
  POSITION_BUCKETS,
  PositionBucketEnum,
  RankRowStatusEnum,
  type KeywordSeriesEnumType,
  type PositionBucketEnumType,
} from './rank-checker.constants'
import type {
  DomainRankStatInterface,
  KeywordRankStatInterface,
  RankMatrixInterface,
  RankRowInterface,
  RankSummaryInterface,
} from './rank-checker.types'

export function getPositionBucket(
  position: number | null,
): PositionBucketEnumType {
  if (position === null) return PositionBucketEnum.NOT_RANKED
  const bucket = POSITION_BUCKETS.find(
    (item) => item.maxPosition !== null && position <= item.maxPosition,
  )
  return bucket?.key ?? PositionBucketEnum.NOT_RANKED
}

function getKeywordSeries(position: number): KeywordSeriesEnumType {
  if (position <= 3) return KeywordSeriesEnum.TOP_3
  if (position <= 10) return KeywordSeriesEnum.TOP_10
  return KeywordSeriesEnum.BEYOND_10
}

function countByKeywordSeries(
  positions: readonly number[],
): Record<KeywordSeriesEnumType, number> {
  const counts = { top3: 0, top10: 0, beyond10: 0 }
  for (const position of positions) counts[getKeywordSeries(position)] += 1
  return counts
}

function getAverage(values: readonly number[]): number | null {
  if (values.length === 0) return null
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

export function getCheckedRows(
  rows: readonly RankRowInterface[],
): RankRowInterface[] {
  return rows.filter((row) => row.status === RankRowStatusEnum.DONE)
}

export function getRankSummary(
  checkedRows: readonly RankRowInterface[],
): RankSummaryInterface {
  const positions = checkedRows
    .map((row) => row.position)
    .filter((position) => position !== null)
  const keywordsWithTop10 = new Set(
    checkedRows
      .filter((row) => row.position !== null && row.position <= 10)
      .map((row) => row.keyword),
  )
  return {
    checkedKeywords: new Set(checkedRows.map((row) => row.keyword)).size,
    domains: new Set(checkedRows.map((row) => row.domain)).size,
    rankedPairs: positions.length,
    top10Pairs: positions.filter((position) => position <= 10).length,
    keywordsWithTop10: keywordsWithTop10.size,
    averagePosition: getAverage(positions),
  }
}

export function getPositionDistribution(
  checkedRows: readonly RankRowInterface[],
): Record<PositionBucketEnumType, number> {
  const distribution: Record<PositionBucketEnumType, number> = {
    top3: 0,
    top10: 0,
    top20: 0,
    top50: 0,
    top100: 0,
    notRanked: 0,
  }
  for (const row of checkedRows) {
    distribution[getPositionBucket(row.position)] += 1
  }
  return distribution
}

/** Số domain lọt top theo từng keyword, nhiều nhất trước. */
export function getKeywordRankStats(
  checkedRows: readonly RankRowInterface[],
): KeywordRankStatInterface[] {
  const positionsByKeyword = new Map<string, number[]>()
  for (const row of checkedRows) {
    const positions = positionsByKeyword.get(row.keyword) ?? []
    if (row.position !== null) positions.push(row.position)
    positionsByKeyword.set(row.keyword, positions)
  }
  return [...positionsByKeyword.entries()]
    .map(([keyword, positions]) => ({
      keyword,
      counts: countByKeywordSeries(positions),
      rankedDomains: positions.length,
    }))
    .sort((first, second) => second.rankedDomains - first.rankedDomains)
}

function getEstimatedCtr(position: number): number {
  return CTR_BY_POSITION[position - 1] ?? CTR_BEYOND_TABLE
}

/** Số keyword mỗi domain đang lọt top, nhiều nhất trước. */
export function getDomainRankStats(
  checkedRows: readonly RankRowInterface[],
): DomainRankStatInterface[] {
  const positionsByDomain = new Map<string, number[]>()
  for (const row of checkedRows) {
    const positions = positionsByDomain.get(row.domain) ?? []
    if (row.position !== null) positions.push(row.position)
    positionsByDomain.set(row.domain, positions)
  }
  return [...positionsByDomain.entries()]
    .map(([domain, positions]) => ({
      domain,
      rankedKeywords: positions.length,
      top10Keywords: positions.filter((position) => position <= 10).length,
      averagePosition: getAverage(positions),
      counts: countByKeywordSeries(positions),
      estimatedClicks:
        positions.reduce(
          (sum, position) => sum + getEstimatedCtr(position),
          0,
        ) * 100,
    }))
    .sort(
      (first, second) =>
        second.rankedKeywords - first.rankedKeywords ||
        second.top10Keywords - first.top10Keywords ||
        second.estimatedClicks - first.estimatedClicks,
    )
}

export function getMatrixKey(keyword: string, domain: string): string {
  return `${keyword}\u0000${domain}`
}

/** Ma trận vị trí: keyword theo thứ tự nhập, domain mạnh nhất trước. */
export function getRankMatrix(
  checkedRows: readonly RankRowInterface[],
  keywordLimit: number,
  domainLimit: number,
): RankMatrixInterface {
  const keywords = [
    ...new Map(
      [...checkedRows]
        .sort((first, second) => first.keywordIndex - second.keywordIndex)
        .map((row) => [row.keyword, row.keyword]),
    ).values(),
  ].slice(0, keywordLimit)
  const domains = getDomainRankStats(checkedRows)
    .slice(0, domainLimit)
    .map((stat) => stat.domain)
  const positions = new Map<string, number | null>()
  for (const row of checkedRows) {
    positions.set(getMatrixKey(row.keyword, row.domain), row.position)
  }
  return { keywords, domains, positions }
}
