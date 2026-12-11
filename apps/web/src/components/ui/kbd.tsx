import type * as React from 'react'

import { cn } from '@/lib/utils'

/** Keyboard hint — ⌘K, Esc, A / D. */
function Kbd({
  className,
  ...props
}: React.HTMLAttributes<HTMLElement>): React.ReactElement {
  return (
    <kbd
      className={cn(
        'inline-flex items-center rounded-md border border-b-2 border-border bg-surface-subtle px-1.5 py-px font-sans fs-11 font-semibold text-muted-foreground',
        className,
      )}
      {...props}
    />
  )
}

export { Kbd }
