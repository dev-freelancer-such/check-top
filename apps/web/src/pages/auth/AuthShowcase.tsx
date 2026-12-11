import { Bell, Download, Globe, ShieldCheck, Trophy } from 'lucide-react'
import type { ReactElement } from 'react'

import { TONE_CLASSES, type ToneEnumType } from '@/lib/tone'
import { cn } from '@/lib/utils'

/**
 * Minh hoạ sản phẩm trên panel thương hiệu màn auth — dựng bằng HTML/CSS
 * (không dùng ảnh), chỉ để trang trí nên ẩn khỏi screen reader.
 */

const SAMPLE_ROWS: readonly {
  keyword: string
  domain: string
  position: number
  tone: ToneEnumType
}[] = [
  {
    keyword: 'mua laptop cũ',
    domain: 'sentrinov.org',
    position: 1,
    tone: 'success',
  },
  {
    keyword: 'sửa điều hoà tại nhà',
    domain: 'galileolabs.io',
    position: 3,
    tone: 'success',
  },
  {
    keyword: 'laptop gaming giá rẻ',
    domain: 'sentrinov.org',
    position: 8,
    tone: 'primary',
  },
  {
    keyword: 'vệ sinh máy lạnh',
    domain: 'galileolabs.io',
    position: 24,
    tone: 'warning',
  },
]

const MAX_POSITION = 30
/** Độ trễ giữa các dòng khi hiện dần (ms). */
const ROW_STAGGER_MS = 120
/** Mọi chuyển động trang trí tắt khi người dùng bật "giảm chuyển động". */
const NO_MOTION = 'motion-reduce:animate-none'

const FEATURES = [
  { icon: Trophy, label: 'Đếm như SEOquake' },
  { icon: ShieldCheck, label: 'Báo site bị chặn' },
  { icon: Download, label: 'Xuất CSV' },
] as const

