import type * as React from 'react'

import { TONE_CLASSES, type ToneEnumType } from '@/lib/tone'
import { cn } from '@/lib/utils'

interface ChipPropsInterface extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: ToneEnumType
  /** Chấm màu trước label (status chip) */
  hasDot?: boolean
  size?: 'sm' | 'default'
}

/** Status & tag chip — pill 26px, tint background (4-system §05). */
function Chip({
  tone = 'neutral',
  hasDot = false,
  size = 'default',
  className,
  children,
  ...props
}: ChipPropsInterface): React.ReactElement {
  const toneClasses = TONE_CLASSES[tone]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-semibold',
        size === 'sm' ? 'h-[22px] px-2 fs-11' : 'h-[26px] px-2.5 fs-12',
        toneClasses.soft,
        className,
      )}
      {...props}
    >
      {hasDot ? (
        <span
          aria-hidden
          className={cn('size-[7px] flex-none rounded-full', toneClasses.solid)}
        />
      ) : null}
      {children}
    </span>
  )
}

export { Chip }
