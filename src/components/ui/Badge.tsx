import type { ReactNode } from 'react'
import { cn, TONES } from '@/lib/utils'
import type { Tone } from '@/types'

export function Badge({
  tone = 'slate',
  children,
  className,
  dot = false,
}: {
  tone?: Tone
  children: ReactNode
  className?: string
  dot?: boolean
}) {
  const style = TONES[tone]
  return (
    <span className={cn('chip', style.soft, style.softText, style.border.replace('border-', 'ring-'), className)}>
      {dot ? <span className={cn('h-1.5 w-1.5 rounded-full', style.dot)} /> : null}
      {children}
    </span>
  )
}
