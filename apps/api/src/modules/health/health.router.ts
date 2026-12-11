import { Router } from 'express'

import { healthController } from './health.controller.ts'

/** /health — không cần đăng nhập. */
export const healthRouter = Router()

healthRouter.get('/', healthController.check)
