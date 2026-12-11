import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { addDays } from 'date-fns'
import {
  Bell,
  CalendarDays,
  ChevronRight,
  Download,
  LogOut,
  Search,
  Settings,
  Sparkles,
} from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { LogoMark } from './Logo'
import { SearchPalette } from './SearchPalette'
import { useAuth } from '@/context/AuthContext'
import { useWorkspace } from '@/context/WorkspaceContext'
import { useInstall } from '@/context/InstallContext'
import { cn, dayLabel, todayISO, toISO } from '@/lib/utils'

const TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/calendar': 'Calendar & Chat',
  '/notes': 'Short Notes & Logs',
  '/vault': 'PDF Vault',
  '/passwords': 'Password Locker',
  '/settings': 'Settings',
}

export function Topbar() {
  const { user, logout } = useAuth()
  const { data } = useWorkspace()
  const { canInstall, install } = useInstall()
  const location = useLocation()
  const navigate = useNavigate()
  const [searchOpen, setSearchOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const notifRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearchOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    const onDown = (event: MouseEvent) => {
      const target = event.target as Node
      if (menuRef.current && !menuRef.current.contains(target)) setMenuOpen(false)
      if (notifRef.current && !notifRef.current.contains(target)) setNotifOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [])

  useEffect(() => {
    setMenuOpen(false)
    setNotifOpen(false)
  }, [location.pathname])

  const upcoming = useMemo(() => {
    if (!data) return []
    const now = todayISO()
    const limit = toISO(addDays(new Date(), 8))
    const tasks = data.tasks
      .filter((task) => !task.done && task.date >= now && task.date <= limit)
      .map((task) => ({ id: task.id, kind: 'task' as const, title: task.title, date: task.date, time: task.time }))
    const events = data.events
      .filter((event) => event.date >= now && event.date <= limit)
      .map((event) => ({ id: event.id, kind: 'event' as const, title: event.title, date: event.date, time: null }))
    return [...tasks, ...events].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5)
  }, [data])

  const title = TITLES[location.pathname] ?? 'Gamma'
  const isDashboard = location.pathname === '/'

  return (
    <>
      <header className="sticky top-0 z-30 hidden h-[68px] items-center gap-5 border-b border-ink-900/[0.06] bg-cream-100/85 px-8 backdrop-blur-md lg:flex">
        <div className="min-w-0">
          <p className="text-[9.5px] font-semibold uppercase tracking-[0.22em] text-ink-900/30">Workspace</p>
          <h1 className="truncate font-display text-[17px] font-semibold text-ink-900">{title}</h1>
        </div>

        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="group ml-auto flex h-9 w-full max-w-[320px] items-center gap-2.5 rounded-xl border border-ink-900/[0.08] bg-white/70 px-3 text-left text-[12.5px] text-ink-900/35 transition hover:border-ink-900/15 hover:bg-white"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="flex-1 truncate">Search anything…</span>
          <kbd className="rounded border border-ink-900/10 bg-cream-50 px-1.5 py-0.5 font-sans text-[9.5px] font-medium text-ink-900/35">
            Ctrl K
          </kbd>
        </button>

        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((value) => !value)}
            className="relative grid h-9 w-9 place-items-center rounded-xl border border-ink-900/[0.08] bg-white/70 text-ink-900/45 transition hover:border-ink-900/15 hover:text-ink-900"
            aria-label="Alerts"
          >
            <Bell className="h-4 w-4" />
            {upcoming.length ? <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-coral-500 ring-2 ring-white" /> : null}
          </button>
          {notifOpen ? (
            <div className="absolute right-0 top-11 w-[320px] animate-fade-up overflow-hidden rounded-2xl border border-ink-900/10 bg-white shadow-lift">
              <div className="flex items-center justify-between border-b border-ink-900/[0.07] px-4 py-3">
                <p className="text-[12.5px] font-semibold text-ink-900">Coming up</p>
                <span className="rounded-full bg-coral-50 px-2 py-0.5 text-[9.5px] font-semibold text-coral-600">{upcoming.length}</span>
              </div>
              {upcoming.length === 0 ? (
                <p className="px-4 py-6 text-center text-[11.5px] leading-relaxed text-ink-900/40">
                  You’re all clear for the next week. Ask Gamma to add something.
                </p>
              ) : (
                <ul className="divide-y divide-ink-900/[0.05]">
                  {upcoming.map((item) => (
                    <li key={`${item.kind}-${item.id}`}>
                      <button
                        type="button"
                        onClick={() => {
                          navigate(item.kind === 'event' ? '/notes?tab=events' : `/calendar?date=${item.date}`)
                          setNotifOpen(false)
                        }}
                        className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition hover:bg-cream-50"
                      >
                        <span
                          className={cn(
                            'grid h-7 w-7 shrink-0 place-items-center rounded-lg',
                            item.kind === 'event' ? 'bg-violet-50 text-violet-500' : 'bg-coral-50 text-coral-500',
                          )}
                        >
                          {item.kind === 'event' ? <Sparkles className="h-3.5 w-3.5" /> : <CalendarDays className="h-3.5 w-3.5" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[12px] font-medium text-ink-900">{item.title}</span>
                          <span className="text-[10.5px] text-ink-900/40">{dayLabel(item.date)}</span>
                        </span>
                        <ChevronRight className="h-3.5 w-3.5 text-ink-900/20" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}
        </div>

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((value) => !value)}
            className="flex items-center gap-2 rounded-xl border border-ink-900/[0.08] bg-white/70 py-1 pl-1 pr-2.5 transition hover:border-ink-900/15 hover:bg-white"
            aria-label="Account menu"
          >
            <Avatar name={user?.name ?? '?'} size="sm" />
            <span className="max-w-[94px] truncate text-[11.5px] font-semibold text-ink-900">{user?.name}</span>
            <ChevronRight className={cn('h-3 w-3 text-ink-900/30 transition', menuOpen && 'rotate-90')} />
          </button>
          {menuOpen ? (
            <div className="absolute right-0 top-12 w-56 animate-fade-up overflow-hidden rounded-2xl border border-ink-900/10 bg-white shadow-lift">
              <div className="border-b border-ink-900/[0.07] px-4 py-3">
                <p className="truncate text-[12.5px] font-semibold text-ink-900">{user?.name}</p>
                <p className="truncate text-[10.5px] text-ink-900/40">{user?.email}</p>
              </div>
              <div className="p-1.5">
                <button type="button" onClick={() => navigate('/settings')} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12px] font-medium text-ink-900/60 transition hover:bg-cream-50 hover:text-ink-900">
                  <Settings className="h-3.5 w-3.5" /> Settings
                </button>
                {canInstall ? (
                  <button type="button" onClick={() => void install()} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12px] font-medium text-ink-900/60 transition hover:bg-cream-50 hover:text-ink-900">
                    <Download className="h-3.5 w-3.5" /> Install app
                  </button>
                ) : null}
                <button type="button" onClick={() => void logout()} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12px] font-medium text-coral-600 transition hover:bg-coral-50">
                  <LogOut className="h-3.5 w-3.5" /> Sign out
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </header>

      {/* Mobile header */}
      <header className="sticky top-0 z-30 flex h-[60px] items-center gap-3 border-b border-ink-900/[0.06] bg-cream-100/90 px-4 backdrop-blur-md lg:hidden">
        <button type="button" onClick={() => navigate('/')} className="flex items-center gap-2">
          <LogoMark className="h-8 w-8" />
          <span className="font-display text-[18px] font-semibold tracking-[-0.03em] text-ink-900">Gamma</span>
        </button>
        <div className="ml-auto flex items-center gap-1">
          <button type="button" onClick={() => setSearchOpen(true)} className="icon-btn" aria-label="Search">
            <Search className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => navigate('/settings')} className="relative" aria-label="Account">
            <Avatar name={user?.name ?? '?'} size="sm" />
            {upcoming.length && !isDashboard ? <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-coral-500 ring-2 ring-cream-100" /> : null}
          </button>
        </div>
      </header>

      <SearchPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  )
}
