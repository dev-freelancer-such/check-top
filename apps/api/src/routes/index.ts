import { Router } from 'express'

import { adminAuditLogsRouter } from '../modules/admin-audit-logs/admin-audit-logs.router.ts'
import { adminUsersRouter } from '../modules/admin-users/admin-users.router.ts'
import { analyticsRouter } from '../modules/analytics/analytics.router.ts'
import { authRouter } from '../modules/auth/auth.router.ts'
import { healthRouter } from '../modules/health/health.router.ts'
import { rankGroupsRouter } from '../modules/rank-groups/rank-groups.router.ts'
import { rankRunsRouter } from '../modules/rank-runs/rank-runs.router.ts'

/**
 * Bản đồ route của API (gắn dưới `/api`). Mỗi module tự gắn `requireAuth`
 * trong router của nó → nhìn router là biết route nào cần đăng nhập.
 */
export const apiRouter = Router()

apiRouter.use('/health', healthRouter)
apiRouter.use('/auth', authRouter)
apiRouter.use('/admin/users', adminUsersRouter)
apiRouter.use('/admin/audit-logs', adminAuditLogsRouter)
apiRouter.use('/rank-groups', rankGroupsRouter)
apiRouter.use('/rank-runs', rankRunsRouter)
apiRouter.use('/analytics', analyticsRouter)
