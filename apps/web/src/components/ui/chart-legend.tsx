import type { ReactElement } from 'react'

import { Chip } from './chip'

import { type ToneEnumType } from '@/lib/tone'
import { cn } from '@/lib/utils'

export interface ChartSeriesInterface<TKey extends string = string> {
  key: TKey
  label: string
  tone: ToneEnumType
}

interface ChartLegendPropsInterface {
  series: readonly ChartSeriesInterface[]
  className?: string
}

/** Chú thích chart — chip có chấm màu (Reports: Headcount · Joiners). */
function ChartLegend({
  series,
  className,
}: ChartLegendPropsInterface): ReactElement {
  return (
    <div className={cn('flex flex-wrap gap-2.5', className)}>
      {series.map((item) => (
        <Chip key={item.key} tone={item.tone} hasDot>
          {item.label}
        </Chip>
      ))}
    </div>
  )
}

export { ChartLegend }
