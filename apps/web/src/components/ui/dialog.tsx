import { X } from 'lucide-react'
import {
  useEffect,
  useId,
  useRef,
  type ReactElement,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'

import { Button } from './button'

import { TONE_CLASSES, type ToneEnumType } from '@/lib/tone'
import { cn } from '@/lib/utils'

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

interface DialogPropsInterface {
  isOpen: boolean
  onClose: () => void
  /** px — mặc định 520 */
  width?: number
  icon?: ReactNode
  iconTone?: ToneEnumType
  title: ReactNode
  description?: ReactNode
  children: ReactNode
  /** Thanh hành động dưới cùng */
  footer?: ReactNode
  className?: string
}

/**
 * Dialog — 2-overlays. Overlay tint + blur 2px, header icon tile,
 * Esc / click overlay để đóng, focus vào dialog và trả focus khi đóng.
 */
function Dialog({
  isOpen,
  onClose,
  width,
  icon,
  iconTone = 'primary',
  title,
  description,
  children,
  footer,
  className,
}: DialogPropsInterface): ReactElement | null {
  const titleId = useId()
  const descriptionId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!isOpen) return undefined
    const previouslyFocused = document.activeElement
    const panel = panelRef.current
    const firstFocusable = panel?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR)
    ;(firstFocusable ?? panel)?.focus()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') {
        // Popover/menu bên trong dialog đã tự xử lý Esc
        if (event.defaultPrevented) return
        event.stopPropagation()
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab' || !panel) return
      const focusables = Array.from(
        panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      )
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (!first || !last) return
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus()
    }
  }, [isOpen])

  if (!isOpen) return null

  return createPortal(
    <div className="fixed inset-0 z-50">
      <div
        aria-hidden
        className="absolute inset-0 bg-overlay backdrop-blur-[2px] animate-in fade-in-0"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        style={{ width: width ?? 520 }}
        className={cn(
          'absolute flex flex-col bg-surface text-foreground outline-none',
          'left-1/2 top-4 max-h-[calc(100dvh-32px)] max-w-[calc(100vw-24px)] sm:top-[90px] sm:max-h-[calc(100dvh-120px)] -translate-x-1/2 rounded-sheet border border-border shadow-modal animate-in fade-in-0 zoom-in-95',
          className,
        )}
      >
        <div className="flex items-start gap-3.5 border-b border-border px-4 pb-4 pt-[18px] sm:px-6 sm:pt-[22px]">
          {icon ? (
            <span
              className={cn(
                'grid size-[42px] flex-none place-items-center rounded-xl [&_svg]:size-5',
                TONE_CLASSES[iconTone].soft,
              )}
            >
              {icon}
            </span>
          ) : null}
          <div className="min-w-0 flex-1">
            <h2
              id={titleId}
              className="font-serif fs-21 font-medium leading-[normal] tracking-[-0.01em]"
            >
              {title}
            </h2>
            {description ? (
              <p
                id={descriptionId}
                className="mt-[3px] fs-12.5 text-muted-foreground"
              >
                {description}
              </p>
            ) : null}
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Close"
            onClick={onClose}
          >
            <X aria-hidden />
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        {footer ? (
          <div className="flex flex-wrap items-center gap-2.5 rounded-b-sheet border-t border-border bg-surface-subtle px-4 py-4 sm:px-6">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  )
}

export { Dialog }
