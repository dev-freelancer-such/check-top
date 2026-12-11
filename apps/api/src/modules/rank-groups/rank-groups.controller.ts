import type { RequestHandler } from 'express'

import { getAuthUser } from '../../middlewares/auth.middleware.ts'
import { getValidated } from '../../middlewares/validate.middleware.ts'

import * as rankGroupsService from './rank-groups.service.ts'
import type { rankGroupRules } from './rank-groups.validation.ts'

type Rules = typeof rankGroupRules

/** Đọc request đã validate → gọi service → trả response. Không chứa nghiệp vụ. */
export const rankGroupsController = {
  list: async (req, res) => {
    const { query } = getValidated<Rules['list']>(req)
    res.json(await rankGroupsService.listRankGroups(getAuthUser(req).id, query))
  },

  listAll: async (req, res) => {
    res.json(await rankGroupsService.listAllRankGroups(getAuthUser(req).id))
  },

  get: async (req, res) => {
    const { params } = getValidated<Rules['get']>(req)
    res.json(
      await rankGroupsService.getRankGroup(getAuthUser(req).id, params.id),
    )
  },

  create: async (req, res) => {
    const { body } = getValidated<Rules['create']>(req)
    const group = await rankGroupsService.createRankGroup(
      getAuthUser(req).id,
      body,
    )
    res.status(201).json(group)
  },

  update: async (req, res) => {
    const { params, body } = getValidated<Rules['update']>(req)
    res.json(
      await rankGroupsService.updateRankGroup(
        getAuthUser(req).id,
        params.id,
        body,
      ),
    )
  },

  duplicate: async (req, res) => {
    const { params } = getValidated<Rules['duplicate']>(req)
    const group = await rankGroupsService.duplicateRankGroup(
      getAuthUser(req).id,
      params.id,
    )
    res.status(201).json(group)
  },

  bulkDelete: async (req, res) => {
    const { body } = getValidated<Rules['bulkDelete']>(req)
    res.json(
      await rankGroupsService.bulkDeleteRankGroups(
        getAuthUser(req).id,
        body.ids,
      ),
    )
  },

  delete: async (req, res) => {
    const { params } = getValidated<Rules['delete']>(req)
    await rankGroupsService.deleteRankGroup(getAuthUser(req).id, params.id)
    res.status(204).end()
  },
} satisfies Record<string, RequestHandler>
