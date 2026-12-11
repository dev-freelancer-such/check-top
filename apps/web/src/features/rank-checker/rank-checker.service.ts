import { normalizeDomain } from '@check-top/shared'

import {
  CSV_HEADERS,
  RankRowStatusEnum,
  SEARCH_LOCALES,
  SITE_STATUS_META,
  SiteStatusEnum,
} from './rank-checker.constants'
import type {
  RankCheckSetInterface,
  RankGroupInterface,
  RankRowInterface,
  SiteHealthInterface,
} from './rank-checker.types'

import type { SelectOption } from '@/components/ui'

// ─── Nhập liệu ──────────────────────────────────────────────────────────────

/**
 * Domain cách nhau bởi xuống dòng, dấu phẩy, chấm phẩy hoặc khoảng trắng.
 * Chuẩn hoá bằng `normalizeDomain` của @check-top/shared — cùng luật API dùng để validate.
 */
export function parseDomains(rawText: string): {
  domains: string[]
  invalidEntries: string[]
} {
  const domains = new Set<string>()
  const invalidEntries: string[] = []
  for (const entry of rawText.split(/[\s,;]+/)) {
    if (!entry) continue
    const domain = normalizeDomain(entry)
    if (domain) domains.add(domain)
    else invalidEntries.push(entry)
  }
  return { domains: [...domains], invalidEntries }
}

/** Mỗi dòng một keyword; bỏ dòng trống và trùng (không phân biệt hoa thường). */
export function parseKeywords(rawText: string): string[] {
  const seen = new Set<string>()
  const keywords: string[] = []
  for (const line of rawText.split(/\r?\n/)) {
    const keyword = line.trim().replace(/\s+/g, ' ')
    const key = keyword.toLowerCase()
    if (!keyword || seen.has(key)) continue
    seen.add(key)
    keywords.push(keyword)
  }
  return keywords
}

export function isSameList(
  first: readonly string[],
  second: readonly string[],
): boolean {
  return (
    first.length === second.length &&
    first.every((item, index) => item === second[index])
  )
}

// ─── Bộ check ───────────────────────────────────────────────────────────────

/** Gộp nhiều bộ thành danh sách keyword/domain duy nhất (keyword không phân biệt hoa thường). */
export function mergeCheckSets(sets: readonly RankCheckSetInterface[]): {
  keywords: string[]
  domains: string[]
} {
  const keywordByKey = new Map<string, string>()
  const domains = new Set<string>()
  for (const set of sets) {
    for (const keyword of set.keywords) {
      const key = keyword.toLowerCase()
      if (!keywordByKey.has(key)) keywordByKey.set(key, keyword)
    }
    for (const domain of set.domains) domains.add(domain)
  }
  return { keywords: [...keywordByKey.values()], domains: [...domains] }
}

/** keyword (lowercase) → các domain cần dò cho keyword đó. */
function getDomainsByKeyword(
  sets: readonly RankCheckSetInterface[],
): Map<string, Set<string>> {
  const domainsByKeyword = new Map<string, Set<string>>()
  for (const set of sets) {
    for (const keyword of set.keywords) {
      const key = keyword.toLowerCase()
      const keywordDomains = domainsByKeyword.get(key) ?? new Set<string>()
      for (const domain of set.domains) keywordDomains.add(domain)
      domainsByKeyword.set(key, keywordDomains)
    }
  }
  return domainsByKeyword
}

/** Số dòng kết quả (cặp keyword–domain không trùng) của nhiều bộ. */
export function countCheckPairs(
  sets: readonly RankCheckSetInterface[],
): number {
  let total = 0
  for (const domains of getDomainsByKeyword(sets).values()) {
    total += domains.size
  }
  return total
}

export function createPendingRows(
  keywords: readonly string[],
  domains: readonly string[],
  sets?: readonly RankCheckSetInterface[],
): RankRowInterface[] {
  const domainsByKeyword = sets ? getDomainsByKeyword(sets) : null
  return keywords.flatMap((keyword, keywordIndex) =>
    domains
      .filter(
        (domain) =>
          !domainsByKeyword ||
          domainsByKeyword.get(keyword.toLowerCase())?.has(domain),
      )
      .map((domain) => ({
        id: `${keywordIndex}::${domain}`,
        keyword,
        keywordIndex,
        domain,
        position: null,
        url: null,
        status: RankRowStatusEnum.PENDING,
      })),
  )
}

export function toGroupOptions(
  groups: readonly RankGroupInterface[],
): SelectOption<string>[] {
  return groups.map((group) => ({
    value: group.id,
    label: group.name,
    description: `${group.domains.length} domain · ${group.keywords.length} keyword`,
  }))
}

/** "vn" → "Việt Nam (vi)"; không biết → mã viết hoa. */
export function getSearchLocaleLabel(gl: string): string {
  return (
    SEARCH_LOCALES.find((locale) => locale.gl === gl)?.label ?? gl.toUpperCase()
  )
}

// ─── Tình trạng site ────────────────────────────────────────────────────────

export function isSiteHealthy(health: SiteHealthInterface): boolean {
  return health.status === SiteStatusEnum.OK
}

/** Domain có vấn đề lên trước, rồi theo tên. */
export function sortSiteHealth(
  items: readonly SiteHealthInterface[],
): SiteHealthInterface[] {
  return [...items].sort(
    (first, second) =>
      Number(isSiteHealthy(first)) - Number(isSiteHealthy(second)) ||
      first.domain.localeCompare(second.domain),
  )
}

// ─── Xuất CSV ───────────────────────────────────────────────────────────────

function escapeCsvCell(cellValue: string): string {
  return /[",\r\n]/.test(cellValue)
    ? `"${cellValue.replace(/"/g, '""')}"`
    : cellValue
}

export function buildRankCsv(
  rows: readonly RankRowInterface[],
  depth: number,
  checkedAt: Date,
  siteHealth: readonly SiteHealthInterface[] = [],
): string {
  const checkedAtText = checkedAt.toLocaleString('vi-VN')
  const healthByDomain = new Map(
    siteHealth.map((health) => [health.domain, health]),
  )
  const lines = [
    CSV_HEADERS.join(','),
    ...rows.map((row) => {
      const health = healthByDomain.get(row.domain)
      return [
        row.keyword,
        row.domain,
        row.position === null ? `>${depth}` : String(row.position),
        row.url ?? '',
        `Top ${depth}`,
        checkedAtText,
        health ? SITE_STATUS_META[health.status].label : '',
        health?.message ?? '',
      ]
        .map(escapeCsvCell)
        .join(',')
    }),
  ]
  return lines.join('\r\n')
}

/** BOM để Excel đọc đúng tiếng Việt (UTF-8). */
export function downloadCsv(csvContent: string, fileName: string): void {
  const blob = new Blob(['﻿', csvContent], {
    type: 'text/csv;charset=utf-8',
  })
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = fileName
  link.click()
  URL.revokeObjectURL(objectUrl)
}
