import { NavLink } from 'react-router-dom'
import { format } from 'date-fns'
import { ArrowUpRight, Download, LogOut, MessageSquareText, Sparkles } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { Logo } from './Logo'
import { NAV_ITEMS, SETTINGS_ITEM } from '@/lib/nav'
import { cn } from '@/lib/utils'
import { useAuth } from '@/context/AuthContext'
import { useChat } from '@/context/ChatContext'
import { useInstall } from '@/context/InstallContext'

export function Sidebar() {
  const { user, logout } = useAuth()
  const { openChat, messages } = useChat()
  const { canInstall, install } = useInstall()

  if (!user) return null

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[258px] flex-col overflow-hidden bg-ink-900 text-white shadow-sidebar lg:flex">
      <div className="surface-glow pointer-events-none absolute inset-0 opacity-70" />

      <div className="relative px-5 pb-5 pt-6">
        <Logo />
        <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-2.5 py-1 text-[10px] font-medium text-white/50 ring-1 ring-inset ring-white/10">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          {format(new Date(), 'EEEE, MMM d')}
        </p>
      </div>

      <nav className="relative mt-1 flex-1 overflow-y-auto px-3">
        <p className="mb-2 px-3 text-[9.5px] font-semibold uppercase tracking-[0.2em] text-white/25">Workspace</p>
        <div className="space-y-0.5">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'nav-link group',
                  isActive ? 'bg-white/[0.09] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]' : 'hover:bg-white/[0.05] hover:text-white/80',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <item.icon className={cn('h-[17px] w-[17px] transition', isActive ? 'text-coral-400' : 'text-white/35 group-hover:text-white/60')} />
                  <span className="flex-1">{item.label}</span>
                  {isActive ? <span className="h-1.5 w-1.5 rounded-full bg-coral-400" /> : null}
                </>
              )}
            </NavLink>
          ))}
        </div>

        <div className="my-4 h-px bg-white/[0.06]" />
        <div className="space-y-0.5">
          <NavLink
            to={SETTINGS_ITEM.to}
            className={({ isActive }) =>
              cn(
                'nav-link group',
                isActive ? 'bg-white/[0.09] text-white' : 'hover:bg-white/[0.05] hover:text-white/80',
              )
            }
          >
            {({ isActive }) => (
              <>
                <SETTINGS_ITEM.icon className={cn('h-[17px] w-[17px]', isActive ? 'text-coral-400' : 'text-white/35 group-hover:text-white/60')} />
                <span className="flex-1">Settings</span>
              </>
            )}
          </NavLink>
        </div>

        <div className="relative mt-5 overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.09] to-white/[0.02] p-3.5">
          <div className="pointer-events-none absolute -right-6 -top-8 h-24 w-24 rounded-full bg-coral-500/25 blur-2xl" />
          <div className="relative flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-coral-500/90 text-white">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <div>
              <p className="text-[12px] font-semibold text-white">AI Day Assistant</p>
              <p className="text-[10px] text-white/40">{messages.length ? `${messages.length} messages` : 'Ready when you are'}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={openChat}
            className="relative mt-3 flex w-full items-center justify-between rounded-lg bg-white px-2.5 py-2 text-[11.5px] font-semibold text-ink-900 transition hover:bg-cream-100"
          >
            <span className="inline-flex items-center gap-1.5">
              <MessageSquareText className="h-3.5 w-3.5 text-coral-500" /> Ask Gamma
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 text-ink-900/40" />
          </button>
        </div>

        {canInstall ? (
          <button
            type="button"
            onClick={() => void install()}
            className="mt-2 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-[11.5px] font-medium text-white/45 transition hover:bg-white/[0.05] hover:text-white/80"
          >
            <Download className="h-3.5 w-3.5" /> Install Gamma
          </button>
        ) : null}
      </nav>

      <div className="relative border-t border-white/[0.07] p-3">
        <div className="group flex items-center gap-2.5 rounded-xl px-2 py-2 transition hover:bg-white/[0.05]">
          <Avatar name={user.name} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12.5px] font-semibold text-white">{user.name}</p>
            <p className="truncate text-[10.5px] text-white/35">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="rounded-lg p-1.5 text-white/30 transition hover:bg-white/10 hover:text-white"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </aside>
  )
}
