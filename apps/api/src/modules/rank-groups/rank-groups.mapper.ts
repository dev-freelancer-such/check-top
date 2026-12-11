import {
  getGroupNameKey,
  getGroupNameSortKey,
  type RankGroup,
} from '@check-top/shared'

import { fromJsonList, toJsonList } from '../../lib/json-list.ts'

/** Chuyển đổi giữa dòng DB (`rank_groups`) và shape API (`RankGroup` của @check-top/shared). */

export const GROUP_SELECT = {
  id: true,
  name: true,
  domains: true,
  keywords: true,
  updatedAt: true,
} as const

export interface RankGroupRow {
  id: string
  name: string
  /** JSON string[] */
  domains: string
  /** JSON string[] */
  keywords: string
  updatedAt: Date
}

export function toRankGroup(row: RankGroupRow): RankGroup {
  return {
    id: row.id,
    name: row.name,
    domains: fromJsonList(row.domains),
    keywords: fromJsonList(row.keywords),
    updatedAt: row.updatedAt.toISOString(),
  }
}

/** So trùng tên / sắp xếp theo tên — dùng chung với mock ở web (@check-top/shared). */
export const toNameKey = getGroupNameKey
export const toNameSort = getGroupNameSortKey

/** Chuẩn hoá chuỗi tìm kiếm — dùng cho cả dữ liệu lưu và từ khoá người dùng gõ. */
export function toSearchKey(text: string): string {
  return text.trim().toLocaleLowerCase('vi')
}

/** Các cột lưu xuống DB từ tên + danh sách (nameKey, JSON, searchText). */
export function toGroupColumns(group: {
  name: string
  domains: readonly string[]
  keywords: readonly string[]
}) {
  return {
    name: group.name,
    nameKey: toNameKey(group.name),
    nameSort: toNameSort(group.name),
    domains: toJsonList(group.domains),
    keywords: toJsonList(group.keywords),
    searchText: toSearchKey(
      [group.name, ...group.domains, ...group.keywords].join('\n'),
    ),
  }
}
