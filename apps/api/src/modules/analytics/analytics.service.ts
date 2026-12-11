import { prisma } from '../../lib/prisma.ts'

/** Mọi số liệu chỉ tính trên dữ liệu của `userId`. */

/** Số dòng thống kê domain tối đa đọc để tính bảng domain (mới nhất trước). */
const DOMAIN_STATS_SCAN_LIMIT = 20_000
const TREND_POINT_LIMIT = 200

const STAT_SELECT = {
  runId: true,
  domain: true,
  checkedAt: true,
  checkedKeywords: true,
  rankedKeywords: true,
  top3Keywords: true,
  top10Keywords: true,
  averagePosition: true,
  bestPosition: true,
  estimatedClicks: true,
  siteStatus: true,
} as const

export async function getOverview(userId: string) {
  const [runCount, groupCount, lastRun, domainRows, totals] = await Promise.all(
    [
      prisma.rankRun.count({ where: { userId } }),
      prisma.rankGroup.count({ where: { userId } }),
      prisma.rankRun.findFirst({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true },
      }),
      prisma.rankRunDomainStat.findMany({
        where: { userId },
        distinct: ['domain'],
        select: { domain: true },
      }),
      prisma.rankRun.aggregate({
        where: { userId },
        _sum: { resultCount: true, rankedPairs: true, top10Pairs: true },
      }),
    ],
  )
  return {
    runCount,
    groupCount,
    lastRunAt: lastRun?.createdAt ?? null,
    trackedDomains: domainRows.length,
    totalCheckedPairs: totals._sum.resultCount ?? 0,
    totalRankedPairs: totals._sum.rankedPairs ?? 0,
    totalTop10Pairs: totals._sum.top10Pairs ?? 0,
  }
}

/**
 * Mỗi domain user từng check: số liệu lượt mới nhất + thay đổi so với lượt trước.
 * Sắp theo số keyword top 10 rồi click ước tính.
 */
export async function listDomainAnalytics(userId: string) {
  const rows = await prisma.rankRunDomainStat.findMany({
    where: { userId },
    select: STAT_SELECT,
    orderBy: { checkedAt: 'desc' },
    take: DOMAIN_STATS_SCAN_LIMIT,
  })
  const byDomain = new Map<string, typeof rows>()
  for (const row of rows) {
    const list = byDomain.get(row.domain) ?? []
    list.push(row)
    byDomain.set(row.domain, list)
  }
  return [...byDomain.values()]
    .map((history) => {
      const [latest, previous] = history
      if (!latest) return null
      return {
        domain: latest.domain,
        runCount: history.length,
        latest,
        change: previous
          ? {
              rankedKeywords: latest.rankedKeywords - previous.rankedKeywords,
              top10Keywords: latest.top10Keywords - previous.top10Keywords,
              averagePosition:
                latest.averagePosition !== null &&
                previous.averagePosition !== null
                  ? latest.averagePosition - previous.averagePosition
                  : null,
              estimatedClicks:
                latest.estimatedClicks - previous.estimatedClicks,
            }
          : null,
      }
    })
    .filter((item) => item !== null)
    .sort(
      (first, second) =>
        second.latest.top10Keywords - first.latest.top10Keywords ||
        second.latest.estimatedClicks - first.latest.estimatedClicks,
    )
}

/** Xu hướng 1 domain qua các lượt check (cũ → mới). */
export async function getDomainTrend(userId: string, domain: string) {
  const points = await prisma.rankRunDomainStat.findMany({
    where: { userId, domain },
    select: STAT_SELECT,
    orderBy: { checkedAt: 'desc' },
    take: TREND_POINT_LIMIT,
  })
  return { domain, points: points.reverse() }
}
