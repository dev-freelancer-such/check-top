import { QueryClient } from '@tanstack/react-query'

import { ApiError } from './http'

/** Lỗi phía client (4xx) gọi lại cũng vô ích → không retry. */
const MAX_RETRIES = 2

function shouldRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
    return false
  }
  return failureCount < MAX_RETRIES
}

/**
 * React Query dùng chung toàn app. Thông báo lỗi/thành công đã do `http`
 * (axios interceptor) lo theo `notify` của từng request — ở đây không toast thêm.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: shouldRetry,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: false,
    },
  },
})

/**
 * Query key tập trung — invalidate theo tiền tố:
 *   `queryKeys.rankGroups.all` → mọi query group (trang bảng + ô chọn group).
 */
export const queryKeys = {
  auth: {
    me: ['auth', 'me'] as const,
  },
  rankGroups: {
    all: ['rank-groups'] as const,
    list: (query: unknown) => ['rank-groups', 'list', query] as const,
    options: ['rank-groups', 'options'] as const,
  },
  analytics: {
    all: ['analytics'] as const,
    overview: (userId: string) => ['analytics', 'overview', userId] as const,
    domains: (userId: string) => ['analytics', 'domains', userId] as const,
    trend: (domain: string, userId: string) =>
      ['analytics', 'trend', domain, userId] as const,
  },
  adminUsers: {
    all: ['admin-users'] as const,
  },
  rankRuns: {
    all: ['rank-runs'] as const,
    list: (query: unknown) => ['rank-runs', 'list', query] as const,
    detail: (id: string) => ['rank-runs', 'detail', id] as const,
  },
}
