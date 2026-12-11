import type * as React from 'react'

import { cn } from '@/lib/utils'

interface SegmentedOptionInterface<TValue extends string> {
  value: TValue
  label: React.ReactNode
}

interface SegmentedPropsInterface<TValue extends string> {
  options: readonly SegmentedOptionInterface<TValue>[]
  value: TValue
  onChange: (value: TValue) => void
  /** Nhãn cho screen reader */
  ariaLabel: string
  className?: string
}

/** Segmented control — Week / Month / Year (4-system §04). */
function Segmented<TValue extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className,
}: SegmentedPropsInterface<TValue>): React.ReactElement {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn(
        'inline-flex gap-0.5 rounded-input bg-surface-muted p-[3px]',
        className,
      )}
    >
      {options.map((option) => {
        const isActive = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={isActive}
            onClick={() => onChange(option.value)}
            className={cn(
              'whitespace-nowrap rounded-chip px-3 py-1.5 fs-12.5 font-semibold transition-colors focus-visible:shadow-focus focus-visible:outline-none',
              isActive
                ? 'bg-surface text-foreground shadow-[0_1px_3px_rgba(60,45,25,0.15)]'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

export { Segmented }
