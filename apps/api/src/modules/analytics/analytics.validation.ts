import { domainParamSchema, ownerFilterQuerySchema } from '@check-top/shared'

import type { RequestSchemas } from '../../middlewares/validate.middleware.ts'

/** Schema từng route phân tích (@check-top/shared). */
export const analyticsRules = {
  overview: { query: ownerFilterQuerySchema },
  domains: { query: ownerFilterQuerySchema },
  domainTrend: { params: domainParamSchema, query: ownerFilterQuerySchema },
} satisfies Record<string, RequestSchemas>
