import {
  adminUserListQuerySchema,
  createAdminUserSchema,
  updateAdminUserSchema,
} from '@check-top/shared'

import { idParamSchema } from '../../lib/common.schema.ts'
import type { RequestSchemas } from '../../middlewares/validate.middleware.ts'

/** Schema từng route quản lý user — dùng chung với web (@check-top/shared). */
export const adminUserRules = {
  list: { query: adminUserListQuerySchema },
  create: { body: createAdminUserSchema },
  update: { params: idParamSchema, body: updateAdminUserSchema },
  revokeSessions: { params: idParamSchema },
  delete: { params: idParamSchema },
} satisfies Record<string, RequestSchemas>
