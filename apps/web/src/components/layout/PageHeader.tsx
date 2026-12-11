import { Search } from 'lucide-react'
import type { ReactElement, ReactNode } from 'react'

import { useShell } from './shell-context'

import { Avatar, Kbd } from '@/components/ui'
import { useAuth } from '@/features/auth'

interface PageHeaderPropsInterface {
  /** Tiêu đề trang — Fraunces 28 (hỗ trợ breadcrumb "Employees / Tran Thi Binh") */
  title: ReactNode
  subtitle?: ReactNode
  /** Nút hành động chính bên cạnh ô tìm kiếm */
  actions?: ReactNode
}

/** Header chung của mọi page: title · ⌘K search · primary action · avatar. */
function PageHeader({
  title,
  subtitle,
  actions,
}: PageHeaderPropsInterface): ReactElement {
  const { openCommandPalette } = useShell()
  const { user } = useAuth()
  const displayName = user?.fullName || user?.username || ''

  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 pb-[18px] pt-5 sm:px-6 lg:px-9 lg:pt-[22px]">
      <div className="min-w-0 flex-1 basis-[240px]">
        <h1 className="font-serif text-page-title font-medium leading-tight sm:truncate">
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-1 fs-13 text-muted-foreground">{subtitle}</p>
        ) : null}
      </div>
      <button
        type="button"
        onClick={openCommandPalette}
        aria-label="Tìm màn hình hoặc lệnh"
        className="hidden h-10 flex-none items-center gap-2.5 overflow-hidden whitespace-nowrap rounded-input border border-border bg-surface-subtle px-3 fs-13.5 text-muted-foreground transition-colors hover:border-border-strong focus-visible:shadow-focus focus-visible:outline-none md:flex md:w-[220px] xl:w-[340px]"
      >
        <Search aria-hidden className="size-[17px] flex-none" />
        <span className="truncate">Tìm màn hình hoặc lệnh</span>
        <Kbd className="ml-auto">⌘K</Kbd>
      </button>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      ) : null}
      <Avatar
        name={displayName}
        size={38}
        className="hidden fs-14 lg:inline-grid"
      />
    </header>
  )
}

/** Vùng nội dung dưới header — padding co theo màn hình. */
function PageBody({ children }: { children: ReactNode }): ReactElement {
  return (
    <div className="flex flex-col gap-5 px-4 pb-10 pt-5 sm:px-6 lg:px-9 lg:pt-7">
      {children}
    </div>
  )
}

export { PageBody, PageHeader }
