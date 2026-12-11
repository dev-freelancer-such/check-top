import {
  analyticsOverviewSchema,
  domainAnalyticsSchema,
  domainTrendSchema,
  MAX_PAGE_SIZE,
  type AnalyticsOverview,
  type DomainAnalytics,
  type DomainStat,
  type DomainTrend,
} from '@check-top/shared'
import { z } from 'zod'

import { getDomainRankStats } from './rank-analytics.service'
import * as mock from './rank-checker.mock'
import { parseRunDetail, parseRunPage } from './rank-checker.parsers'
import type { RankRunDetailModel } from './rank-checker.types'

import { IS_MOCK_API } from '@/core/env.config'
import { http, runNotified, type HttpNotifyConfig } from '@/core/http'

/**
 * Xu hướng domain qua nhiều lượt kiểm tra (số liệu tính sẵn ở API):
 *   GET /analytics/overview         ?userId → AnalyticsOverview
 *   GET /analytics/domains          ?userId → DomainAnalytics[]
 *   GET /analytics/domains/:domain  ?userId → DomainTrend
 * `userId` chỉ có tác dụng với super admin. Mock: tính từ lịch sử trong localStorage.
 */
const ANALYTICS_PATH = '/analytics'

/** Trang tự hiện lỗi tải → không toast thêm. */
const LOAD_NOTIFY: HttpNotifyConfig = { error: false }

function toParams(userId: string | undefined) {
  return userId ? { userId } : undefined
}

// ─── Mock ───────────────────────────────────────────────────────────────────

async function loadMockRuns(): Promise<RankRunDetailModel[]> {
  const page = parseRunPage(
    await mock.mockListRankRuns({
      page: 1,
      pageSize: MAX_PAGE_SIZE,
      sort: 'createdAt',
      order: 'desc',
    }),
  )
  return Promise.all(
    page.items.map(async (run) =>
      parseRunDetail(await mock.mockGetRankRun(run.id)),
    ),
  )
}

/** Cùng công thức với `insertDomainStats` ở API. */
function toDomainStats(run: RankRunDetailModel): DomainStat[] {
  const bestByDomain = new Map<string, number>()
  for (const row of run.rows) {
    if (row.position === null) continue
    const best = bestByDomain.get(row.domain)
    if (best === undefined || row.position < best) {
      bestByDomain.set(row.domain, row.position)
    }
  }
  const checkedByDomain = new Map<string, number>()
  for (const row of run.rows) {
    checkedByDomain.set(row.domain, (checkedByDomain.get(row.domain) ?? 0) + 1)
  }
  const siteStatusByDomain = new Map(
    run.siteHealth.map((health) => [health.domain, health.status]),
  )
  return getDomainRankStats(run.rows).map((stat) => ({
    runId: run.id,
    domain: stat.domain,
    checkedAt: run.createdAt.toISOString(),
    checkedKeywords: checkedByDomain.get(stat.domain) ?? 0,
    rankedKeywords: stat.rankedKeywords,
    top3Keywords: stat.counts.top3,
    top10Keywords: stat.top10Keywords,
    averagePosition: stat.averagePosition,
    bestPosition: bestByDomain.get(stat.domain) ?? null,
    estimatedClicks: stat.estimatedClicks,
    siteStatus: siteStatusByDomain.get(stat.domain) ?? null,
  }))
}

async function mockOverview(): Promise<AnalyticsOverview> {
  const runs = await loadMockRuns()
  const domains = new Set(
    runs.flatMap((run) => run.rows.map((row) => row.domain)),
  )
  const groups = mock.mockListAllRankGroups()
  return {
    runCount: runs.length,
    groupCount: Array.isArray(groups) ? groups.length : 0,
    lastRunAt: runs[0]?.createdAt.toISOString() ?? null,
    trackedDomains: domains.size,
    totalCheckedPairs: runs.reduce((sum, run) => sum + run.rows.length, 0),
    totalRankedPairs: runs.reduce((sum, run) => sum + run.rankedPairs, 0),
    totalTop10Pairs: runs.reduce((sum, run) => sum + run.top10Pairs, 0),
  }
}

/** Mới nhất trước — cùng thứ tự với API. */
async function mockStatsByDomain(): Promise<Map<string, DomainStat[]>> {
  const byDomain = new Map<string, DomainStat[]>()
  for (const run of await loadMockRuns()) {
    for (const stat of toDomainStats(run)) {
      byDomain.set(stat.domain, [...(byDomain.get(stat.domain) ?? []), stat])
    }
  }
  return byDomain
}

async function mockDomains(): Promise<DomainAnalytics[]> {
  const byDomain = await mockStatsByDomain()
  return [...byDomain.values()]
    .flatMap((history) => {
      const [latest, previous] = history
      if (!latest) return []
      return [
        {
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
        },
      ]
    })
    .sort(
      (first, second) =>
        second.latest.top10Keywords - first.latest.top10Keywords ||
        second.latest.estimatedClicks - first.latest.estimatedClicks,
    )
}

async function mockTrend(domain: string): Promise<DomainTrend> {
  const points = (await mockStatsByDomain()).get(domain) ?? []
  return { domain, points: [...points].reverse() }
}

// ─── API ────────────────────────────────────────────────────────────────────

export async function fetchAnalyticsOverview(
  userId?: string,
): Promise<AnalyticsOverview> {
  return analyticsOverviewSchema.parse(
    IS_MOCK_API
      ? await runNotified(mockOverview, LOAD_NOTIFY)
      : await http.get(`${ANALYTICS_PATH}/overview`, {
          notify: LOAD_NOTIFY,
          params: toParams(userId),
        }),
  )
}

export async function fetchDomainAnalytics(
  userId?: string,
): Promise<DomainAnalytics[]> {
  return z.array(domainAnalyticsSchema).parse(
    IS_MOCK_API
      ? await runNotified(mockDomains, LOAD_NOTIFY)
      : await http.get(`${ANALYTICS_PATH}/domains`, {
          notify: LOAD_NOTIFY,
          params: toParams(userId),
        }),
  )
}

export async function fetchDomainTrend(
  domain: string,
  userId?: string,
): Promise<DomainTrend> {
  return domainTrendSchema.parse(
    IS_MOCK_API
      ? await runNotified(() => mockTrend(domain), LOAD_NOTIFY)
      : await http.get(
          `${ANALYTICS_PATH}/domains/${encodeURIComponent(domain)}`,
          { notify: LOAD_NOTIFY, params: toParams(userId) },
        ),
  )
}
