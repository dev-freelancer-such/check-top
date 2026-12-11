import type { ReactElement, ReactNode } from 'react'

import { TONE_CLASSES, TONE_CSS_COLORS, type ToneEnumType } from '@/lib/tone'
import { cn } from '@/lib/utils'

export interface DonutSegmentInterface {
  key: string
  label: string
  value: number
  tone: ToneEnumType
}

interface DonutChartPropsInterface {
  segments: readonly DonutSegmentInterface[]
  /** px — đường kính */
  size?: number
  /** Nội dung giữa vòng (tổng, nhãn…) */
  centerContent?: ReactNode
  ariaLabel: string
  className?: string
}

/** Donut conic-gradient + chú thích bên phải (HrDashboard · Headcount by Department). */
function DonutChart({
  segments,
  size = 150,
  centerContent,
  ariaLabel,
  className,
}: DonutChartPropsInterface): ReactElement {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0)
  let startPercent = 0
  const gradientStops = segments
    .filter((segment) => segment.value > 0)
    .map((segment) => {
      const endPercent = startPercent + (segment.value / total) * 100
      const stop = `${TONE_CSS_COLORS[segment.tone]} ${startPercent}% ${endPercent}%`
      startPercent = endPercent
      return stop
    })
  const background =
    total > 0
      ? `conic-gradient(${gradientStops.join(', ')})`
      : TONE_CSS_COLORS.neutral

  return (
    <div
      className={cn(
        'flex flex-col items-center gap-5 sm:flex-row sm:gap-7',
        className,
      )}
    >
      <div
        role="img"
        aria-label={`${ariaLabel}: ${segments
          .map((segment) => `${segment.label} ${segment.value}`)
          .join(', ')}`}
        className="grid flex-none place-items-center rounded-full"
        style={{ width: size, height: size, background }}
      >
        <div
          className="grid place-items-center rounded-full bg-card text-center"
          style={{ width: size * 0.56, height: size * 0.56 }}
        >
          {centerContent}
        </div>
      </div>
      <ul className="flex w-full min-w-0 flex-1 flex-col gap-3">
        {segments.map((segment) => (
          <li key={segment.key} className="flex items-center gap-2.5 fs-13">
            <span
              aria-hidden
              className={cn(
                'size-2.5 flex-none rounded-full',
                TONE_CLASSES[segment.tone].solid,
              )}
            />
            <span className="min-w-0 flex-1 truncate">{segment.label}</span>
            <span className="font-semibold">{segment.value}</span>
            <span className="w-11 text-right text-muted-foreground">
              {total > 0 ? Math.round((segment.value / total) * 100) : 0}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export { DonutChart }
