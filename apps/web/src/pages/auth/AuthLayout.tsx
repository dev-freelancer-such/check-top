import {
  AlertTriangle,
  Puzzle,
  History,
  Search,
  TrendingUp,
} from 'lucide-react'
import type { ReactElement, ReactNode } from 'react'

import { AuthShowcase } from './AuthShowcase'

interface AuthLayoutPropsInterface {
  title: ReactNode
  description?: ReactNode
  children: ReactNode
}

/** Panel thương hiệu bên trái: slogan + minh hoạ sản phẩm trên nền gradient. */
function AuthBrandPanel(): ReactElement {
  return (
    <aside
      className="relative hidden min-w-0 flex-1 flex-col overflow-hidden rounded-sheet p-10 text-white lg:flex"
      style={{ background: 'var(--gradient-sidebar)' }}
    >
      {/* Nền lưới mờ + 2 quầng sáng góc */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.12] [background-image:linear-gradient(rgba(255,255,255,0.6)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.6)_1px,transparent_1px)] [background-size:40px_40px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-white/10 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-28 -left-20 size-80 rounded-full bg-white/[0.08] blur-3xl"
      />
      <div className="relative flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl border border-white/[0.28] bg-white/[0.18]">
          <TrendingUp aria-hidden className="size-5" />
        </span>
        <span className="font-serif fs-21 font-medium tracking-[-0.01em]">
          Check Top
        </span>
      </div>
      <div className="relative mt-8">
        <p className="max-w-[420px] font-serif fs-34 font-medium leading-[1.15] tracking-[-0.01em]">
          Xem domain đang đứng top bao nhiêu trên Google.
        </p>
        <p className="mt-3 max-w-[400px] fs-14 lh-1.6 text-white/80">
          Dán nhiều domain, nhiều keyword, kiểm tra một lần và xuất CSV.
        </p>
      </div>
      <AuthShowcase />
    </aside>
  )
}

/** Điểm nổi bật dưới form — lấp chỗ trống cột phải, nhắc nhanh tool làm được gì. */
const FORM_HIGHLIGHTS = [
  { icon: Search, label: 'Tối đa 1.000 keyword × 500 domain mỗi lượt' },
  { icon: Puzzle, label: 'Chạy ngay trong Chrome của bạn, không cần proxy' },
  { icon: History, label: 'Lưu lịch sử, so sánh và xuất CSV bất cứ lúc nào' },
] as const

/**
 * Khung chung của mọi màn auth: 1 thẻ giữa màn hình, cao vừa nội dung —
 * panel thương hiệu (trái) + form (phải). Màn nhỏ chỉ còn form.
 */
function AuthLayout({
  title,
  description,
  children,
}: AuthLayoutPropsInterface): ReactElement {
  return (
    <div className="relative grid min-h-[100dvh] place-items-center overflow-hidden bg-background px-3 py-6 text-foreground sm:px-4 sm:py-10">
      {/* Hoạ tiết chấm mờ + quầng màu thương hiệu cho nền trang */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 [background-image:radial-gradient(var(--color-border-strong)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_70%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 size-[720px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary-soft blur-3xl"
      />

      <div className="relative flex w-full max-w-[1040px] gap-2 rounded-[24px] border border-border bg-card p-2 shadow-modal">
        <AuthBrandPanel />
        <main className="flex w-full flex-col justify-center px-4 py-7 sm:px-10 sm:py-10 lg:w-[440px] lg:flex-none">
          {/* Màn nhỏ không có panel trái → hiện logo trên form */}
          <div className="mb-6 flex items-center gap-2.5 lg:hidden">
            <span
              className="grid size-9 place-items-center rounded-xl text-white"
              style={{ background: 'var(--gradient-sidebar)' }}
            >
              <TrendingUp aria-hidden className="size-[18px]" />
            </span>
            <span className="font-serif fs-20 font-medium tracking-[-0.01em]">
              Check Top
            </span>
          </div>
          <h1 className="font-serif fs-24 font-medium sm:fs-28 leading-[1.2] tracking-[-0.01em]">
            {title}
          </h1>
          {description ? (
            <p className="mt-2 fs-14 lh-1.6 text-muted-foreground">
              {description}
            </p>
          ) : null}
          <div className="mt-7">{children}</div>
          <ul className="mt-8 flex flex-col gap-2.5 border-t border-border pt-6">
            {FORM_HIGHLIGHTS.map(({ icon: Icon, label }) => (
              <li
                key={label}
                className="flex items-center gap-2.5 fs-12.5 text-muted-foreground"
              >
                <span className="grid size-7 flex-none place-items-center rounded-chip bg-primary-soft text-primary">
                  <Icon aria-hidden className="size-3.5" />
                </span>
                {label}
              </li>
            ))}
          </ul>
        </main>
      </div>
      <p className="relative mt-6 fs-12 text-muted-foreground">
        © 2026 Check Top
      </p>
    </div>
  )
}

/** Lỗi cấp form (đăng nhập thất bại...) — không lộ chi tiết kỹ thuật. */
function AuthFormAlert({ children }: { children: ReactNode }): ReactElement {
  return (
    <div
      role="alert"
      className="mt-3.5 flex items-start gap-2 rounded-input bg-danger-soft px-3 py-2.5 fs-13 text-danger"
    >
      <AlertTriangle aria-hidden className="mt-px size-4 flex-none" />
      <span>{children}</span>
    </div>
  )
}

export { AuthFormAlert, AuthLayout }
