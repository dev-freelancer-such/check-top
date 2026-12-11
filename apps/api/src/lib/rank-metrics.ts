/**
 * Công thức giống `features/rank-checker/rank-analytics.service.ts` + constants ở FE
 * (CTR theo vị trí → click ước tính / share of voice).
 */
const CTR_BY_POSITION: readonly number[] = [
  0.28, 0.155, 0.11, 0.08, 0.072, 0.051, 0.04, 0.032, 0.028, 0.025, 0.012,
  0.011, 0.01, 0.009, 0.008, 0.007, 0.006, 0.006, 0.005, 0.005,
]
const CTR_BEYOND_TABLE = 0.002

export function getEstimatedCtr(position: number): number {
  return CTR_BY_POSITION[position - 1] ?? CTR_BEYOND_TABLE
}

export function getAverage(values: readonly number[]): number | null {
  if (values.length === 0) return null
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

export interface ResultLike {
  keyword: string
  domain: string
  position: number | null
}

export interface DomainStat {
  domain: string
  checkedKeywords: number
  rankedKeywords: number
  top3Keywords: number
  top10Keywords: number
  averagePosition: number | null
  bestPosition: number | null
  estimatedClicks: number
}

export function getDomainStats(results: readonly ResultLike[]): DomainStat[] {
  const byDomain = new Map<string, { checked: number; positions: number[] }>()
  for (const result of results) {
    const entry = byDomain.get(result.domain) ?? { checked: 0, positions: [] }
    entry.checked += 1
    if (result.position !== null) entry.positions.push(result.position)
    byDomain.set(result.domain, entry)
  }
  return [...byDomain.entries()].map(([domain, { checked, positions }]) => ({
    domain,
    checkedKeywords: checked,
    rankedKeywords: positions.length,
    top3Keywords: positions.filter((position) => position <= 3).length,
    top10Keywords: positions.filter((position) => position <= 10).length,
    averagePosition: getAverage(positions),
    bestPosition: positions.length > 0 ? Math.min(...positions) : null,
    estimatedClicks:
      positions.reduce((sum, position) => sum + getEstimatedCtr(position), 0) *
      100,
  }))
}
