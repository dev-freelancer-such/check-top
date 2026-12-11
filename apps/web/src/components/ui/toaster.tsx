import { useEffect, useRef, useState, type ReactElement } from 'react'

import { Toast } from './toast'

import { subscribeNotify, type NotifyOptionsInterface } from '@/lib/notify'

/** Thời gian mỗi toast hiển thị. */
const TOAST_DURATION_MS = 5000
/** Số toast tối đa hiện cùng lúc. */
const MAX_VISIBLE_TOASTS = 3

interface ToastItemInterface extends NotifyOptionsInterface {
  id: number
}

/** Stack toast góc dưới giữa — nhận mọi thông báo gửi qua `notify()`. */
function Toaster(): ReactElement {
  const [toasts, setToasts] = useState<ToastItemInterface[]>([])
  const nextIdRef = useRef(1)

  useEffect(() => {
    const timers = new Set<number>()
    const unsubscribe = subscribeNotify((options) => {
      const id = nextIdRef.current++
      setToasts((current) => [
        ...current.slice(-(MAX_VISIBLE_TOASTS - 1)),
        { ...options, id },
      ])
      const timer = window.setTimeout(() => {
        timers.delete(timer)
        setToasts((current) => current.filter((toast) => toast.id !== id))
      }, TOAST_DURATION_MS)
      timers.add(timer)
    })
    return () => {
      unsubscribe()
      timers.forEach((timer) => window.clearTimeout(timer))
    }
  }, [])

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-6 left-1/2 z-[60] flex -translate-x-1/2 flex-col gap-2.5"
    >
      {toasts.map((toast) => (
        <Toast
          key={toast.id}
          className="pointer-events-auto animate-in fade-in-0 slide-in-from-bottom-2"
          tone={toast.tone}
          message={toast.message}
        />
      ))}
    </div>
  )
}

export { Toaster }
