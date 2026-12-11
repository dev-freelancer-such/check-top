import type {
  CreateRankRunBody,
  Owner,
  RankGroup,
  RankGroupDraft,
  RankGroupUpdateBody,
  RankResult,
  SiteHealth,
} from '@check-top/shared'

import type {
  KeywordSeriesEnumType,
  RankRowStatusEnumType,
} from './rank-checker.constants'

/** Type dữ liệu trao đổi với API lấy từ @check-top/shared (cùng schema validate 2 phía). */

// ─── Lượt kiểm tra ──────────────────────────────────────────────────────────

export interface RankRowInterface {
  id: string
  keyword: string
  keywordIndex: number
  domain: string
  /** `null` = không có trong top `depth` */
  position: number | null
  url: string | null
  status: RankRowStatusEnumType
  errorMessage?: string
}

export interface LastRunInterface {
  depth: number
  checkedAt: Date
}

/** 1 bộ check: mỗi keyword của bộ chỉ dò các domain của chính bộ đó. */
export interface RankCheckSetInterface {
  keywords: string[]
  domains: string[]
}

export interface StartCheckRequestInterface {
  /** Hợp của mọi bộ — mỗi keyword chỉ search Google 1 lần */
  keywords: string[]
  domains: string[]
  depth: number
  hl: 'vi'
  gl: 'vn'
  /** Không có → mọi keyword × mọi domain */
  sets?: RankCheckSetInterface[]
}

export interface KeywordRankingInterface {
  domain: string
  position: number | null
  url: string | null
}

/** Tình trạng truy cập 1 domain (bị chặn / lỗi), đo từ máy chạy extension. */
export type SiteHealthInterface = SiteHealth

export interface CheckProgressInterface {
  totalKeywords: number
  completedKeywords: number
  currentKeyword: string | null
  currentPage: number
}

export type ExtensionMessageType =
  | { type: 'PONG' }
  | { type: 'STARTED'; totalKeywords: number }
  | { type: 'PROGRESS'; keyword: string; keywordIndex: number; page: number }
  | {
      type: 'KEYWORD_RESULT'
      keywordIndex: number
      scanned: number
      rankings: KeywordRankingInterface[]
    }
  | { type: 'KEYWORD_ERROR'; keywordIndex: number; message: string }
  | ({ type: 'SITE_STATUS' } & SiteHealthInterface)
  | { type: 'VERIFICATION_REQUIRED' }
  | { type: 'VERIFICATION_RESOLVED' }
  | { type: 'FINISHED'; isCancelled: boolean }
  | { type: 'ERROR'; message: string }
  | { type: 'DISCONNECTED' }

// ─── Group domain + keyword ─────────────────────────────────────────────────

/** Dữ liệu tạo / sửa group — schema `rankGroupDraftSchema` của @check-top/shared. */
export type RankGroupDraftInterface = RankGroupDraft

/** Bộ domain + keyword lưu lại để dùng cho các lần check sau. */
export type RankGroupInterface = RankGroup

/** Body PUT /rank-groups/:id — gửi field nào sửa field đó. */
export type RankGroupPatchInterface = RankGroupUpdateBody

/** State điều hướng sang trang kiểm tra kèm group cần nạp sẵn ("Dùng để kiểm tra"). */
export interface RankCheckerLocationStateInterface {
  groupId: string
}

// ─── Lịch sử (API) ──────────────────────────────────────────────────────────

/** 1 dòng kết quả gửi lên / nhận về từ API. */
export type RankResultDto = RankResult

/** Body POST /rank-runs — schema `createRankRunSchema` của @check-top/shared. */
export type CreateRankRunDto = CreateRankRunBody

export interface RankRunSummaryModel {
  id: string
  createdAt: Date
  depth: number
  hl: string
  gl: string
  isCancelled: boolean
  keywordCount: number
  domainCount: number
  rankedPairs: number
  top10Pairs: number
  averagePosition: number | null
  /** Người chạy lượt — `null` ở chế độ mock */
  owner: Owner | null
}

export interface RankRunDetailModel extends RankRunSummaryModel {
  rows: RankRowInterface[]
  siteHealth: SiteHealthInterface[]
}

// ─── Phân tích ──────────────────────────────────────────────────────────────

export interface RankSummaryInterface {
  checkedKeywords: number
  domains: number
  rankedPairs: number
  top10Pairs: number
  keywordsWithTop10: number
  averagePosition: number | null
}

export interface KeywordRankStatInterface {
  keyword: string
  counts: Record<KeywordSeriesEnumType, number>
  rankedDomains: number
}

export interface DomainRankStatInterface {
  domain: string
  rankedKeywords: number
  top10Keywords: number
  averagePosition: number | null
  /** Số keyword lọt top theo nhóm vị trí */
  counts: Record<KeywordSeriesEnumType, number>
  /** Click ước tính / 100 lượt tìm mỗi keyword (tổng theo CTR vị trí) */
  estimatedClicks: number
}

export interface RankMatrixInterface {
  keywords: string[]
  domains: string[]
  /** `getMatrixKey(keyword, domain)` → vị trí; thiếu key = chưa kiểm tra */
  positions: Map<string, number | null>
}
