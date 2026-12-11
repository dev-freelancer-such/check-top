import { playChime } from './sound'

/**
 * Thông báo toàn app — gọi được ở mọi nơi (component, hook, axios interceptor).
 * `<Toaster />` đăng ký nhận và hiển thị; `sound: true` kêu chuông.
 */

export type NotifyToneType = 'success' | 'danger' | 'info'

export interface NotifyOptionsInterface {
  message: string
  tone?: NotifyToneType
  /** Kêu chuông (xoá / sửa / lưu / quét xong) */
  sound?: boolean
}

type NotifyListenerType = (options: NotifyOptionsInterface) => void

const listeners = new Set<NotifyListenerType>()

export function notify(options: NotifyOptionsInterface): void {
  if (options.sound) playChime()
  listeners.forEach((listener) => listener(options))
}

export function subscribeNotify(listener: NotifyListenerType): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
