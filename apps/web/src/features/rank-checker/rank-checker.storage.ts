import { parseRow, parseSiteHealthList } from './rank-checker.parsers'
import type {
  LastRunInterface,
  RankRowInterface,
  SiteHealthInterface,
} from './rank-checker.types'

import { getUserScopedKey } from '@/core/user-scope'
import { isRecord } from '@/lib/guards'

/** Lượt kiểm tra gần nhất — giữ lại khi tải lại trang (riêng từng user). */
const STORAGE_KEY = 'check-top.rank-checker.last-run.v1'

interface StoredRunInterface {
  lastRun: LastRunInterface
  rows: RankRowInterface[]
  siteHealth: SiteHealthInterface[]
}

/** Dữ liệu hỏng/không đúng shape → `null`. */
export function loadStoredRun(): StoredRunInterface | null {
  try {
    const raw = localStorage.getItem(getUserScopedKey(STORAGE_KEY))
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed) || !isRecord(parsed.lastRun)) return null
    const { depth, checkedAt } = parsed.lastRun
    if (typeof depth !== 'number' || typeof checkedAt !== 'string') return null
    const checkedAtDate = new Date(checkedAt)
    if (Number.isNaN(checkedAtDate.getTime())) return null
    if (!Array.isArray(parsed.rows)) return null
    return {
      lastRun: { depth, checkedAt: checkedAtDate },
      rows: parsed.rows.map(parseRow).filter((row) => row !== null),
      siteHealth: parseSiteHealthList(parsed.siteHealth),
    }
  } catch (error) {
    console.warn('Cannot read stored rank run', error)
    return null
  }
}

export function saveStoredRun(storedRun: StoredRunInterface): void {
  try {
    localStorage.setItem(
      getUserScopedKey(STORAGE_KEY),
      JSON.stringify(storedRun),
    )
  } catch (error) {
    console.warn('Cannot save rank run', error)
  }
}
