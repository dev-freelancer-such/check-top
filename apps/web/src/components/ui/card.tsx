import type * as React from 'react'

import { cn } from '@/lib/utils'

/** Card — warm white, r14, e1 (4-system §08). */
function Card({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>): React.ReactElement {
  return (
    <div
      className={cn(
        'rounded-card border border-border bg-card text-card-foreground shadow-e1',
        className,
      )}
      {...props}
    />
  )
}

/** H2 · Card title — Fraunces 500 20/26. */
function CardTitle({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>): React.ReactElement {
  return (
    <h2 className={cn('font-serif text-h2 font-medium', className)} {...props}>
      {children}
    </h2>
  )
}

function CardDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>): React.ReactElement {
  return (
    <p
      className={cn('mt-0.5 fs-12.5 text-muted-foreground', className)}
      {...props}
    />
  )
}

export { Card, CardDescription, CardTitle }
