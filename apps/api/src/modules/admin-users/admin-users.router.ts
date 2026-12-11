import { Router } from 'express'

import {
  requireAuth,
  requireSuperAdmin,
} from '../../middlewares/auth.middleware.ts'
import { validate } from '../../middlewares/validate.middleware.ts'

import { adminUsersController as controller } from './admin-users.controller.ts'
import { adminUserRules as rules } from './admin-users.validation.ts'

/**
 * /admin/users — chỉ super admin (role khác → 403 FORBIDDEN).
 *
 * GET    /                      ?page&pageSize&q&sort&order&role&status → Paginated<AdminUser>
 * POST   /                      { username, password, fullName?, role? } → AdminUser (409 trùng)
 * PATCH  /:id                   { fullName?, role?, isActive?, disabledReason? } → AdminUser
 * POST   /:id/revoke-sessions   → 204
 * DELETE /:id                   → 204 (xoá tài khoản + toàn bộ dữ liệu)
 */
export const adminUsersRouter = Router()

adminUsersRouter.use(requireAuth, requireSuperAdmin)

adminUsersRouter.get('/', validate(rules.list), controller.list)
adminUsersRouter.post('/', validate(rules.create), controller.create)
adminUsersRouter.patch('/:id', validate(rules.update), controller.update)
adminUsersRouter.post(
  '/:id/revoke-sessions',
  validate(rules.revokeSessions),
  controller.revokeSessions,
)
adminUsersRouter.delete('/:id', validate(rules.delete), controller.delete)