function ResultsPreviewCard(): ReactElement {
  return (
    <div className="relative rounded-card border border-white/40 bg-card p-5 text-foreground shadow-[0_30px_60px_-24px_rgba(0,0,0,0.55)] transition-shadow duration-500 group-hover:shadow-[0_40px_70px_-24px_rgba(0,0,0,0.6)]">
      <div className="flex items-center justify-between">
        <div>
          <p className="font-serif fs-16 font-medium">Kết quả</p>
          <p className="fs-11.5 text-muted-foreground">
            Google Việt Nam · Top 100
          </p>
        </div>
        <span
          className={cn(
            'rounded-full px-2.5 py-1 fs-11 font-semibold',
            TONE_CLASSES.success.soft,
          )}
        >
          3/4 lọt top 10
        </span>
      </div>
      <ul className="mt-4 flex flex-col gap-3">
        {SAMPLE_ROWS.map((row, index) => (
          <li
            key={row.keyword}
            className={cn(
              'flex items-center gap-3 rounded-input transition-transform duration-300 hover:translate-x-1 animate-fade-up',
              NO_MOTION,
            )}
            style={{ animationDelay: `${300 + index * ROW_STAGGER_MS}ms` }}
          >
            <div className="min-w-0 flex-1">
              <p className="truncate fs-12.5 font-semibold">{row.keyword}</p>
              <div className="mt-1.5 flex items-center gap-2">
                <span className="w-[92px] truncate fs-11 text-muted-foreground">
                  {row.domain}
                </span>
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-muted">
                  <span
                    className={cn(
                      'block h-full origin-left animate-bar-grow rounded-full',
                      TONE_CLASSES[row.tone].solid,
                      NO_MOTION,
                    )}
                    style={{
                      width: `${Math.max(12, 100 - (row.position / MAX_POSITION) * 100)}%`,
                      animationDelay: `${500 + index * ROW_STAGGER_MS}ms`,
                    }}
                  />
                </span>
              </div>
            </div>
            <span
              className={cn(
                'inline-grid h-7 min-w-11 place-items-center rounded-chip px-2 fs-12 font-semibold tabular-nums transition-transform duration-300 hover:scale-110',
                TONE_CLASSES[row.tone].soft,
              )}
            >
              #{row.position}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function FloatingNotice({
  icon: Icon,
  title,
  caption,
  tone,
  className,
  floatDelayMs,
  iconClassName,
  hasLiveDot = false,
}: {
  icon: typeof Bell
  title: string
  caption: string
  tone: ToneEnumType
  /** Vị trí + góc nghiêng (khung ngoài) */
  className?: string
  /** Lệch nhịp nhún giữa các thẻ cho tự nhiên */
  floatDelayMs: number
  iconClassName?: string
  /** Chấm "đang hoạt động" nhấp nháy */
  hasLiveDot?: boolean
}): ReactElement {
  return (
    // Khung ngoài giữ vị trí + góc nghiêng; khung trong nhún (2 transform không đè nhau)
    <div className={cn('absolute', className)}>
      <div
        className={cn(
          'flex animate-float-slow items-center gap-2.5 rounded-xl border border-white/40 bg-card px-3.5 py-2.5 text-foreground shadow-[0_18px_40px_-16px_rgba(0,0,0,0.5)] transition-transform duration-300 hover:scale-105',
          NO_MOTION,
        )}
        style={{ animationDelay: `${floatDelayMs}ms` }}
      >
        <span
          className={cn(
            'relative grid size-8 flex-none place-items-center rounded-[9px]',
            TONE_CLASSES[tone].soft,
          )}
        >
          <Icon className={cn('size-4', iconClassName)} />
          {hasLiveDot ? (
            <span className="absolute -right-0.5 -top-0.5 flex size-2.5">
              <span
                className={cn(
                  'absolute inline-flex size-full animate-ping rounded-full opacity-70',
                  TONE_CLASSES[tone].solid,
                  NO_MOTION,
                )}
              />
              <span
                className={cn(
                  'relative inline-flex size-2.5 rounded-full ring-2 ring-card',
                  TONE_CLASSES[tone].solid,
                )}
              />
            </span>
          ) : null}
        </span>
        <div>
          <p className="whitespace-nowrap fs-12 font-semibold">{title}</p>
          <p className="whitespace-nowrap fs-11 text-muted-foreground">
            {caption}
          </p>
        </div>
      </div>
    </div>
  )
}

function AuthShowcase(): ReactElement {
  return (
    <div aria-hidden className="relative mt-auto select-none pt-10">
      <div className="group relative mx-auto max-w-[380px] pb-10 pt-8">
        {/* Quầng sáng sau thẻ — thở nhẹ */}
        <div
          className={cn(
            'absolute -inset-8 animate-pulse rounded-full bg-[radial-gradient(closest-side,rgba(255,255,255,0.22),transparent)] [animation-duration:5s]',
            NO_MOTION,
          )}
        />
        {/* Nghiêng ở khung ngoài, nhún ở khung trong; hover → thẳng lại + nhấc lên */}
        <div className="relative -rotate-2 transition-transform duration-500 group-hover:-translate-y-1 group-hover:rotate-0">
          <div className={cn('animate-float', NO_MOTION)}>
            <ResultsPreviewCard />
          </div>
        </div>
        <FloatingNotice
          icon={Bell}
          title="Đã quét xong 12 keyword"
          caption="8 cặp lọt top · vừa xong"
          tone="primary"
          className="-right-6 top-0 rotate-3"
          floatDelayMs={-2000}
          iconClassName={cn('origin-top animate-ring', NO_MOTION)}
        />
        <FloatingNotice
          icon={Globe}
          title="sentrinov.org"
          caption="Hoạt động · HTTP 200"
          tone="success"
          className="-left-6 bottom-0 -rotate-2"
          floatDelayMs={-5000}
          hasLiveDot
        />
      </div>
      <ul className="mt-6 flex flex-wrap justify-center gap-2">
        {FEATURES.map(({ icon: Icon, label }, index) => (
          <li
            key={label}
            className={cn(
              'flex animate-fade-up items-center gap-1.5 rounded-full border border-white/25 bg-white/[0.12] px-3 py-1.5 fs-12 text-white/90 transition-[transform,background-color] duration-300 hover:-translate-y-0.5 hover:scale-105 hover:bg-white/20',
              NO_MOTION,
            )}
            style={{ animationDelay: `${900 + index * ROW_STAGGER_MS}ms` }}
          >
            <Icon className="size-3.5" />
            {label}
          </li>
        ))}
      </ul>
    </div>
  )
}

export { AuthShowcase }
