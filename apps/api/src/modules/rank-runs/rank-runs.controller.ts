import type { RequestHandler } from 'express'

import { resolveReadScope } from '../../lib/data-scope.ts'
import { getAuthUser } from '../../middlewares/auth.middleware.ts'
import { getValidated } from '../../middlewares/validate.middleware.ts'

import * as rankRunsService from './rank-runs.service.ts'
import type { rankRunRules } from './rank-runs.validation.ts'

type Rules = typeof rankRunRules

/** Đọc request đã validate → gọi service → trả response. Không chứa nghiệp vụ. */
export const rankRunsController = {
  list: async (req, res) => {
    const { query } = getValidated<Rules['list']>(req)
    const scope = resolveReadScope(getAuthUser(req), query.userId, 'all')
    res.json(await rankRunsService.listRankRuns(scope, query))
  },

  get: async (req, res) => {
    const { params } = getValidated<Rules['get']>(req)
    const scope = resolveReadScope(getAuthUser(req), undefined, 'all')
    res.json(await rankRunsService.getRankRun(scope, params.id))
  },

  create: async (req, res) => {
    const { body } = getValidated<Rules['create']>(req)
    const run = await rankRunsService.createRankRun(getAuthUser(req).id, body)
    res.status(201).json(run)
  },

  delete: async (req, res) => {
    const { params } = getValidated<Rules['delete']>(req)
    await rankRunsService.deleteRankRun(getAuthUser(req).id, params.id)
    res.status(204).end()
  },
} satisfies Record<string, RequestHandler>
