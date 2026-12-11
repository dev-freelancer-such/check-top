/** Type guard dùng chung khi đọc dữ liệu không đáng tin (API, localStorage, extension). */

export function isRecord(input: unknown): input is Record<string, unknown> {
  return typeof input === 'object' && input !== null
}

export function isStringArray(input: unknown): input is string[] {
  return Array.isArray(input) && input.every((item) => typeof item === 'string')
}

/** Số nguyên ≥ 0 */
export function isCount(input: unknown): input is number {
  return typeof input === 'number' && Number.isInteger(input) && input >= 0
}
