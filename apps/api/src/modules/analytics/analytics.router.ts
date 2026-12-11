import { Router } from 'express'

import { requireAuth } from '../../middlewares/auth.middleware.ts'
import { validate } from '../../middlewares/validate.middleware.ts'

import { analyticsController as controller } from './analytics.controller.ts'
import { analyticsRules as rules } from './analytics.validation.ts'

/**
 * /analytics — cần đăng nhập; tính trên dữ liệu của user hiện tại.
 * Super admin thêm `?userId=` để xem số liệu của 1 user khác (staff bị bỏ qua).
 *
 * GET /overview          ?userId → tổng quan tài khoản
 * GET /domains           ?userId → mỗi domain: lượt mới nhất + thay đổi so với lượt trước
 * GET /domains/:domain   ?userId → xu hướng 1 domain qua các lượt
 */
export const analyticsRouter = Router()

analyticsRouter.use(requireAuth)

analyticsRouter.get('/overview', validate(rules.overview), controller.overview)
analyticsRouter.get('/domains', validate(rules.domains), controller.domains)
analyticsRouter.get(
  '/domains/:domain',
  validate(rules.domainTrend),
  controller.domainTrend,
)
