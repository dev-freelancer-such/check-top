import type { ReactElement } from 'react'

import { ChartLegend, type ChartSeriesInterface } from './chart-legend'

import { TONE_CLASSES } from '@/lib/tone'
import { cn } from '@/lib/utils'

interface BarChartDatumInterface<TKey extends string = string> {
  id: string
  label: string
  values: Record<TKey, number>
}

interface BarChartPropsInterface<TKey extends string> {
  series: readonly ChartSeriesInterface<TKey>[]
  data: readonly BarChartDatumInterface<TKey>[]
  ariaLabel: string
  className?: string
}

/** px — chiều cao vùng vẽ */
const CHART_HEIGHT_PX = 220
/** Từ số cột trở lên thì thu hẹp khoảng cách (giống Reports). */
const DENSE_BAR_COUNT = 12
/** Chừa chỗ cho số tổng trên đầu cột. */
const VALUE_LABEL_SPACE_PX = 22

function getBarTotal<TKey extends string>(
  datum: BarChartDatumInterface<TKey>,
  series: readonly ChartSeriesInterface<TKey>[],
): number {
  return series.reduce((total, item) => total + datum.values[item.key], 0)
}

/** Biểu đồ cột chồng — cột bo góc trên, số tổng trên đầu, nhãn dưới trục. */
function BarChart<TKey extends string>({
  series,
  data,
  ariaLabel,
  className,
}: BarChartPropsInterface<TKey>): ReactElement {
  const height = CHART_HEIGHT_PX
  const maxValue = Math.max(
    1,
    ...data.map((datum) => getBarTotal(datum, series)),
  )
  const plotHeight = height - VALUE_LABEL_SPACE_PX
  const toPixels = (value: number): number => (value / maxValue) * plotHeight
  const gapClassName = data.length >= DENSE_BAR_COUNT ? 'gap-2' : 'gap-[26px]'

  if (data.length === 0) {
    return (
      <div
        className={cn(
          'grid place-items-center fs-13 text-muted-foreground',
          className,
        )}
        style={{ height }}
      >
        Chưa có dữ liệu
      </div>
    )
  }

  return (
    <div className={className}>
      <ul
        aria-label={ariaLabel}
        className={cn(
          'flex items-end border-b border-border px-2.5',
          gapClassName,
        )}
        style={{ height }}
      >
        {data.map((datum) => {
          const total = getBarTotal(datum, series)
          return (
            <li
              key={datum.id}
              className="flex min-w-0 flex-1 flex-col items-center gap-1.5"
            >
              <span className="fs-12 font-semibold">{total}</span>
              <div className="flex w-full max-w-12 flex-col-reverse overflow-hidden rounded-t-md">
                {series.map((item) => (
                  <span
                    key={item.key}
                    className={cn('w-full', TONE_CLASSES[item.tone].solid)}
                    style={{ height: toPixels(datum.values[item.key]) }}
                  />
                ))}
              </div>
              <span className="sr-only">
                {datum.label}:{' '}
                {series
                  .map((item) => `${item.label} ${datum.values[item.key]}`)
                  .join(', ')}
              </span>
            </li>
          )
        })}
      </ul>
      <div aria-hidden className={cn('flex px-2.5 pt-2', gapClassName)}>
        {data.map((datum) => (
          <span
            key={datum.id}
            title={datum.label}
            className="min-w-0 flex-1 truncate text-center fs-12 text-muted-foreground"
          >
            {datum.label}
          </span>
        ))}
      </div>
      <ChartLegend series={series} className="mt-3.5" />
    </div>
  )
}

export { BarChart }
