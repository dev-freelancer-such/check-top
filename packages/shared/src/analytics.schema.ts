import { z } from 'zod'

import { siteStatusSchema } from './rank-run.schema.ts'

/** GET /analytics/overview */
export const analyticsOverviewSchema = z.object({
  runCount: z.number().int().nonnegative(),
  groupCount: z.number().int().nonnegative(),
  lastRunAt: z.iso.datetime().nullable(),
  trackedDomains: z.number().int().nonnegative(),
  totalCheckedPairs: z.number().int().nonnegative(),
  totalRankedPairs: z.number().int().nonnegative(),
  totalTop10Pairs: z.number().int().nonnegative(),
})

/** Số liệu 1 domain trong 1 lượt. */
export const domainStatSchema = z.object({
  runId: z.string(),
  domain: z.string(),
  checkedAt: z.iso.datetime(),
  checkedKeywords: z.number().int().nonnegative(),
  rankedKeywords: z.number().int().nonnegative(),
  top3Keywords: z.number().int().nonnegative(),
  top10Keywords: z.number().int().nonnegative(),
  averagePosition: z.number().nullable(),
  bestPosition: z.number().int().nullable(),
  estimatedClicks: z.number(),
  siteStatus: siteStatusSchema.nullable(),
})

/** GET /analytics/domains — 1 phần tử */
export const domainAnalyticsSchema = z.object({
  domain: z.string(),
  runCount: z.number().int().positive(),
  latest: domainStatSchema,
  change: z
    .object({
      rankedKeywords: z.number(),
      top10Keywords: z.number(),
      averagePosition: z.number().nullable(),
      estimatedClicks: z.number(),
    })
    .nullable(),
})

/** GET /analytics/domains/:domain */
export const domainTrendSchema = z.object({
  domain: z.string(),
  points: z.array(domainStatSchema),
})

export const domainParamSchema = z.object({
  domain: z.string().trim().min(1).max(253).toLowerCase(),
})

export type AnalyticsOverview = z.infer<typeof analyticsOverviewSchema>
export type DomainStat = z.infer<typeof domainStatSchema>
export type DomainAnalytics = z.infer<typeof domainAnalyticsSchema>
export type DomainTrend = z.infer<typeof domainTrendSchema>
