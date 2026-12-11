import type * as React from 'react'

import { TONE_CLASSES } from '@/lib/tone'
import { cn } from '@/lib/utils'

interface AvatarPropsInterface {
  /** Họ tên đầy đủ — dùng để lấy initials và aria-label */
  name: string
  size?: number
  className?: string
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/)
  const first = parts[0]?.[0] ?? ''
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : ''
  return (first + last).toUpperCase()
}

/** Avatar — vòng tròn tint, initials Fraunces (4-system .av). */
function Avatar({
  name,
  size = 38,
  className,
}: AvatarPropsInterface): React.ReactElement {
  return (
    <span
      role="img"
      aria-label={name}
      className={cn(
        'inline-grid flex-none place-items-center rounded-full border border-black/[0.04] font-serif font-semibold',
        TONE_CLASSES.primary.soft,
        className,
      )}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.37) }}
    >
      {getInitials(name)}
    </span>
  )
}

export { Avatar }
