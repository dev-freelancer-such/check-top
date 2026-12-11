import type { ReactElement } from 'react'

import { getMatrixKey, getPositionBucket } from '../rank-analytics.service'
import { POSITION_BUCKETS } from '../rank-checker.constants'
import type { RankMatrixInterface } from '../rank-checker.types'

import { ChartLegend } from '@/components/ui'
import { TONE_CLASSES, type ToneEnumType } from '@/lib/tone'
import { cn } from '@/lib/utils'

interface RankMatrixPropsInterface {
  matrix: RankMatrixInterface
  className?: string
}

const BUCKET_TONES = new Map(
  POSITION_BUCKETS.map((bucket) => [bucket.key, bucket.tone]),
)

function getCellTone(position: number | null): ToneEnumType {
  return BUCKET_TONES.get(getPositionBucket(position)) ?? 'neutral'
}

const HEADER_CELL_CLASS =
  'border-b border-border bg-surface-subtle px-2 py-2.5 fs-11 font-semibold uppercase tracking-[0.06em] text-muted-foreground'

/** Heatmap keyword × domain — mỗi ô là vị trí, tô màu theo nhóm vị trí. */
function RankMatrix({
  matrix,
  className,
}: RankMatrixPropsInterface): ReactElement {
  const { keywords, domains, positions } = matrix
  return (
    <div className={className}>
      <div className="overflow-x-auto rounded-input border border-border">
        <table className="w-full border-collapse fs-13">
          <thead>
            <tr>
              <th
                scope="col"
                className={cn(
                  HEADER_CELL_CLASS,
                  'sticky left-0 z-10 min-w-[180px] px-3.5 text-left',
                )}
              >
                Keyword
              </th>
              {domains.map((domain) => (
                <th
                  key={domain}
                  scope="col"
                  title={domain}
                  className={cn(
                    HEADER_CELL_CLASS,
                    'max-w-[120px] truncate text-center normal-case tracking-normal',
                  )}
                >
                  {domain}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {keywords.map((keyword) => (
              <tr key={keyword} className="hover:[&>td]:bg-surface-hover">
                <th
                  scope="row"
                  title={keyword}
                  className="sticky left-0 z-10 max-w-[240px] truncate border-b border-border-subtle bg-card px-3.5 py-1.5 text-left font-medium"
                >
                  {keyword}
                </th>
                {domains.map((domain) => {
                  const key = getMatrixKey(keyword, domain)
                  if (!positions.has(key)) {
                    return (
                      <td
                        key={domain}
                        className="border-b border-border-subtle px-2 py-1.5 text-center text-muted-foreground"
                      >
                        <span className="sr-only">Chưa kiểm tra</span>
                        <span aria-hidden>·</span>
                      </td>
                    )
                  }
                  const position = positions.get(key) ?? null
                  return (
                    <td
                      key={domain}
                      className="border-b border-border-subtle px-2 py-1.5 text-center"
                    >
                      <span
                        className={cn(
                          'inline-grid h-7 min-w-11 place-items-center rounded-chip px-2 fs-12.5 font-semibold tabular-nums',
                          TONE_CLASSES[getCellTone(position)].soft,
                        )}
                      >
                        {position === null ? (
                          <>
                            <span aria-hidden>—</span>
                            <span className="sr-only">Ngoài top</span>
                          </>
                        ) : (
                          `#${String(position)}`
                        )}
                      </span>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ChartLegend series={POSITION_BUCKETS} className="mt-3.5" />
    </div>
  )
}

export { RankMatrix }
