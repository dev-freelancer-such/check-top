import { LogOut, Menu, TrendingUp, X } from 'lucide-react'
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactElement,
} from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'

import { CommandPalette } from './CommandPalette'
import { getNavItems } from './navigation.constants'
import { ShellContext } from './shell-context'

import { Avatar } from '@/components/ui'
import { useAuth } from '@/features/auth'
import { cn } from '@/lib/utils'

function SidebarAccount(): ReactElement {
  const { user, signOut } = useAuth()
  const displayName = user?.fullName || user?.username || ''

  return (
    <div className="mt-auto flex items-center gap-2.5 rounded-[18px] border border-white/20 bg-white/[0.12] p-3">
      <Avatar name={displayName} size={34} className="fs-13" />
      <div className="min-w-0 flex-1">
        <div className="truncate fs-13 font-semibold">{displayName}</div>
        <div className="truncate fs-11.5 text-white/[0.72]">
          @{user?.username}
        </div>
      </div>
      <button
        type="button"
        onClick={signOut}
        aria-label="Đăng xuất"
        title="Đăng xuất"
        className="grid size-8 flex-none place-items-center rounded-input text-white/[0.86] hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
      >
        <LogOut aria-hidden className="size-4" />
      </button>
    </div>
  )
}

function BrandMark({ isCompact = false }: { isCompact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span
        className={cn(
          'grid place-items-center rounded-xl border border-white/[0.28] bg-white/[0.18]',
          isCompact ? 'size-9' : 'size-10',
        )}
      >
        <TrendingUp aria-hidden className="size-5" />
      </span>
      <span className="font-serif fs-21 font-medium tracking-[-0.01em]">
        Check Top
      </span>
    </div>
  )
}

/** Nội dung sidebar — dùng chung cho sidebar cố định (≥ lg) và ngăn kéo (mobile). */
function SidebarNav({
  className,
  onClose,
}: {
  className?: string
  /** Có → hiện nút đóng (ngăn kéo mobile) */
  onClose?: () => void
}): ReactElement {
  const { user } = useAuth()
  return (
    <nav
      aria-label="Main"
      className={cn(
        'flex w-[236px] flex-col gap-[3px] overflow-y-auto rounded-sidebar px-4 pb-[18px] pt-[26px] text-white shadow-sidebar',
        className,
      )}
      style={{ background: 'var(--gradient-sidebar)' }}
    >
      <div className="flex items-center justify-between gap-2 px-2 pb-[18px]">
        <BrandMark />
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng menu"
            className="grid size-8 place-items-center rounded-input text-white/[0.86] hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
          >
            <X aria-hidden className="size-4" />
          </button>
        ) : null}
      </div>
      <div className="px-3 pb-2 text-caption uppercase fs-10.5 text-white/60">
        Menu
      </div>
      {getNavItems(user?.role).map((item) => (
        <NavLink
          key={item.label}
          to={item.to}
          end={item.to.split('/').length <= 2}
          className={({ isActive }) =>
            cn(
              'flex h-11 flex-none items-center gap-[13px] rounded-[13px] px-3.5 fs-14 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70',
              isActive
                ? 'bg-white font-semibold text-[var(--forest-primary-deep)] shadow-[0_10px_22px_-12px_rgba(20,10,60,0.55)]'
                : 'text-white/[0.86] hover:bg-white/10',
            )
          }
        >
          {({ isActive }) => (
            <>
              <item.icon
                aria-hidden
                className={cn('size-[19px]', isActive && 'text-primary')}
              />
              {item.label}
            </>
          )}
        </NavLink>
      ))}
      <SidebarAccount />
    </nav>
  )
}

/** Thanh trên cùng cho màn < lg: logo + nút mở menu. */
function MobileTopBar({ onOpenMenu }: { onOpenMenu: () => void }) {
  return (
    <div
      className="sticky top-0 z-40 flex items-center justify-between px-4 py-3 text-white shadow-sidebar lg:hidden"
      style={{ background: 'var(--gradient-sidebar)' }}
    >
      <BrandMark isCompact />
      <button
        type="button"
        onClick={onOpenMenu}
        aria-label="Mở menu"
        className="grid size-10 place-items-center rounded-input border border-white/20 bg-white/[0.12] hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
      >
        <Menu aria-hidden className="size-5" />
      </button>
    </div>
  )
}

/** Ngăn kéo menu cho mobile — Esc / bấm nền để đóng. */
function MobileDrawer({
  isOpen,
  onClose,
}: {
  isOpen: boolean
  onClose: () => void
}): ReactElement | null {
  useEffect(() => {
    if (!isOpen) return undefined
    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') onClose()
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, onClose])

  if (!isOpen) return null
  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <div
        aria-hidden
        className="absolute inset-0 bg-overlay backdrop-blur-[2px] animate-in fade-in-0"
        onClick={onClose}
      />
      <div className="absolute inset-y-0 left-0 flex p-3 animate-in slide-in-from-left">
        <SidebarNav onClose={onClose} className="max-w-[calc(100vw-24px)]" />
      </div>
    </div>
  )
}

/** Layout chính: sidebar Forest + vùng nội dung; ⌘K mở command palette. */
function AppShell(): ReactElement {
  const [isPaletteOpen, setIsPaletteOpen] = useState(false)
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const location = useLocation()
  const closeMenu = useCallback(() => setIsMenuOpen(false), [])

  // Chuyển trang → đóng ngăn kéo menu
  const [menuPath, setMenuPath] = useState(location.pathname)
  if (menuPath !== location.pathname) {
    setMenuPath(location.pathname)
    setIsMenuOpen(false)
  }

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent): void {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setIsPaletteOpen((isOpen) => !isOpen)
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [])

  const shellValue = useMemo(
    () => ({ openCommandPalette: () => setIsPaletteOpen(true) }),
    [],
  )

  return (
    <ShellContext.Provider value={shellValue}>
      <div className="min-h-screen bg-background lg:flex">
        <MobileTopBar onOpenMenu={() => setIsMenuOpen(true)} />
        <div className="sticky top-0 hidden h-screen flex-none py-4 pl-4 lg:flex">
          <SidebarNav />
        </div>
        <main className="min-w-0 flex-1">
          <Outlet />
        </main>
      </div>
      <MobileDrawer isOpen={isMenuOpen} onClose={closeMenu} />
      <CommandPalette
        isOpen={isPaletteOpen}
        onClose={() => setIsPaletteOpen(false)}
      />
    </ShellContext.Provider>
  )
}

export { AppShell }
