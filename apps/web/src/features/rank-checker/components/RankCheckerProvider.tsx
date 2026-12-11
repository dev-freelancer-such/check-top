import type { ReactElement, ReactNode } from 'react'

import { RankCheckerContext } from '../rank-checker.context'
import { useRankCheckerController } from '../use-rank-checker'

/** Giữ lượt kiểm tra chạy tiếp khi chuyển màn trong app. */
function RankCheckerProvider({
  children,
}: {
  children: ReactNode
}): ReactElement {
  const rankChecker = useRankCheckerController()
  return (
    <RankCheckerContext.Provider value={rankChecker}>
      {children}
    </RankCheckerContext.Provider>
  )
}

export { RankCheckerProvider }
