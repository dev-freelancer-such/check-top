import { Router } from 'express'

import { requireAuth } from '../../middlewares/auth.middleware.ts'
import { validate } from '../../middlewares/validate.middleware.ts'

import { rankRunsController as controller } from './rank-runs.controller.ts'
import { rankRunRules as rules } from './rank-runs.validation.ts'

/**
 * /rank-runs — cần đăng nhập; chỉ thấy lượt check của user hiện tại.
 *
 * GET    /      ?page&pageSize&sort&order → { items, total, page, pageSize, totalPages }
 * GET    /:id   → summary & { results, siteHealth }
 * POST   /      CreateRankRun → summary
 * DELETE /:id   → 204
 */
export const rankRunsRouter = Router()

rankRunsRouter.use(requireAuth)

rankRunsRouter.get('/', validate(rules.list), controller.list)
rankRunsRouter.post('/', validate(rules.create), controller.create)
rankRunsRouter.get('/:id', validate(rules.get), controller.get)
rankRunsRouter.delete('/:id', validate(rules.delete), controller.delete)
