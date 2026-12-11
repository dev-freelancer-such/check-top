/**
 * Dữ liệu lưu trên trình duyệt (localStorage) gắn theo user đang đăng nhập →
 * 2 tài khoản dùng chung 1 máy không thấy dữ liệu của nhau.
 * `AuthProvider` cập nhật scope mỗi khi đăng nhập / đăng xuất.
 */
let currentUserId: string | null = null

export function setStorageUserScope(userId: string | null): void {
  currentUserId = userId
}

/** `check-top.xxx.v1` → `check-top.xxx.v1:<userId>` */
export function getUserScopedKey(baseKey: string): string {
  return `${baseKey}:${currentUserId ?? 'anonymous'}`
}
