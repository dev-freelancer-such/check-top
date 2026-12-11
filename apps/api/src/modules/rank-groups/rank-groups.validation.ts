import {
  rankGroupBulkDeleteSchema,
  rankGroupDraftSchema,
  rankGroupListQuerySchema,
  rankGroupUpdateSchema,
} from '@check-top/shared'

import { idParamSchema } from '../../lib/common.schema.ts'
import type { RequestSchemas } from '../../middlewares/validate.middleware.ts'

/** Schema từng route group — dùng chung với web (@check-top/shared). */
export const rankGroupRules = {
  list: { query: rankGroupListQuerySchema },
  get: { params: idParamSchema },
  create: { body: rankGroupDraftSchema },
  update: { params: idParamSchema, body: rankGroupUpdateSchema },
  duplicate: { params: idParamSchema },
  bulkDelete: { body: rankGroupBulkDeleteSchema },
  delete: { params: idParamSchema },
} satisfies Record<string, RequestSchemas>
