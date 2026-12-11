import { Router } from 'express'

import { requireAuth } from '../../middlewares/auth.middleware.ts'
import { validate } from '../../middlewares/validate.middleware.ts'

import { rankGroupsController as controller } from './rank-groups.controller.ts'
import { rankGroupRules as rules } from './rank-groups.validation.ts'

/**
 * /rank-groups — cần đăng nhập; chỉ thao tác trên group của user hiện tại.
 *
 * GET    /                ?page&pageSize&q&sort&order → { items, total, page, pageSize, totalPages }
 * GET    /all             → RankGroup[] (theo tên — ô chọn group)
 * GET    /:id             → RankGroup
 * POST   /                { name, domains, keywords }   → RankGroup (409 trùng tên)
 * POST   /bulk-delete     { ids }                       → { deleted }
 * POST   /:id/duplicate   → RankGroup "… (bản sao)"
 * PUT    /:id             { name?, domains?, keywords? } → RankGroup (400 nếu thành rỗng)
 * DELETE /:id             → 204
 *
 * Route tĩnh (`/all`, `/bulk-delete`) khai báo trước `/:id`.
 */
export const rankGroupsRouter = Router()

rankGroupsRouter.use(requireAuth)

rankGroupsRouter.get('/', validate(rules.list), controller.list)
rankGroupsRouter.get('/all', controller.listAll)
rankGroupsRouter.post('/', validate(rules.create), controller.create)
rankGroupsRouter.post(
  '/bulk-delete',
  validate(rules.bulkDelete),
  controller.bulkDelete,
)
rankGroupsRouter.get('/:id', validate(rules.get), controller.get)
rankGroupsRouter.post(
  '/:id/duplicate',
  validate(rules.duplicate),
  controller.duplicate,
)
rankGroupsRouter.put('/:id', validate(rules.update), controller.update)
rankGroupsRouter.delete('/:id', validate(rules.delete), controller.delete)
