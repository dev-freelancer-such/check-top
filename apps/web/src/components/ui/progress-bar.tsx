import type { ReactElement } from 'react'

import { TONE_CLASSES, type ToneEnumType } from '@/lib/tone'
import { cn } from '@/lib/utils'

interface ProgressBarPropsInterface {
  /** 0 – 100 */
  percent: number
  tone?: ToneEnumType
  /** px */
  height?: number
  ariaLabel: string
  className?: string
}

/** Thanh tiến độ tròn trên track cream (headcount, balances, payroll steps). */
function ProgressBar({
  percent,
  tone = 'primary',
  height = 8,
  ariaLabel,
  className,
}: ProgressBarPropsInterface): ReactElement {
  const clamped = Math.max(0, Math.min(100, percent))
  return (
    <div
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn('overflow-hidden rounded-full bg-surface-muted', className)}
      style={{ height }}
    >
      <div
        className={cn(
          'h-full rounded-full opacity-85',
          TONE_CLASSES[tone].solid,
        )}
        style={{ width: `${clamped}%` }}
      />
    </div>
  )
}

export { ProgressBar }
