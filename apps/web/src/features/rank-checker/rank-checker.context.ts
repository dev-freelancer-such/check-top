import { createContext, useContext } from 'react'

import type { UseRankCheckerResultInterface } from './use-rank-checker'

export const RankCheckerContext =
  createContext<UseRankCheckerResultInterface | null>(null)

/** State kiểm tra thứ hạng dùng chung giữa các màn (check, phân tích). */
export function useRankChecker(): UseRankCheckerResultInterface {
  const context = useContext(RankCheckerContext)
  if (!context) {
    throw new Error('useRankChecker must be used inside <RankCheckerProvider>')
  }
  return context
}
