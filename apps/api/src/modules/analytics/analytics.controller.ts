import type { Request, RequestHandler } from 'express'

import { resolveReadScope } from '../../lib/data-scope.ts'
import { getAuthUser } from '../../middlewares/auth.middleware.ts'
import { getValidated } from '../../middlewares/validate.middleware.ts'

import * as analyticsService from './analytics.service.ts'
import type { analyticsRules } from './analytics.validation.ts'

type Rules = typeof analyticsRules

/** Số liệu của chính mình; super admin xem của 1 user khác qua `?userId=`. */
function getScopeUserId(req: Request, requestedUserId: string | undefined) {
  return (
    resolveReadScope(getAuthUser(req), requestedUserId, 'self') ??
    getAuthUser(req).id
  )
}

/** Đọc request đã validate → gọi service → trả response. Không chứa nghiệp vụ. */
export const analyticsController = {
  overview: async (req, res) => {
    const { query } = getValidated<Rules['overview']>(req)
    res.json(
      await analyticsService.getOverview(getScopeUserId(req, query.userId)),
    )
  },

  domains: async (req, res) => {
    const { query } = getValidated<Rules['domains']>(req)
    res.json(
      await analyticsService.listDomainAnalytics(
        getScopeUserId(req, query.userId),
      ),
    )
  },

  domainTrend: async (req, res) => {
    const { params, query } = getValidated<Rules['domainTrend']>(req)
    res.json(
      await analyticsService.getDomainTrend(
        getScopeUserId(req, query.userId),
        params.domain,
      ),
    )
  },
} satisfies Record<string, RequestHandler>
