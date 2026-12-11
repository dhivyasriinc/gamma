import { cn } from '@/lib/utils'

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn('h-8 w-8', className)} aria-hidden="true">
      <defs>
        <linearGradient id="gm-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#16294a" />
          <stop offset="1" stopColor="#08111f" />
        </linearGradient>
        <radialGradient id="gm-glow" cx="0.78" cy="0.22" r="0.62">
          <stop offset="0" stopColor="#E8564B" stopOpacity="0.6" />
          <stop offset="1" stopColor="#E8564B" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="64" height="64" rx="17" fill="url(#gm-bg)" />
      <rect width="64" height="64" rx="17" fill="url(#gm-glow)" />
      <path d="M21 17h22v6H27v24h-6z" fill="#FAF8F3" />
      <circle cx="43" cy="43" r="4.2" fill="#F0685B" />
    </svg>
  )
}

export function Logo({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <LogoMark />
      {compact ? null : (
        <span className="flex flex-col leading-none">
          <span className="font-display text-[19px] font-semibold tracking-[-0.03em] text-white">Gamma</span>
          <span className="mt-0.5 text-[9px] font-medium uppercase tracking-[0.26em] text-white/35">AI Day OS</span>
        </span>
      )}
    </span>
  )
}
