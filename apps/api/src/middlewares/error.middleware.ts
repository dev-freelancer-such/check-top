import type { ErrorRequestHandler, RequestHandler } from 'express'

import { Prisma } from '../generated/prisma/client.ts'
import { HttpError } from '../lib/http-error.ts'

/**
 * Lỗi Prisma do race condition (2 request cùng lúc) → trả mã HTTP đúng nghĩa
 * thay vì 500: P2002 = trùng unique (vd. tên group), P2025 = bản ghi vừa bị xoá.
 */
const PRISMA_ERROR_STATUS: Record<string, { status: number; message: string }> =
  {
    P2002: { status: 409, message: 'Dữ liệu đã tồn tại' },
    P2025: { status: 404, message: 'Không tìm thấy dữ liệu' },
    // Khoá ngoại tới user không còn (tài khoản vừa bị xoá, access token cũ còn hạn)
    P2003: { status: 401, message: 'Phiên đăng nhập không còn hợp lệ' },
  }

export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({ message: `Route ${req.method} ${req.path} not found` })
}

export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error)
  if (error instanceof HttpError) {
    res.status(error.status).json({
      message: error.message,
      ...(error.code ? { code: error.code } : {}),
      ...(error.details === undefined ? {} : { details: error.details }),
    })
    return
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    const mapped = PRISMA_ERROR_STATUS[error.code]
    if (mapped) {
      res.status(mapped.status).json({ message: mapped.message })
      return
    }
  }
  // body-parser: JSON hỏng / quá lớn
  if (
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    typeof error.status === 'number' &&
    error.status < 500
  ) {
    res.status(error.status).json({ message: String((error as Error).message) })
    return
  }
  console.error(error)
  res.status(500).json({ message: 'Internal server error' })
}
