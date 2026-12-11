import { Router } from 'express'

import { requireAuth } from '../../middlewares/auth.middleware.ts'
import { validate } from '../../middlewares/validate.middleware.ts'

import { authController } from './auth.controller.ts'
import { authRules } from './auth.validation.ts'

/**
 * /auth — JWT access token (cookie `ct_access`, 10 phút) + refresh token
 * (cookie `ct_refresh`, chỉ gửi tới /api/auth, đổi mới mỗi lần dùng). Cả 2 httpOnly.
 *
 * Không có đăng ký công khai — tài khoản do super admin tạo ở POST /admin/users.
 *
 * POST   /login            { username, password, isRememberDevice }  → AuthUser + cookie (401 sai, 429 bị khoá)
 * POST   /refresh          (cookie ct_refresh)                       → AuthUser + cookie mới (401 REFRESH_INVALID)
 * POST   /logout                                                     → 204
 * GET    /me                                                         → AuthUser
 * PATCH  /me               { fullName }                              → AuthUser
 * POST   /change-password  { currentPassword, newPassword }          → 204, đăng xuất thiết bị khác
 * POST   /logout-all                                                 → 204, đăng xuất mọi thiết bị
 * DELETE /me               { password }                              → 204, xoá tài khoản + toàn bộ dữ liệu
 */
export const authRouter = Router()

// Không cần đăng nhập
authRouter.post('/login', validate(authRules.login), authController.login)
authRouter.post('/refresh', authController.refresh)
authRouter.post('/logout', authController.logout)

// Cần đăng nhập
authRouter.get('/me', requireAuth, authController.me)
authRouter.patch(
  '/me',
  requireAuth,
  validate(authRules.updateProfile),
  authController.updateProfile,
)
authRouter.post(
  '/change-password',
  requireAuth,
  validate(authRules.changePassword),
  authController.changePassword,
)
authRouter.post('/logout-all', requireAuth, authController.logoutAll)
authRouter.delete(
  '/me',
  requireAuth,
  validate(authRules.deleteAccount),
  authController.deleteAccount,
)
