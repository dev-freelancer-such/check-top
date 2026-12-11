import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'

import {
  createRankGroup,
  deleteRankGroup,
  fetchAllRankGroups,
  updateRankGroup,
} from './rank-checker.api'
import type {
  RankGroupDraftInterface,
  RankGroupInterface,
  RankGroupPatchInterface,
} from './rank-checker.types'

import { queryKeys } from '@/core/query-client'

/**
 * `isInline`: gọi từ dialog → lỗi được ném ra để dialog hiện ngay trong form
 * (không toast). Mặc định: toast lỗi + trả `null` / `false`.
 */
interface MutationOptionsInterface {
  isInline?: boolean
}

export interface UseRankGroupsResultInterface {
  groups: RankGroupInterface[]
  isLoading: boolean
  /** Tải lại danh sách (VD: group bị sửa ở tab khác → 409) */
  reload: () => void
  createGroup: (
    draft: RankGroupDraftInterface,
    options?: MutationOptionsInterface,
  ) => Promise<RankGroupInterface | null>
  updateGroup: (
    id: string,
    patch: RankGroupPatchInterface,
    options?: MutationOptionsInterface,
  ) => Promise<RankGroupInterface | null>
  deleteGroup: (id: string) => Promise<boolean>
}

/** CRUD group domain/keyword cho ô chọn group ở form kiểm tra — API thật hoặc mock. */
const EMPTY_GROUPS: RankGroupInterface[] = []

export function useRankGroups(): UseRankGroupsResultInterface {
  const queryClient = useQueryClient()
  // Lỗi tải đã được báo qua `notify` trong rank-checker.api
  const groupsQuery = useQuery({
    queryKey: queryKeys.rankGroups.options,
    queryFn: fetchAllRankGroups,
  })
  const groups = groupsQuery.data ?? EMPTY_GROUPS
  const isLoading = groupsQuery.isPending

  /** Làm mới mọi query group (ô chọn này + bảng ở trang Quản lý group). */
  const reload = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.rankGroups.all })
  }, [queryClient])

  const createGroup = useCallback(
    async (
      draft: RankGroupDraftInterface,
      { isInline = false }: MutationOptionsInterface = {},
    ) => {
      try {
        const group = await createRankGroup(draft, { isInline })
        reload()
        return group
      } catch (error) {
        if (isInline) throw error
        console.error('Create rank group failed', error)
        return null
      }
    },
    [reload],
  )

  const updateGroup = useCallback(
    async (
      id: string,
      patch: RankGroupPatchInterface,
      { isInline = false }: MutationOptionsInterface = {},
    ) => {
      try {
        const group = await updateRankGroup(id, patch, { isInline })
        // Cập nhật ngay ô chọn (không chờ tải lại) rồi làm mới các danh sách
        queryClient.setQueryData<RankGroupInterface[]>(
          queryKeys.rankGroups.options,
          (current) => current?.map((item) => (item.id === id ? group : item)),
        )
        reload()
        return group
      } catch (error) {
        // Có thể đã bị sửa / xoá ở nơi khác → nạp lại cho khớp server
        reload()
        if (isInline) throw error
        console.error('Update rank group failed', error)
        return null
      }
    },
    [queryClient, reload],
  )

  const deleteGroup = useCallback(
    async (id: string) => {
      const name = groups.find((item) => item.id === id)?.name ?? ''
      try {
        await deleteRankGroup(id, name)
        reload()
        return true
      } catch (error) {
        console.error('Delete rank group failed', error)
        reload()
        return false
      }
    },
    [groups, reload],
  )

  return { groups, isLoading, reload, createGroup, updateGroup, deleteGroup }
}
