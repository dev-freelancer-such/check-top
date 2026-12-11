import { Check, ChevronDown } from 'lucide-react'
import * as React from 'react'

import { cn } from '@/lib/utils'

export interface SelectOption<T = string> {
  label: React.ReactNode
  value: T
  description?: React.ReactNode
}

interface SelectProps<T = string> {
  options: SelectOption<T>[]
  value: T | null
  onChange: (value: T | null) => void
  placeholder?: React.ReactNode
  disabled?: boolean
  leftIcon?: React.ReactNode
  size?: 'default' | 'sm'
  emptyMessage?: React.ReactNode
  className?: string
}

/** Select tự quản lý popup: click-outside + điều hướng bàn phím cơ bản. */
function Select<T = string>({
  options,
  value,
  onChange,
  placeholder = 'Chọn...',
  disabled,
  leftIcon,
  size = 'default',
  emptyMessage = 'Không có dữ liệu',
  className,
}: SelectProps<T>): React.ReactElement {
  const [isOpen, setIsOpen] = React.useState(false)
  const [activeIndex, setActiveIndex] = React.useState(-1)
  const rootRef = React.useRef<HTMLDivElement>(null)
  const selectedOption = options.find((option) => option.value === value)

  React.useEffect(() => {
    if (!isOpen) return undefined
    function handleMouseDown(event: MouseEvent): void {
      if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false)
    }
    document.addEventListener('mousedown', handleMouseDown)
    return () => document.removeEventListener('mousedown', handleMouseDown)
  }, [isOpen])

  function open(): void {
    const selectedIndex = options.findIndex((option) => option.value === value)
    setActiveIndex(Math.max(0, selectedIndex))
    setIsOpen(true)
  }

  function commit(option: SelectOption<T>): void {
    onChange(option.value)
    setIsOpen(false)
  }

  function handleKeyDown(event: React.KeyboardEvent): void {
    if (disabled) return
    if (!isOpen) {
      if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(event.key)) {
        event.preventDefault()
        open()
      }
      return
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      setIsOpen(false)
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((index) => Math.min(options.length - 1, index + 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((index) => Math.max(0, index - 1))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const option = options[activeIndex]
      if (option) commit(option)
    }
  }

  return (
    <div ref={rootRef} className="relative inline-flex w-full">
      <button
        type="button"
        role="combobox"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        data-state={isOpen ? 'open' : 'closed'}
        disabled={disabled}
        onClick={() => (isOpen ? setIsOpen(false) : open())}
        onKeyDown={handleKeyDown}
        className={cn(
          'inline-flex w-full items-center justify-between gap-2 rounded-input border border-input bg-surface px-3 text-left fs-13.5 text-foreground',
          'transition-[border-color,box-shadow] duration-200 ease-out hover:border-border-strong',
          'focus-visible:border-primary focus-visible:shadow-halo focus-visible:outline-none',
          'disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-muted-foreground',
          'data-[state=open]:border-primary data-[state=open]:shadow-halo',
          size === 'sm' ? 'h-8' : 'h-10',
          className,
        )}
      >
        {leftIcon ? (
          <span className="flex shrink-0 items-center text-muted-foreground [&_svg]:size-4">
            {leftIcon}
          </span>
        ) : null}
        <span
          className={cn(
            'min-w-0 flex-1 truncate',
            !selectedOption && 'text-muted-foreground',
          )}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          aria-hidden
          className={cn(
            'size-4 shrink-0 text-muted-foreground transition-transform duration-200',
            isOpen && 'rotate-180',
          )}
        />
      </button>

      {isOpen ? (
        <div
          role="listbox"
          className="absolute left-0 top-[calc(100%+4px)] z-50 max-h-64 w-full min-w-[8rem] overflow-auto rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-lg animate-in fade-in-0 zoom-in-95"
        >
          {options.length === 0 ? (
            <div className="px-3 py-6 text-center text-sm text-muted-foreground">
              {emptyMessage}
            </div>
          ) : null}
          {options.map((option, index) => {
            const isSelected = option.value === value
            return (
              <div
                key={String(option.value)}
                role="option"
                aria-selected={isSelected}
                tabIndex={-1}
                onMouseEnter={() => setActiveIndex(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => commit(option)}
                className={cn(
                  'flex cursor-pointer items-center gap-2 rounded-sm px-2.5 py-2 text-sm transition-colors',
                  index === activeIndex && 'bg-accent text-accent-foreground',
                  isSelected && 'font-medium',
                )}
              >
                <Check
                  aria-hidden
                  className={cn(
                    'size-4 shrink-0 text-primary',
                    !isSelected && 'invisible',
                  )}
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate">{option.label}</div>
                  {option.description ? (
                    <div className="truncate text-xs text-muted-foreground">
                      {option.description}
                    </div>
                  ) : null}
                </div>
              </div>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}

export { Select }
