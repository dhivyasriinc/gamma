import { NavLink } from 'react-router-dom'
import { MOBILE_NAV } from '@/lib/nav'
import { cn } from '@/lib/utils'

export function BottomNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-ink-900/[0.07] bg-cream-50/95 backdrop-blur-lg lg:hidden">
      <div className="safe-bottom mx-auto grid max-w-md grid-cols-4 px-2 pt-1.5">
        {MOBILE_NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              cn(
                'group flex flex-col items-center gap-1 rounded-xl px-1 py-1.5 transition',
                isActive ? 'text-ink-900' : 'text-ink-900/35',
              )
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={cn(
                    'grid h-8 w-12 place-items-center rounded-xl transition',
                    isActive ? 'bg-coral-50 text-coral-600' : 'group-active:bg-ink-900/5',
                  )}
                >
                  <item.icon className={cn('h-[18px] w-[18px] transition', isActive && 'stroke-[2.2]')} />
                </span>
                <span className={cn('text-[10px] leading-none tracking-tight', isActive ? 'font-semibold' : 'font-medium')}>
                  {item.short}
                </span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
