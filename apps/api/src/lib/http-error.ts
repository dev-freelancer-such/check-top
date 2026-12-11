/**
 * Lỗi có mã HTTP — service ném ra, `error.middleware` trả về `{ message, code?, details? }`.
 * `code`: mã máy đọc được cho web (vd. `TOKEN_EXPIRED`), không bắt buộc.
 */
export class HttpError extends Error {
  readonly status: number
  readonly code?: string
  readonly details?: unknown

  constructor(
    status: number,
    message: string,
    options: { code?: string; details?: unknown } = {},
  ) {
    super(message)
    this.name = 'HttpError'
    this.status = status
    this.code = options.code
    this.details = options.details
  }
}

export const notFound = (resource: string): HttpError =>
  new HttpError(404, `${resource} not found`)
