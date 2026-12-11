import {
  DEFAULT_PAGE_SIZE,
  type ListQuery,
  type Paginated,
  type SortOrder,
} from '@check-top/shared'
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
  type QueryKey,
} from '@tanstack/react-query'
import { useCallback, useEffect, useState } from 'react'

/** Chờ người dùng ngừng gõ rồi mới gọi API tìm kiếm. */
const SEARCH_DEBOUNCE_MS = 300

/** Bộ lọc thêm gửi kèm query (VD `{ userId }`, `{ role, status }`); rỗng = bỏ lọc. */
type FiltersType = Record<string, string | undefined>

interface UsePaginatedListOptionsInterface<
  TSort extends string,
  TFilters extends FiltersType,
> {
  /**
   * Tiền tố query key của tài nguyên (VD `queryKeys.rankGroups.all`) —
   * `reload()` làm mới mọi query có tiền tố này.
   */
  baseKey: QueryKey
  defaultSort: TSort
  defaultOrder?: SortOrder
  defaultPageSize?: number
  defaultFilters?: TFilters
  /** Câu báo lỗi hiện trong trang khi tải thất bại */
  errorMessage: string
}

export interface UsePaginatedListResultInterface<
  TItem,
  TSort extends string,
  TFilters extends FiltersType = FiltersType,
> {
  items: TItem[]
  total: number
  totalPages: number
  query: ListQuery<TSort> & TFilters
  filters: TFilters
  /** Đổi 1 vài bộ lọc → về trang 1 */
  setFilters: (patch: Partial<TFilters>) => void
  /** Đang tải trang hiện tại (vẫn giữ dữ liệu trang trước để không chớp bảng) */
  isLoading: boolean
  /** Chưa có dữ liệu nào (lần tải đầu) */
  isInitialLoading: boolean
  errorMessage: string | null
  /** Ô tìm kiếm (giá trị gõ ngay) — `query.q` cập nhật sau debounce */
  search: string
  setSearch: (search: string) => void
  setPage: (page: number) => void
  setPageSize: (pageSize: number) => void
  setSort: (sort: TSort, order: SortOrder) => void
  reload: () => void
}

/**
 * Danh sách phân trang phía server trên React Query: giữ `page / pageSize /
 * q / sort / order`, cache từng trang theo query key, giữ trang cũ trong lúc
 * tải trang mới (`keepPreviousData`), và cung cấp handler cho `<DataTable>`.
 */
export function usePaginatedList<
  TItem,
  TSort extends string,
  TFilters extends FiltersType = FiltersType,
>(
  fetchPage: (query: ListQuery<TSort> & TFilters) => Promise<Paginated<TItem>>,
  {
    baseKey,
    defaultSort,
    defaultOrder = 'desc',
    defaultPageSize = DEFAULT_PAGE_SIZE,
    defaultFilters,
    errorMessage,
  }: UsePaginatedListOptionsInterface<TSort, TFilters>,
): UsePaginatedListResultInterface<TItem, TSort, TFilters> {
  const queryClient = useQueryClient()
  const [page, setPageState] = useState(1)
  const [pageSize, setPageSizeState] = useState(defaultPageSize)
  const [sort, setSortState] = useState<{ sort: TSort; order: SortOrder }>({
    sort: defaultSort,
    order: defaultOrder,
  })
  const [filters, setFiltersState] = useState<TFilters>(
    () => defaultFilters ?? ({} as TFilters),
  )
  const [search, setSearchState] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')

  const nextSearch = search.trim()
  useEffect(() => {
    if (nextSearch === debouncedSearch) return undefined
    const timer = window.setTimeout(() => {
      setDebouncedSearch(nextSearch)
      setPageState(1)
    }, SEARCH_DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [nextSearch, debouncedSearch])

  /** Bỏ bộ lọc rỗng để query key + query string gọn */
  const activeFilters = Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value),
  ) as TFilters
  const query: ListQuery<TSort> & TFilters = {
    ...activeFilters,
    page,
    pageSize,
    sort: sort.sort,
    order: sort.order,
    ...(debouncedSearch ? { q: debouncedSearch } : {}),
  }

  const result = useQuery({
    queryKey: [...baseKey, 'list', query],
    queryFn: () => fetchPage(query),
    placeholderData: keepPreviousData,
  })

  useEffect(() => {
    if (result.error) console.error(errorMessage, result.error)
  }, [result.error, errorMessage])
  const data = result.data
  // Xoá hết dòng của trang cuối → lùi về trang cuối còn dữ liệu
  if (
    data &&
    !result.isPlaceholderData &&
    data.totalPages > 0 &&
    page > data.totalPages
  ) {
    setPageState(data.totalPages)
  }

  const setPage = useCallback((nextPage: number) => {
    setPageState(Math.max(1, nextPage))
  }, [])

  const setPageSize = useCallback((nextPageSize: number) => {
    setPageSizeState(nextPageSize)
    setPageState(1)
  }, [])

  const setSort = useCallback((nextSort: TSort, order: SortOrder) => {
    setSortState({ sort: nextSort, order })
    setPageState(1)
  }, [])

  const setFilters = useCallback((patch: Partial<TFilters>) => {
    setFiltersState((current) => ({ ...current, ...patch }))
    setPageState(1)
  }, [])

  const reload = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: baseKey })
  }, [queryClient, baseKey])

  return {
    items: data?.items ?? [],
    total: data?.total ?? 0,
    totalPages: data?.totalPages ?? 0,
    query,
    filters,
    setFilters,
    isLoading: result.isFetching,
    isInitialLoading: result.isPending,
    errorMessage: result.isError ? errorMessage : null,
    search,
    setSearch: setSearchState,
    setPage,
    setPageSize,
    setSort,
    reload,
  }
}
