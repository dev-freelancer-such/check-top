import {
  changePasswordSchema,
  deleteAccountSchema,
  loginSchema,
  updateProfileSchema,
} from '@check-top/shared'

import type { RequestSchemas } from '../../middlewares/validate.middleware.ts'

/** Schema từng route auth — dùng chung với form ở web (@check-top/shared). */
export const authRules = {
  login: { body: loginSchema },
  updateProfile: { body: updateProfileSchema },
  changePassword: { body: changePasswordSchema },
  deleteAccount: { body: deleteAccountSchema },
} satisfies Record<string, RequestSchemas>
