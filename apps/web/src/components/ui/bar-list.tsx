import type { ReactElement, ReactNode } from 'react'

import { ProgressBar } from './progress-bar'

import { type ToneEnumType } from '@/lib/tone'
import { cn } from '@/lib/utils'

interface BarListItemInterface {
  id: string
  label: ReactNode
  value: number
  /** Chữ phụ bên phải (vd. "TB #4.2") */
  caption?: ReactNode
  tone?: ToneEnumType
}

interface BarListPropsInterface {
  items: readonly BarListItemInterface[]
  /** Giá trị ứng với 100%; mặc định = giá trị lớn nhất */
  maxValue?: number
  className?: string
}

/** Danh sách thanh ngang xếp hạng — nhãn · thanh tiến độ · số. */
function BarList({
  items,
  maxValue,
  className,
}: BarListPropsInterface): ReactElement {
  const scaleMax = maxValue ?? Math.max(1, ...items.map((item) => item.value))

  if (items.length === 0) {
    return (
      <p
        className={cn(
          'py-6 text-center fs-13 text-muted-foreground',
          className,
        )}
      >
        Chưa có dữ liệu
      </p>
    )
  }

  return (
    <ul className={cn('flex flex-col gap-3.5', className)}>
      {items.map((item) => (
        <li key={item.id} className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2 fs-13">
            <span className="min-w-0 flex-1 truncate font-medium">
              {item.label}
            </span>
            {item.caption ? (
              <span className="fs-12 text-muted-foreground">
                {item.caption}
              </span>
            ) : null}
            <span className="w-8 text-right font-semibold">{item.value}</span>
          </div>
          <ProgressBar
            percent={(item.value / scaleMax) * 100}
            tone={item.tone}
            height={6}
            ariaLabel={`${typeof item.label === 'string' ? item.label : item.id}: ${item.value}`}
          />
        </li>
      ))}
    </ul>
  )
}

export { BarList }
