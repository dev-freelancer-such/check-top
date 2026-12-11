import { z } from 'zod'

import {
  MAX_DEPTH,
  MAX_DOMAINS,
  MAX_KEYWORDS,
  SITE_STATUSES,
} from './constants.ts'
import { listQuerySchema, paginatedSchema } from './pagination.schema.ts'
import { ownerSchema } from './user-admin.schema.ts'

/** Số nguyên ≥ 1 hoặc null (= ngoài top) */
const positionSchema = z.number().int().positive().nullable()

export const siteStatusSchema = z.enum(SITE_STATUSES)

/** Tình trạng truy cập 1 domain, đo từ máy chạy extension. */
export const siteHealthSchema = z.object({
  domain: z.string().trim().min(1),
  status: siteStatusSchema,
  /** `null` = không nhận được phản hồi HTTP */
  httpStatus: z.number().int().nullable(),
  /** URL cuối cùng sau redirect */
  finalUrl: z.string().nullable(),
  message: z.string().max(1000),
  /** ISO string */
  checkedAt: z.iso.datetime(),
})

/** 1 cặp keyword–domain. */
export const rankResultSchema = z.object({
  keyword: z.string().trim().min(1),
  domain: z.string().trim().min(1),
  position: positionSchema,
  url: z.string().nullable(),
})

/** Lưu 1 lượt check (POST /rank-runs). */
export const createRankRunSchema = z.object({
  depth: z.number().int().positive().max(MAX_DEPTH),
  hl: z.literal('vi'),
  gl: z.literal('vn'),
  isCancelled: z.boolean().default(false),
  /** ISO string */
  startedAt: z.iso.datetime(),
  keywords: z.array(z.string()).max(MAX_KEYWORDS),
  domains: z.array(z.string()).max(MAX_DOMAINS),
  results: z.array(rankResultSchema).max(MAX_KEYWORDS * MAX_DOMAINS),
  siteHealth: z.array(siteHealthSchema).max(MAX_DOMAINS).default([]),
})

/** Tóm tắt 1 lượt (GET /rank-runs). */
export const rankRunSummarySchema = z.object({
  id: z.string().min(1),
  /** ISO string */
  createdAt: z.iso.datetime(),
  depth: z.number().int().nonnegative(),
  hl: z.string(),
  gl: z.string(),
  isCancelled: z.boolean(),
  keywordCount: z.number().int().nonnegative(),
  domainCount: z.number().int().nonnegative(),
  keywordsWithTop10: z.number().int().nonnegative().default(0),
  rankedPairs: z.number().int().nonnegative(),
  top10Pairs: z.number().int().nonnegative(),
  averagePosition: z.number().nullable(),
  /** Người chạy lượt này — API luôn trả; super admin dùng để biết lượt của ai */
  owner: ownerSchema.optional(),
})

/** GET /rank-runs?page&pageSize&sort&order */
export const RANK_RUN_SORT_FIELDS = [
  'createdAt',
  'keywordCount',
  'domainCount',
  'rankedPairs',
  'top10Pairs',
  'averagePosition',
] as const
export const rankRunListQuerySchema = listQuerySchema(
  RANK_RUN_SORT_FIELDS,
  'createdAt',
).extend({
  /** Chỉ super admin: lọc lượt của 1 user (không có = mọi user). Staff bị bỏ qua. */
  userId: z.uuid().optional().catch(undefined),
})
export const rankRunPageSchema = paginatedSchema(rankRunSummarySchema)

/** Chi tiết 1 lượt (GET /rank-runs/:id). */
export const rankRunDetailSchema = rankRunSummarySchema.extend({
  results: z.array(rankResultSchema),
  siteHealth: z.array(siteHealthSchema).default([]),
})

export type SiteStatus = z.infer<typeof siteStatusSchema>
export type SiteHealth = z.infer<typeof siteHealthSchema>
export type RankResult = z.infer<typeof rankResultSchema>
/** Body gửi lên (trước default) */
export type CreateRankRunBody = z.input<typeof createRankRunSchema>
export type CreateRankRunInput = z.output<typeof createRankRunSchema>
export type RankRunSummary = z.infer<typeof rankRunSummarySchema>
export type RankRunDetail = z.infer<typeof rankRunDetailSchema>
export type RankRunSortField = (typeof RANK_RUN_SORT_FIELDS)[number]
export type RankRunListQuery = z.output<typeof rankRunListQuerySchema>
export type RankRunPage = z.infer<typeof rankRunPageSchema>
