import { AlertTriangle, CheckCircle2, Info } from 'lucide-react'
import type * as React from 'react'

import type { NotifyToneType } from '@/lib/notify'
import { cn } from '@/lib/utils'

interface ToastPropsInterface {
  tone?: NotifyToneType
  message: React.ReactNode
  className?: string
}

const TONE_ICONS = {
  success: { Icon: CheckCircle2, className: 'text-inverse-success' },
  danger: { Icon: AlertTriangle, className: 'text-inverse-danger' },
  info: { Icon: Info, className: 'text-inverse-action' },
} as const

/** Toast — charcoal pill (4-system §06). */
function Toast({
  tone = 'success',
  message,
  className,
}: ToastPropsInterface): React.ReactElement {
  const { Icon, className: iconClassName } = TONE_ICONS[tone]
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn(
        'flex w-[min(360px,calc(100vw-32px))] items-center gap-2.5 rounded-xl bg-inverse px-3.5 py-3 fs-13 text-inverse-foreground shadow-e2',
        className,
      )}
    >
      <Icon
        aria-hidden
        className={cn('size-[17px] flex-none', iconClassName)}
      />
      <span className="min-w-0 flex-1">{message}</span>
    </div>
  )
}

export { Toast }
