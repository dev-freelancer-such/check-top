import { ArrowRight, Search } from 'lucide-react'
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
} from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'

import { getNavItems, type NAV_ITEMS } from './navigation.constants'

import { Kbd } from '@/components/ui'
import { useAuth } from '@/features/auth'
import { cn } from '@/lib/utils'

interface CommandPalettePropsInterface {
  isOpen: boolean
  onClose: () => void
}

type CommandItemType = (typeof NAV_ITEMS)[number]

function filterCommands(
  items: readonly CommandItemType[],
  query: string,
): CommandItemType[] {
  const normalized = query.trim().toLowerCase()
  if (!normalized) return [...items]
  const terms = normalized.split(/\s+/)
  return items.filter((item) =>
    terms.every((term) => item.label.toLowerCase().includes(term)),
  )
}

function getCommandId(item: CommandItemType): string {
  return `go-${item.to}`
}

/** ⌘K — chuyển màn nhanh. */
function CommandPalette({
  isOpen,
  onClose,
}: CommandPalettePropsInterface): ReactElement | null {
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  const { user } = useAuth()

  const results = filterCommands(getNavItems(user?.role), query)

  useEffect(() => {
    if (isOpen) inputRef.current?.focus()
  }, [isOpen])

  if (!isOpen) return null

  function handleClose(): void {
    setQuery('')
    setActiveIndex(0)
    onClose()
  }

  function handleRun(item: CommandItemType): void {
    handleClose()
    void navigate(item.to)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'Escape') {
      handleClose()
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((index) => Math.min(index + 1, results.length - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((index) => Math.max(index - 1, 0))
    } else if (event.key === 'Enter') {
      const item = results[activeIndex]
      if (item) handleRun(item)
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-50">
      <div
        aria-hidden
        className="absolute inset-0 bg-overlay backdrop-blur-[2px]"
        onClick={handleClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="absolute left-1/2 top-4 w-[620px] sm:top-[90px] max-w-[calc(100vw-32px)] -translate-x-1/2 overflow-hidden rounded-card border border-border bg-surface shadow-e3 animate-in fade-in-0 zoom-in-95"
      >
        <div className="flex h-[53px] items-center gap-3 border-b border-border px-5">
          <Search aria-hidden className="size-4 text-muted-foreground" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setActiveIndex(0)
            }}
            onKeyDown={handleKeyDown}
            placeholder="Tìm màn hình hoặc lệnh"
            aria-label="Command"
            aria-controls="command-palette-list"
            aria-activedescendant={
              results[activeIndex]
                ? getCommandId(results[activeIndex])
                : undefined
            }
            className="h-full flex-1 bg-transparent fs-15 outline-none placeholder:text-muted-foreground"
          />
          <Kbd>Esc</Kbd>
        </div>
        <div
          id="command-palette-list"
          role="listbox"
          aria-label="Commands"
          className="max-h-[420px] overflow-y-auto p-2"
        >
          {results.length === 0 ? (
            <p className="px-2.5 py-6 text-center fs-13.5 text-muted-foreground">
              Nothing matches &ldquo;{query}&rdquo;
            </p>
          ) : null}
          {results.length > 0 ? (
            <div className="px-2.5 pb-1.5 pt-3 text-caption uppercase fs-10.5 text-muted-foreground">
              Go to
            </div>
          ) : null}
          {results.map((item, index) => {
            const isActive = index === activeIndex
            return (
              <div key={item.to}>
                <div
                  id={getCommandId(item)}
                  role="option"
                  aria-selected={isActive}
                  tabIndex={-1}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => handleRun(item)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') handleRun(item)
                  }}
                  className={cn(
                    'flex h-[37px] cursor-pointer items-center gap-3 rounded-input px-2.5 fs-14',
                    isActive && 'bg-primary-soft',
                  )}
                >
                  <ArrowRight
                    aria-hidden
                    className="size-4 text-muted-foreground"
                  />
                  <span className="flex-1 truncate">{item.label}</span>
                  <span className="fs-12 text-muted-foreground">Open</span>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>,
    document.body,
  )
}

export { CommandPalette }
