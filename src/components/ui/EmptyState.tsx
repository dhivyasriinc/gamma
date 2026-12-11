import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
  compact = false,
}: {
  icon: ReactNode
  title: string
  description?: string
  action?: ReactNode
  className?: string
  compact?: boolean
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-2xl border border-dashed border-ink-900/10 bg-cream-50/60 text-center',
        compact ? 'px-4 py-7' : 'px-6 py-12',
        className,
      )}
    >
      <span
        className={cn(
          'grid place-items-center rounded-2xl bg-white text-ink-900/35 shadow-sm ring-1 ring-ink-900/[0.06]',
          compact ? 'mb-2.5 h-9 w-9 [&_svg]:h-4 [&_svg]:w-4' : 'mb-3.5 h-12 w-12 [&_svg]:h-5 [&_svg]:w-5',
        )}
      >
        {icon}
      </span>
      <p className={cn('font-semibold text-ink-900', compact ? 'text-[13px]' : 'text-sm')}>{title}</p>
      {description ? (
        <p className={cn('mx-auto mt-1 max-w-[34ch] leading-relaxed text-ink-900/45', compact ? 'text-[11.5px]' : 'text-xs')}>
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-3.5">{action}</div> : null}
    </div>
  )
}
