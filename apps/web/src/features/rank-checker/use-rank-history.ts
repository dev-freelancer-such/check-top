import { useQuery } from '@tanstack/react-query'

import { fetchRankRun } from './rank-checker.api'
import type { RankRunDetailModel } from './rank-checker.types'

import { queryKeys } from '@/core/query-client'

interface AsyncResultInterface<TData> {
  data: TData | null
  isLoading: boolean
  errorMessage: string | null
}

/** Chi tiết 1 lượt kiểm tra (React Query, cache theo id); `null` = không tải. */
export function useRankRun(
  runId: string | null,
): AsyncResultInterface<RankRunDetailModel> {
  const result = useQuery({
    queryKey: queryKeys.rankRuns.detail(runId ?? ''),
    queryFn: () => fetchRankRun(runId ?? ''),
    enabled: runId !== null,
    // Lượt đã lưu không đổi nữa
    staleTime: Infinity,
  })
  return {
    data: runId ? (result.data ?? null) : null,
    isLoading: runId !== null && result.isPending,
    errorMessage: result.isError
      ? 'Không tải được chi tiết lượt kiểm tra.'
      : null,
  }
}
