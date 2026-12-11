import { Sparkle } from 'lucide-react'
import type * as React from 'react'

import { cn } from '@/lib/utils'

interface EmptyStatePropsInterface {
  icon: React.ReactNode
  title: string
  description?: React.ReactNode
  actions?: React.ReactNode
  className?: string
}

/** Empty / error / success state block (4-system/02-States). */
function EmptyState({
  icon,
  title,
  description,
  actions,
  className,
}: EmptyStatePropsInterface): React.ReactElement {
  return (
    <div
      className={cn(
        'flex flex-col items-center px-6 py-12 text-center',
        className,
      )}
    >
      <div className="relative grid size-[100px] place-items-center rounded-full border border-dashed border-border bg-surface-muted text-primary [&_svg]:size-9">
        {icon}
        <Sparkle
          aria-hidden
          className="absolute right-2 top-3 !size-4 fill-warning/60 text-warning"
        />
      </div>
      <h3 className="mt-6 font-serif fs-22 font-medium tracking-[-0.01em]">
        {title}
      </h3>
      {description ? (
        <p className="mt-1 fs-14 text-muted-foreground">{description}</p>
      ) : null}
      {actions ? (
        <div className="mt-4 flex items-center gap-2">{actions}</div>
      ) : null}
    </div>
  )
}

export { EmptyState }
