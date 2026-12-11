import type { Request, RequestHandler } from 'express'
import { z } from 'zod'

import { HttpError } from '../lib/http-error.ts'

/**
 * Schema cho từng phần của request. Khai báo ở `<module>.validation.ts`,
 * router gắn bằng `validate(rules.x)`, controller đọc bằng `getValidated<typeof rules.x>(req)`.
 */
export interface RequestSchemas {
  params?: z.ZodType
  query?: z.ZodType
  body?: z.ZodType
}

type Output<TSchema> = TSchema extends z.ZodType ? z.output<TSchema> : undefined

export interface ValidatedData<TSchemas extends RequestSchemas> {
  params: Output<TSchemas['params']>
  query: Output<TSchemas['query']>
  body: Output<TSchemas['body']>
}

function parsePart(schema: z.ZodType | undefined, input: unknown): unknown {
  if (!schema) return undefined
  const result = schema.safeParse(input)
  if (!result.success) {
    // message = lỗi đầu tiên — cùng câu chữ FE hiện ở form (@check-top/shared)
    throw new HttpError(
      400,
      result.error.issues[0]?.message ?? 'Invalid request',
      { details: z.flattenError(result.error) },
    )
  }
  return result.data
}

/** Validate params → query → body; sai → 400. Dữ liệu đã parse nằm ở `req.validated`. */
export function validate(schemas: RequestSchemas): RequestHandler {
  return (req, _res, next) => {
    req.validated = {
      params: parsePart(schemas.params, req.params),
      query: parsePart(schemas.query, req.query),
      body: parsePart(schemas.body, req.body),
    }
    next()
  }
}

/** Dữ liệu đã validate, đúng kiểu theo schema của route. */
export function getValidated<TSchemas extends RequestSchemas>(
  req: Request,
): ValidatedData<TSchemas> {
  if (!req.validated) {
    throw new Error('Route chưa gắn middleware validate()')
  }
  return req.validated as ValidatedData<TSchemas>
}
