const DATE_FORMATTER = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

const TIME_FORMATTER = new Intl.DateTimeFormat('vi-VN', {
  hour: '2-digit',
  minute: '2-digit',
})

/** "11/12/2026 · 11:24" */
export function formatDateTime(date: Date): string {
  return `${DATE_FORMATTER.format(date)} · ${TIME_FORMATTER.format(date)}`
}

/** Vị trí trung bình "#4.2"; không có → "—". */
export function formatAveragePosition(averagePosition: number | null): string {
  return averagePosition === null ? '—' : `#${averagePosition.toFixed(1)}`
}
