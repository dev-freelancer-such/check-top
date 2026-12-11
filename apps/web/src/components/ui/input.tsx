import type * as React from 'react'

import { cn } from '@/lib/utils'

/** Style chung của ô nhập — lỗi theo `aria-invalid` (do `<FormFieldItem>` gắn). */
const FIELD_CLASS_NAME = cn(
  'w-full rounded-input border border-input bg-surface px-3.5 fs-13.5 text-foreground placeholder:text-muted-foreground',
  'transition-[border-color,box-shadow] hover:border-border-strong',
  'focus-visible:border-primary focus-visible:shadow-halo focus-visible:outline-none',
  'disabled:cursor-not-allowed disabled:bg-surface-muted',
  'aria-[invalid=true]:border-danger aria-[invalid=true]:shadow-[0_0_0_3px_var(--color-danger-soft)]',
)

function Input({
  className,
  type = 'text',
  ...props
}: React.ComponentProps<'input'>): React.ReactElement {
  return (
    <input
      type={type}
      className={cn(FIELD_CLASS_NAME, 'h-10', className)}
      {...props}
    />
  )
}

function Textarea({
  className,
  ...props
}: React.ComponentProps<'textarea'>): React.ReactElement {
  return (
    <textarea
      className={cn(FIELD_CLASS_NAME, 'resize-y py-2.5', className)}
      {...props}
    />
  )
}

export { Input, Textarea }
