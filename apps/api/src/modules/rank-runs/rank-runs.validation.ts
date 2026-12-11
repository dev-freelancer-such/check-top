import { createRankRunSchema, rankRunListQuerySchema } from '@check-top/shared'

import { idParamSchema } from '../../lib/common.schema.ts'
import type { RequestSchemas } from '../../middlewares/validate.middleware.ts'

/** Schema từng route lịch sử kiểm tra — dùng chung với web (@check-top/shared). */
export const rankRunRules = {
  list: { query: rankRunListQuerySchema },
  get: { params: idParamSchema },
  create: { body: createRankRunSchema },
  delete: { params: idParamSchema },
} satisfies Record<string, RequestSchemas>
