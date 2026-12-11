/** Base URL backend, không có "/" cuối; rỗng = chưa cấu hình (dùng mock). */
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '')
  .trim()
  .replace(/\/+$/, '')

export const IS_MOCK_API = API_BASE_URL === ''
