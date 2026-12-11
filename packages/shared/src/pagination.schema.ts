import { z } from 'zod'

import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from './constants.ts'

/**
 * Chuẩn phân trang dùng chung web ↔ api.
 *   Request:  ?page=1&pageSize=20&q=...&sort=<field>&order=asc|desc
 *   Response: { items, total, page, pageSize, totalPages }
 * Query string luôn là chuỗi → dùng `z.coerce` cho số.
 */

export const SORT_ORDERS = ['asc', 'desc'] as const

/** Query phân trang với danh sách field được phép sắp xếp. */
export function listQuerySchema<
  const TSort extends readonly [string, ...string[]],
>(sortFields: TSort, defaultSort: TSort[number]) {
  return z.object({
    page: z.coerce.number().int().min(1).catch(1).default(1),
    pageSize: z.coerce
      .number()
      .int()
      .min(1)
      .max(MAX_PAGE_SIZE)
      .catch(DEFAULT_PAGE_SIZE)
      .default(DEFAULT_PAGE_SIZE),
    /** Tìm kiếm (không phân biệt hoa thường) */
    q: z.string().trim().max(100).optional().catch(undefined),
    sort: z.enum(sortFields).catch(defaultSort).default(defaultSort),
    order: z.enum(SORT_ORDERS).catch('desc').default('desc'),
  })
}

/** Response 1 trang của `item`. */
export function paginatedSchema<TItem extends z.ZodType>(item: TItem) {
  return z.object({
    items: z.array(item),
    total: z.number().int().nonnegative(),
    page: z.number().int().positive(),
    pageSize: z.number().int().positive(),
    totalPages: z.number().int().nonnegative(),
  })
}

export type SortOrder = (typeof SORT_ORDERS)[number]

export interface ListQuery<TSort extends string = string> {
  page: number
  pageSize: number
  q?: string
  sort: TSort
  order: SortOrder
}

export interface Paginated<TItem> {
  items: TItem[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export function toPaginated<TItem>(
  items: TItem[],
  total: number,
  query: Pick<ListQuery, 'page' | 'pageSize'>,
): Paginated<TItem> {
  return {
    items,
    total,
    page: query.page,
    pageSize: query.pageSize,
    totalPages: Math.ceil(total / query.pageSize),
  }
}

/**
 * Phân trang trong bộ nhớ (mock localStorage / dữ liệu đã gom) — cùng quy tắc
 * với API: lọc `q` → sắp `sort/order` → cắt trang.
 */
export function paginateInMemory<TItem>(
  items: readonly TItem[],
  query: ListQuery,
  options: {
    /** Chuỗi để so `q` (chữ thường) */
    searchText?: (item: TItem) => string
    sortValue: (item: TItem, sort: string) => string | number | null
  },
): Paginated<TItem> {
  const needle = query.q?.toLocaleLowerCase('vi')
  const filtered =
    needle && options.searchText
      ? items.filter((item) =>
          options.searchText?.(item).toLocaleLowerCase('vi').includes(needle),
        )
      : [...items]
  const factor = query.order === 'asc' ? 1 : -1
  filtered.sort((first, second) => {
    const a = options.sortValue(first, query.sort)
    const b = options.sortValue(second, query.sort)
    if (a === b) return 0
    if (a === null) return 1
    if (b === null) return -1
    return (a < b ? -1 : 1) * factor
  })
  const start = (query.page - 1) * query.pageSize
  return toPaginated(
    filtered.slice(start, start + query.pageSize),
    filtered.length,
    query,
  )
}
