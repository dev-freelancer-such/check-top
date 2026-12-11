import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react'
import * as React from 'react'

import { Skeleton } from './skeleton'

import { cn } from '@/lib/utils'

export interface SortState<T> {
  key: keyof T | string
  direction: 'asc' | 'desc'
}

export interface DataTableColumn<T> {
  key: keyof T | string
  header: React.ReactNode
  accessor?: (row: T, index: number) => React.ReactNode
  sortable?: boolean
  sortValue?: (row: T) => string | number | Date | null | undefined
  align?: 'left' | 'right'
  width?: number
  cellClassName?: string
}

interface DataTablePagination {
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  /**
   * Có → phân trang phía server: `data` đã là 1 trang, `total` = tổng số dòng.
   * Không có → bảng tự cắt trang từ `data`.
   */
  total?: number
  /** Có → hiện ô chọn số dòng mỗi trang */
  onPageSizeChange?: (pageSize: number) => void
  pageSizeOptions?: readonly number[]
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[]
  data: T[]
  rowKey: keyof T
  loading?: boolean
  /** Thường là `<EmptyState />` */
  emptyState?: React.ReactNode
  onRowClick?: (row: T) => void
  className?: string
  defaultSort?: SortState<T>
  /**
   * Sắp xếp phía server: truyền `sort` + `onSortChange` → bảng chỉ đổi icon,
   * không tự sắp `data`. Bấm cột: tăng dần → giảm dần → tăng dần…
   */
  sort?: SortState<T>
  onSortChange?: (sort: SortState<T>) => void
  /** Đang tải trang mới nhưng vẫn còn dữ liệu cũ → làm mờ bảng thay vì skeleton */
  refreshing?: boolean
  /**
   * Có → thêm cột checkbox chọn dòng (theo `rowKey`). Ô tiêu đề chọn / bỏ chọn
   * mọi dòng đang hiện; dòng đã chọn ở trang khác vẫn được giữ.
   */
  selection?: {
    selectedKeys: ReadonlySet<string>
    onChange: (selectedKeys: Set<string>) => void
    /** Nhãn cho screen reader, VD "Chọn group Alpha" */
    getRowLabel?: (row: T) => string
  }
  pagination?: DataTablePagination
}

const LOADING_ROWS = 5
const PAGER_SIBLINGS = 1

const HEADER_CELL_CLASS =
  'border-b border-border bg-surface-subtle px-3.5 py-2.5 fs-11 font-semibold uppercase tracking-[0.08em] text-muted-foreground whitespace-nowrap'

const PAGER_BUTTON_CLASS =
  'grid h-8 min-w-8 place-items-center rounded-[9px] border border-border bg-surface px-2 fs-13 font-semibold text-foreground/80 transition-colors hover:bg-surface-hover disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-[15px]'

const ALIGN_CLASS = {
  left: 'text-left',
  right: 'text-right',
} as const

function getPageItems(
  current: number,
  totalPages: number,
  sibling: number,
): (number | 'ellipsis')[] {
  const items: (number | 'ellipsis')[] = [1]
  const start = Math.max(2, current - sibling)
  const end = Math.min(totalPages - 1, current + sibling)
  if (start > 2) items.push('ellipsis')
  for (let page = start; page <= end; page++) items.push(page)
  if (end < totalPages - 1) items.push('ellipsis')
  if (totalPages > 1) items.push(totalPages)
  return items
}

/** Checkbox chọn dòng — hỗ trợ trạng thái "chọn một phần" ở ô tiêu đề. */
function SelectCheckbox({
  checked,
  indeterminate = false,
  disabled = false,
  label,
  onChange,
}: {
  checked: boolean
  indeterminate?: boolean
  disabled?: boolean
  label: string
  onChange: () => void
}): React.ReactElement {
  const ref = React.useRef<HTMLInputElement>(null)
  React.useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate
  }, [indeterminate])
  return (
    <input
      ref={ref}
      type="checkbox"
      checked={checked}
      disabled={disabled}
      aria-label={label}
      onChange={onChange}
      className="size-4 cursor-pointer rounded-[4px] accent-[var(--color-primary)] disabled:cursor-default disabled:opacity-40"
    />
  )
}

