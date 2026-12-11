import { z } from 'zod'

/** Hostname hợp lệ sau chuẩn hoá: chữ thường, có ít nhất 1 dấu chấm. */
export const DOMAIN_PATTERN = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/
const URL_SCHEME_PATTERN = /^[a-z][a-z0-9+.-]*:\/\//

/**
 * Chuẩn hoá 1 dòng người dùng nhập thành domain — dùng chung web (ô nhập) và api.
 * "https://www.Example.com/path" → "example.com"; không hợp lệ → `null`.
 */
export function normalizeDomain(rawDomain: string): string | null {
  const trimmed = rawDomain.trim().toLowerCase()
  if (!trimmed) return null
  const withScheme = URL_SCHEME_PATTERN.test(trimmed)
    ? trimmed
    : `http://${trimmed}`
  try {
    const host = new URL(withScheme).hostname
      .replace(/^www\./, '')
      .replace(/\.$/, '')
    return DOMAIN_PATTERN.test(host) ? host : null
  } catch {
    return null
  }
}

export const DOMAIN_VALIDATION_MESSAGES = {
  invalid: 'Domain không hợp lệ',
} as const

/** 1 domain: nhận URL / domain bất kỳ, trả domain đã chuẩn hoá. */
export const domainSchema = z.string().transform((raw, ctx) => {
  const domain = normalizeDomain(raw)
  if (domain) return domain
  ctx.addIssue({
    code: 'custom',
    message: `${DOMAIN_VALIDATION_MESSAGES.invalid}: ${raw.slice(0, 100)}`,
  })
  return z.NEVER
})
