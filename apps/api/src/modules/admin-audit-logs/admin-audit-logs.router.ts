import { adminAuditLogListQuerySchema } from '@check-top/shared'
import { Router } from 'express'

import {
  requireAuth,
  requireSuperAdmin,
} from '../../middlewares/auth.middleware.ts'
import {
  getValidated,
  validate,
} from '../../middlewares/validate.middleware.ts'

import { listAuditLogs } from './admin-audit-logs.service.ts'

const rules = {
  list: { query: adminAuditLogListQuerySchema },
}

/**
 * /admin/audit-logs — chỉ super admin.
 *
 * GET / ?page&pageSize&order&userId → Paginated<AdminAuditLog>
 */
export const adminAuditLogsRouter = Router()

adminAuditLogsRouter.use(requireAuth, requireSuperAdmin)

adminAuditLogsRouter.get('/', validate(rules.list), async (req, res) => {
  const { query } = getValidated<typeof rules.list>(req)
  res.json(await listAuditLogs(query))
})
