import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

interface ModalProps {
  open: boolean
  onClose: () => void
  title?: ReactNode
  description?: ReactNode
  children: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl'
  bodyClassName?: string
  hideClose?: boolean
}

const SIZES = {
  sm: 'sm:max-w-sm',
  md: 'sm:max-w-lg',
  lg: 'sm:max-w-2xl',
  xl: 'sm:max-w-4xl',
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  bodyClassName,
  hideClose = false,
}: ModalProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [open, onClose])

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-6">
      <button
        type="button"
        aria-label="Close dialog"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-ink-950/45 backdrop-blur-[3px] animate-fade-in"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : 'Dialog'}
        className={cn(
          'relative z-10 flex max-h-[92dvh] w-full animate-slide-up flex-col overflow-hidden rounded-t-[26px] border border-ink-900/10 bg-cream-50 shadow-sheet sm:animate-scale-in sm:rounded-[26px] sm:shadow-lift',
          SIZES[size],
        )}
      >
        {title || !hideClose ? (
          <div className="flex items-start gap-4 border-b border-ink-900/[0.07] bg-white/60 px-5 py-4 sm:px-6">
            <div className="min-w-0 flex-1">
              {title ? <h2 className="truncate text-[17px] font-semibold text-ink-900">{title}</h2> : null}
              {description ? <p className="mt-0.5 text-xs leading-relaxed text-ink-900/50">{description}</p> : null}
            </div>
            {!hideClose ? (
              <button type="button" onClick={onClose} className="icon-btn -mr-1 shrink-0" aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </div>
        ) : null}
        <div className={cn('min-h-0 flex-1 overflow-y-auto overscroll-contain', bodyClassName ?? 'p-5 sm:p-6')}>{children}</div>
        {footer ? <div className="border-t border-ink-900/[0.07] bg-white/70 px-5 py-3.5 sm:px-6">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  )
}
