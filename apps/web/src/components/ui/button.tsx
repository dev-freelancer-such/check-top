import { cva, type VariantProps } from 'class-variance-authority'
import { Loader2 } from 'lucide-react'
import type * as React from 'react'

import { cn } from '@/lib/utils'

/**
 * Vệt sáng chéo lướt qua nút khi hover (dải trắng mờ dưới chữ, chạy trái → phải).
 * Chỉ dùng cho nút nền đậm — nền sáng thì vệt trắng không thấy.
 */
const SHINE_CLASS_NAME = [
  'before:pointer-events-none before:absolute before:inset-y-0 before:-left-3/4 before:-z-10 before:w-1/2',
  'before:-skew-x-12 before:bg-gradient-to-r before:from-transparent before:via-white/35 before:to-transparent',
  'before:transition-transform before:duration-700 before:ease-out hover:before:translate-x-[400%]',
  'motion-reduce:before:hidden',
].join(' ')

/** Button — Forest spec. Màu lấy từ CSS vars trong src/index.css. */
const buttonVariants = cva(
  [
    'relative isolate inline-flex items-center justify-center gap-2 overflow-hidden whitespace-nowrap',
    'rounded-input border border-transparent fs-13.5 font-semibold select-none',
    'transition-[background-color,color,box-shadow,transform,filter] duration-200 ease-out',
    // Phóng nhẹ khi hover, nhấn thì lún xuống
    'hover:scale-[1.03] active:scale-[0.97] motion-reduce:transform-none',
    'focus-visible:outline-none focus-visible:shadow-focus',
    'disabled:pointer-events-none disabled:opacity-45 data-[loading=true]:opacity-100',
    '[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  ].join(' '),
  {
    variants: {
      variant: {
        default: `bg-primary text-primary-foreground shadow-btn-primary hover:bg-primary-hover active:bg-primary-hover ${SHINE_CLASS_NAME}`,
        secondary:
          'border-border bg-surface text-foreground hover:bg-surface-muted active:bg-[var(--color-active)] [&:disabled:not([data-loading])]:text-text-disabled disabled:opacity-100',
        destructive: `bg-danger text-danger-foreground hover:bg-danger-hover active:bg-danger-active ${SHINE_CLASS_NAME}`,
        'destructive-soft': 'bg-danger-soft text-danger hover:brightness-95',
        ghost:
          'bg-transparent text-text-secondary hover:bg-surface-muted active:bg-[var(--color-active)] [&:disabled:not([data-loading])]:text-text-disabled disabled:opacity-100',
        soft: 'bg-primary-soft text-primary hover:brightness-95',
      },
      size: {
        default: 'h-[38px] px-4',
        xs: 'h-7 rounded-chip px-2.5 fs-12',
        sm: 'h-8 rounded-[9px] px-3 fs-12.5',
        lg: 'h-12 rounded-xl px-5 fs-15',
        icon: 'size-[34px] rounded-[9px] px-0',
        'icon-sm': 'size-8 rounded-chip px-0',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

interface ButtonProps
  extends
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  loading?: boolean
  loadingText?: React.ReactNode
  leftIcon?: React.ReactNode
}

function Button({
  className,
  variant,
  size,
  loading,
  loadingText,
  leftIcon,
  disabled,
  children,
  type = 'button',
  ...props
}: ButtonProps): React.ReactElement {
  return (
    <button
      className={cn(buttonVariants({ variant, size }), className)}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      data-loading={loading || undefined}
      {...props}
    >
      {loading ? <Loader2 aria-hidden className="animate-spin" /> : leftIcon}
      {loading ? (loadingText ?? children) : children}
    </button>
  )
}

export { Button, buttonVariants }
