import cors from 'cors'
import express, { type Express } from 'express'

import { corsOrigins } from './config/env.ts'
import {
  errorHandler,
  notFoundHandler,
} from './middlewares/error.middleware.ts'
import { apiRouter } from './routes/index.ts'

/** 1000 keyword × 500 domain → payload kết quả có thể vài chục MB (Workers cho tối đa 100MB). */
const JSON_BODY_LIMIT = '50mb'

/**
 * Express app: middleware chung → `/api` (routes/index.ts) → 404 → xử lý lỗi.
 *
 * Mỗi module trong `modules/<tên>/`:
 *   <tên>.router.ts      khai báo route + middleware (auth, validate)
 *   <tên>.validation.ts  schema Zod cho params / query / body (từ @check-top/shared)
 *   <tên>.controller.ts  đọc request đã validate → gọi service → trả response
 *   <tên>.service.ts     nghiệp vụ + truy vấn DB (Prisma), không biết tới Express
 *   <tên>.mapper.ts      (nếu cần) chuyển dòng DB ↔ shape API
 */
export function createApp(): Express {
  const app = express()
  app.disable('x-powered-by')
  // credentials: FE ở domain khác (CORS_ORIGIN) vẫn gửi được cookie phiên
  app.use(cors({ origin: corsOrigins, credentials: true }))
  app.use(express.json({ limit: JSON_BODY_LIMIT }))

  app.use('/api', apiRouter)

  app.use(notFoundHandler)
  app.use(errorHandler)
  return app
}