/**
 * Bảng theo PeopleHub (1-pages/02-Employees): đặt trong `<Card className="p-0">`,
 * header nền subtle chữ hoa, hàng hover, footer "Hiển thị X–Y trên N" + pager.
 */
export function DataTable<T>({
  columns,
  data,
  rowKey,
  loading,
  emptyState,
  onRowClick,
  className,
  defaultSort,
  sort: controlledSort,
  onSortChange,
  refreshing = false,
  selection,
  pagination,
}: DataTableProps<T>): React.ReactElement {
  const [internalSort, setInternalSort] = React.useState<
    SortState<T> | undefined
  >(defaultSort)
  const isServerSorted = onSortChange !== undefined
  const sort = isServerSorted ? controlledSort : internalSort
  const isServerPaginated = pagination?.total !== undefined

  const handleSort = (col: DataTableColumn<T>): void => {
    if (!col.sortable) return
    const key = col.key
    if (isServerSorted) {
      onSortChange({
        key,
        direction:
          sort?.key === key && sort.direction === 'asc' ? 'desc' : 'asc',
      })
      return
    }
    let next: SortState<T> | undefined
    if (!sort || sort.key !== key) {
      next = { key, direction: 'asc' }
    } else if (sort.direction === 'asc') {
      next = { key, direction: 'desc' }
    } else {
      next = undefined
    }
    setInternalSort(next)
  }

  const sortedData = React.useMemo(() => {
    if (!sort || isServerSorted) return data
    const col = columns.find((c) => c.key === sort.key)
    if (!col) return data
    const getValue = (row: T): string | number | Date | null | undefined => {
      if (col.sortValue) return col.sortValue(row)
      return (row as Record<string, unknown>)[col.key as string] as
        string | number | Date | null | undefined
    }
    const factor = sort.direction === 'asc' ? 1 : -1
    return [...data].sort((a, b) => {
      const av = getValue(a)
      const bv = getValue(b)
      if (av == null && bv == null) return 0
      if (av == null) return 1
      if (bv == null) return -1
      if (av instanceof Date && bv instanceof Date) {
        return (av.getTime() - bv.getTime()) * factor
      }
      if (typeof av === 'number' && typeof bv === 'number') {
        return (av - bv) * factor
      }
      return String(av).localeCompare(String(bv)) * factor
    })
  }, [data, sort, columns, isServerSorted])

  const totalItems = pagination?.total ?? sortedData.length
  const totalPages = pagination
    ? Math.max(1, Math.ceil(totalItems / pagination.pageSize))
    : 1
  const currentPage = pagination
    ? Math.min(Math.max(1, pagination.page), totalPages)
    : 1

  const pagedData = React.useMemo(() => {
    if (!pagination || isServerPaginated) return sortedData
    const start = (currentPage - 1) * pagination.pageSize
    return sortedData.slice(start, start + pagination.pageSize)
  }, [sortedData, pagination, isServerPaginated, currentPage])

  const goToPage = (page: number): void => {
    if (!pagination) return
    const next = Math.min(Math.max(1, page), totalPages)
    if (next !== pagination.page) pagination.onPageChange(next)
  }

  const getRowKey = (row: T): string | number =>
    (row as Record<string, unknown>)[rowKey as string] as string | number

  const pageKeys = pagedData.map((row) => String(getRowKey(row)))
  const selectedOnPage = selection
    ? pageKeys.filter((key) => selection.selectedKeys.has(key)).length
    : 0
  const isPageAllSelected =
    pageKeys.length > 0 && selectedOnPage === pageKeys.length
  const isPagePartlySelected = selectedOnPage > 0 && !isPageAllSelected
  const columnCount = columns.length + (selection ? 1 : 0)

  const togglePage = (): void => {
    if (!selection) return
    const next = new Set(selection.selectedKeys)
    for (const key of pageKeys) {
      if (isPageAllSelected) next.delete(key)
      else next.add(key)
    }
    selection.onChange(next)
  }

  const toggleRow = (key: string): void => {
    if (!selection) return
    const next = new Set(selection.selectedKeys)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    selection.onChange(next)
  }

  const cellPad = 'px-3.5 py-3'
  const rangeStart =
    pagination && totalItems > 0
      ? (currentPage - 1) * pagination.pageSize + 1
      : 0
  const rangeEnd = pagination
    ? Math.min(currentPage * pagination.pageSize, totalItems)
    : 0
  const isEmpty = !loading && pagedData.length === 0

  return (
    <div className={cn('w-full', className)}>
      <div className="w-full overflow-x-auto">
        <table className="w-full border-collapse fs-13.5">
          <thead>
            <tr>
              {selection ? (
                <th scope="col" className={cn(HEADER_CELL_CLASS, 'w-11')}>
                  <SelectCheckbox
                    checked={isPageAllSelected}
                    indeterminate={isPagePartlySelected}
                    disabled={pageKeys.length === 0}
                    label="Chọn tất cả dòng trong trang"
                    onChange={togglePage}
                  />
                </th>
              ) : null}
              {columns.map((col) => {
                const isActive = sort?.key === col.key
                const sortIcon = isActive ? (
                  sort.direction === 'asc' ? (
                    <ArrowUp aria-hidden className="size-3" />
                  ) : (
                    <ArrowDown aria-hidden className="size-3" />
                  )
                ) : (
                  <ArrowUpDown aria-hidden className="size-3 opacity-50" />
                )
                return (
                  <th
                    key={String(col.key)}
                    scope="col"
                    style={col.width ? { width: col.width } : undefined}
                    className={cn(
                      HEADER_CELL_CLASS,
                      ALIGN_CLASS[col.align ?? 'left'],
                    )}
                    aria-sort={
                      isActive
                        ? sort.direction === 'asc'
                          ? 'ascending'
                          : 'descending'
                        : undefined
                    }
                  >
                    {col.sortable ? (
                      <button
                        type="button"
                        onClick={() => handleSort(col)}
                        className="inline-flex items-center gap-1 uppercase tracking-[0.08em] transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
                      >
                        {col.header}
                        {sortIcon}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody
            aria-busy={refreshing || undefined}
            className={cn(
              'transition-opacity',
              refreshing && 'pointer-events-none opacity-55',
            )}
          >
            {loading ? (
              Array.from({ length: LOADING_ROWS }, (_, rowIndex) => (
                <tr key={`skeleton-${String(rowIndex)}`}>
                  {selection ? (
                    <td
                      className={cn(cellPad, 'border-b border-border-subtle')}
                    />
                  ) : null}
                  {columns.map((col) => (
                    <td
                      key={String(col.key)}
                      className={cn(cellPad, 'border-b border-border-subtle')}
                    >
                      <Skeleton className="h-3 w-full max-w-[160px] rounded-full" />
                    </td>
                  ))}
                </tr>
              ))
            ) : isEmpty ? (
              <tr>
                <td
                  colSpan={columnCount}
                  className="border-b border-border-subtle"
                >
                  {emptyState ?? (
                    <p className="px-4 py-12 text-center text-muted-foreground">
                      Không có dữ liệu
                    </p>
                  )}
                </td>
              </tr>
            ) : (
              pagedData.map((row, index) => {
                const key = String(getRowKey(row))
                const isSelected = selection?.selectedKeys.has(key) ?? false
                return (
                  <tr
                    key={key}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    aria-selected={selection ? isSelected : undefined}
                    className={cn(
                      'group [&>td]:transition-colors hover:[&>td]:bg-surface-hover',
                      onRowClick && 'cursor-pointer',
                      isSelected && '[&>td]:bg-primary-soft',
                    )}
                  >
                    {selection ? (
                      <td
                        className={cn(
                          cellPad,
                          'w-11 border-b border-border-subtle align-middle',
                        )}
                        onClick={(event) => event.stopPropagation()}
                      >
                        <SelectCheckbox
                          checked={isSelected}
                          label={selection.getRowLabel?.(row) ?? 'Chọn dòng'}
                          onChange={() => toggleRow(key)}
                        />
                      </td>
                    ) : null}
                    {columns.map((col) => {
                      const content = col.accessor
                        ? col.accessor(row, index)
                        : ((row as Record<string, unknown>)[
                            col.key as string
                          ] as React.ReactNode)
                      return (
                        <td
                          key={String(col.key)}
                          className={cn(
                            cellPad,
                            'border-b border-border-subtle align-middle',
                            ALIGN_CLASS[col.align ?? 'left'],
                            col.cellClassName,
                          )}
                        >
                          {content}
                        </td>
                      )
                    })}
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
      {pagination && !isEmpty ? (
        <div className="flex flex-wrap items-center gap-3.5 bg-[linear-gradient(180deg,var(--color-surface),var(--color-surface-subtle))] px-4 py-3 fs-12.5 text-muted-foreground">
          <span aria-live="polite">
            Hiển thị{' '}
            <b className="text-foreground">
              {rangeStart}–{rangeEnd}
            </b>{' '}
            trên <b className="text-foreground">{totalItems}</b>
          </span>
          {pagination.onPageSizeChange ? (
            <label className="flex items-center gap-2">
              <span className="hidden sm:inline">Mỗi trang</span>
              <select
                value={pagination.pageSize}
                onChange={(event) =>
                  pagination.onPageSizeChange?.(Number(event.target.value))
                }
                aria-label="Số dòng mỗi trang"
                className="h-8 rounded-[9px] border border-border bg-surface px-2 fs-12.5 font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {(pagination.pageSizeOptions ?? [10, 20, 50, 100]).map(
                  (option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ),
                )}
              </select>
            </label>
          ) : null}
          {totalPages > 1 ? (
            <nav
              aria-label="Phân trang"
              className="ml-auto flex flex-wrap items-center gap-1.5"
            >
              <button
                type="button"
                className={PAGER_BUTTON_CLASS}
                aria-label="Trang đầu"
                disabled={currentPage <= 1}
                onClick={() => goToPage(1)}
              >
                <ChevronsLeft aria-hidden />
              </button>
              <button
                type="button"
                className={PAGER_BUTTON_CLASS}
                aria-label="Trang trước"
                disabled={currentPage <= 1}
                onClick={() => goToPage(currentPage - 1)}
              >
                <ChevronLeft aria-hidden />
              </button>
              {getPageItems(currentPage, totalPages, PAGER_SIBLINGS).map(
                (item, index) =>
                  item === 'ellipsis' ? (
                    <span
                      key={`ellipsis-${String(index)}`}
                      aria-hidden
                      className="grid h-8 min-w-8 place-items-center fs-13 font-semibold"
                    >
                      …
                    </span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      aria-current={item === currentPage ? 'page' : undefined}
                      onClick={() => goToPage(item)}
                      className={cn(
                        PAGER_BUTTON_CLASS,
                        item === currentPage &&
                          'border-primary bg-primary text-primary-foreground shadow-[0_6px_14px_-8px_var(--color-primary)] hover:bg-primary',
                      )}
                    >
                      {item}
                    </button>
                  ),
              )}
              <button
                type="button"
                className={PAGER_BUTTON_CLASS}
                aria-label="Trang sau"
                disabled={currentPage >= totalPages}
                onClick={() => goToPage(currentPage + 1)}
              >
                <ChevronRight aria-hidden />
              </button>
              <button
                type="button"
                className={PAGER_BUTTON_CLASS}
                aria-label="Trang cuối"
                disabled={currentPage >= totalPages}
                onClick={() => goToPage(totalPages)}
              >
                <ChevronsRight aria-hidden />
              </button>
            </nav>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
