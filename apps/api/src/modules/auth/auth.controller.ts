import { AUTH_ERROR_CODES } from '@check-top/shared'
import type { RequestHandler } from 'express'

import { HttpError } from '../../lib/http-error.ts'
import { getAuthUser, getSessionId } from '../../middlewares/auth.middleware.ts'
import { getValidated } from '../../middlewares/validate.middleware.ts'

import {
  clearAuthCookies,
  readRefreshToken,
  setAuthCookies,
} from './auth.cookie.ts'
import * as authService from './auth.service.ts'
import type { authRules } from './auth.validation.ts'

type Rules = typeof authRules

/**
 * Đọc request đã validate → gọi service → đặt cookie / trả response. Không chứa nghiệp vụ.
 * Token chỉ nằm trong cookie httpOnly; body chỉ trả thông tin user.
 */
export const authController = {
  login: async (req, res) => {
    const { body } = getValidated<Rules['login']>(req)
    const session = await authService.login(body, req.get('user-agent'))
    setAuthCookies(req, res, session)
    res.json(session.user)
  },

  /** Đổi refresh token (cookie) lấy access token mới; lỗi → xoá cookie. */
  refresh: async (req, res) => {
    const refreshToken = readRefreshToken(req)
    try {
      if (!refreshToken) {
        throw new HttpError(401, 'Bạn cần đăng nhập', {
          code: AUTH_ERROR_CODES.REFRESH_INVALID,
        })
      }
      const session = await authService.refreshSession(refreshToken)
      setAuthCookies(req, res, session)
      res.json(session.user)
    } catch (error) {
      clearAuthCookies(req, res)
      throw error
    }
  },

  logout: async (req, res) => {
    const refreshToken = readRefreshToken(req)
    if (refreshToken) await authService.logout(refreshToken)
    clearAuthCookies(req, res)
    res.status(204).end()
  },

  /** Đọc từ DB (tên hiển thị mới nhất), không chỉ dựa vào claim trong JWT. */
  me: async (req, res) => {
    res.json(await authService.getCurrentUser(getAuthUser(req).id))
  },

  /** Đổi tên → cấp lại access token để claim trong JWT có tên mới. */
  updateProfile: async (req, res) => {
    const { body } = getValidated<Rules['updateProfile']>(req)
    const user = await authService.updateProfile(getAuthUser(req).id, body)
    const session = await authService.reissueAccessToken(
      user,
      getSessionId(req),
    )
    setAuthCookies(req, res, session)
    res.json(user)
  },

  changePassword: async (req, res) => {
    const { body } = getValidated<Rules['changePassword']>(req)
    await authService.changePassword(
      getAuthUser(req).id,
      getSessionId(req),
      body,
    )
    res.status(204).end()
  },

  logoutAll: async (req, res) => {
    await authService.logoutAll(getAuthUser(req).id)
    clearAuthCookies(req, res)
    res.status(204).end()
  },

  deleteAccount: async (req, res) => {
    const { body } = getValidated<Rules['deleteAccount']>(req)
    await authService.deleteAccount(getAuthUser(req).id, body)
    clearAuthCookies(req, res)
    res.status(204).end()
  },
} satisfies Record<string, RequestHandler>
