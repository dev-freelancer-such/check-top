/** D1/SQLite không có kiểu mảng → lưu `string[]` dạng JSON text. */
export function toJsonList(items: readonly string[]): string {
  return JSON.stringify(items)
}

export function fromJsonList(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : []
  } catch {
    return []
  }
}
