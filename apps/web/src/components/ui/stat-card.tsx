import type { ReactElement, ReactNode } from 'react'

import { Card } from './card'

import { TONE_CLASSES, type ToneEnumType } from '@/lib/tone'
import { cn } from '@/lib/utils'

interface StatCardPropsInterface {
  label: string
  value: ReactNode
  icon: ReactNode
  tone: ToneEnumType
}

/** KPI card — icon tile + caption, số Fraunces 34. */
function StatCard({
  label,
  value,
  icon,
  tone,
}: StatCardPropsInterface): ReactElement {
  return (
    <Card className="p-5">
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className={cn(
            'grid size-9 flex-none place-items-center rounded-[10px] [&_svg]:size-[18px]',
            TONE_CLASSES[tone].soft,
          )}
        >
          {icon}
        </span>
        <span className="text-caption uppercase fs-10.5 text-muted-foreground">
          {label}
        </span>
      </div>
      <div className="mt-[18px] font-serif fs-34 font-medium leading-none tracking-[-0.01em]">
        {value}
      </div>
    </Card>
  )
}

export { StatCard }
