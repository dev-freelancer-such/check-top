import type { RequestHandler } from 'express'

import { getAuthUser } from '../../middlewares/auth.middleware.ts'
import { getValidated } from '../../middlewares/validate.middleware.ts'

import * as adminUsersService from './admin-users.service.ts'
import type { adminUserRules } from './admin-users.validation.ts'

type Rules = typeof adminUserRules

/** Đọc request đã validate → gọi service → trả response. Không chứa nghiệp vụ. */
export const adminUsersController = {
  list: async (req, res) => {
    const { query } = getValidated<Rules['list']>(req)
    res.json(await adminUsersService.listUsers(query))
  },

  create: async (req, res) => {
    const { body } = getValidated<Rules['create']>(req)
    const user = await adminUsersService.createUser(getAuthUser(req), body)
    res.status(201).json(user)
  },

  update: async (req, res) => {
    const { params, body } = getValidated<Rules['update']>(req)
    res.json(
      await adminUsersService.updateUser(getAuthUser(req), params.id, body),
    )
  },

  revokeSessions: async (req, res) => {
    const { params } = getValidated<Rules['revokeSessions']>(req)
    await adminUsersService.revokeUserSessions(getAuthUser(req), params.id)
    res.status(204).end()
  },

  delete: async (req, res) => {
    const { params } = getValidated<Rules['delete']>(req)
    await adminUsersService.deleteUser(getAuthUser(req), params.id)
    res.status(204).end()
  },
} satisfies Record<string, RequestHandler>
