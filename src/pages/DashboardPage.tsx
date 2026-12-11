import { useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronRight,
  Clock3,
  FileText,
  KeyRound,
  Lock,
  LockKeyhole,
  Plus,
  ShieldCheck,
  Sparkles,
  Unlock,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input } from '@/components/ui/Field'
import { CalendarLegend, MonthCalendar, MonthNav } from '@/components/calendar/MonthCalendar'
import { ChatDock } from '@/components/chat/ChatDrawer'
import { TaskModal } from '@/components/workspace/TaskModal'
import { DayDetail } from '@/components/workspace/DayDetail'
import { PdfPreview } from '@/components/vault/PdfPreview'
import { useWorkspace } from '@/context/WorkspaceContext'
import { useVault } from '@/context/VaultContext'
import { useToast } from '@/context/ToastContext'
import { useChat } from '@/context/ChatContext'
import {
  STATUS_STYLES,
  TONES,
  cn,
  dayLabel,
  firstName,
  formatBytes,
  greeting,
  shortDate,
  timeLabel,
  todayISO,
} from '@/lib/utils'
import type { PdfFile } from '@/types'

function SkeletonCard() {
  return (
    <div className="card space-y-3 p-5">
      <div className="skeleton h-4 w-28" />
      <div className="skeleton h-3 w-full" />
      <div className="skeleton h-3 w-4/5" />
      <div className="skeleton h-3 w-2/3" />
    </div>
  )
}

function CardHeader({
  icon,
  title,
  meta,
  action,
  accent = 'text-ink-900/45 bg-cream-100',
}: {
  icon: ReactNode
  title: string
  meta?: string
  action?: ReactNode
  accent?: string
}) {
  return (
    <div className="flex items-center gap-2.5">
      <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-xl', accent)}>{icon}</span>
      <div className="min-w-0 flex-1">
        <h3 className="text-[13px] font-semibold text-ink-900">{title}</h3>
        {meta ? <p className="text-[10.5px] text-ink-900/40">{meta}</p> : null}
      </div>
      {action}
    </div>
  )
}

export function DashboardPage() {
  const { data, loading, error, refresh, toggleTask, addDone } = useWorkspace()
  const vault = useVault()
  const { openChat } = useChat()
  const { success, error: toastError } = useToast()
  const navigate = useNavigate()
  const [month, setMonth] = useState(new Date())
  const [selectedDay, setSelectedDay] = useState<string | null>(null)
  const [taskModal, setTaskModal] = useState(false)
  const [pdf, setPdf] = useState<PdfFile | null>(null)
  const [doneText, setDoneText] = useState('')
  const [addingDone, setAddingDone] = useState(false)

  const today = todayISO()
  const todayTasks = useMemo(() => (data ? data.tasks.filter((task) => task.date === today) : []), [data, today])

  if (loading && !data) {
    return (
      <div className="space-y-5">
        <div className="skeleton h-16 w-2/3 max-w-md" />
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-5">
            <div className="card p-5">
              <div className="skeleton mb-4 h-5 w-40" />
              <div className="skeleton h-[280px] w-full" />
            </div>
            <div className="grid gap-5 md:grid-cols-2">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          </div>
          <div className="card hidden h-[calc(100dvh-7.25rem)] xl:block" />
        </div>
      </div>
    )
  }

  if (error && !data) {
    return (
      <div className="card mx-auto mt-10 max-w-md p-8 text-center">
        <p className="font-display text-lg font-semibold text-ink-900">Your workspace didn’t load</p>
        <p className="mt-1 text-sm text-ink-900/50">{error}</p>
        <Button className="mt-4" onClick={() => void refresh()}>
          Try again
        </Button>
      </div>
    )
  }

  if (!data) return null

  const user = data.user
  const openTasks = data.tasks.filter((task) => !task.done)
  const upcomingEvents = [...data.events]
    .filter((event) => event.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))
  const eventsToShow = (upcomingEvents.length ? upcomingEvents : [...data.events].sort((a, b) => b.date.localeCompare(a.date))).slice(0, 3)
  const doneThisWeek = data.done.filter((item) => item.date >= today)
  const recentDone = data.done.slice(0, 4)
  const vaultPdfs = data.pdfs.slice(0, 3)
  const nextTask = [...openTasks].filter((task) => task.date >= today).sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? ''))[0]

  const quickDone = async () => {
    const text = doneText.trim()
    if (!text) return
    setAddingDone(true)
    try {
      await addDone(text)
      setDoneText('')
      success('Logged it', 'Added to Things I Done.')
    } catch (cause) {
      toastError('Could not log that', cause instanceof Error ? cause.message : undefined)
    } finally {
      setAddingDone(false)
    }
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px] 2xl:grid-cols-[minmax(0,1fr)_390px]">
      <div className="min-w-0 space-y-5">
        {/* Greeting */}
        <section className="flex flex-wrap items-end justify-between gap-4 pt-1">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-900/35">
              {greeting()} · {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
            </p>
            <h2 className="mt-1.5 font-display text-[27px] font-semibold leading-tight tracking-[-0.03em] text-ink-900 sm:text-[32px]">
              Hi {firstName(user.name)}, let’s shape the day.
            </h2>
            <p className="mt-1.5 max-w-xl text-[12.5px] leading-relaxed text-ink-900/45">
              {todayTasks.length
                ? `${todayTasks.filter((task) => !task.done).length} task${todayTasks.filter((task) => !task.done).length === 1 ? '' : 's'} today${upcomingEvents.length ? ` · ${upcomingEvents.length} event${upcomingEvents.length === 1 ? '' : 's'} coming up` : ''}. ${nextTask ? `Next: ${nextTask.title}.` : ''}`
                : 'Your calendar is clear today. Add a task or ask Gamma to plan something.'}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              variant="secondary"
              size="md"
              onClick={openChat}
              icon={<Sparkles className="h-4 w-4 text-coral-500" />}
              className="hidden sm:inline-flex xl:hidden"
            >
              Ask Gamma
            </Button>
            <Button onClick={() => setTaskModal(true)} icon={<Plus className="h-4 w-4" />}>
              New task
            </Button>
          </div>
        </section>

        {/* Calendar */}
        <section className="card overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-b border-ink-900/[0.06] px-4 py-3.5 sm:px-5">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-coral-50 text-coral-500">
              <CalendarDays className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h3 className="text-[13px] font-semibold text-ink-900">Your month</h3>
              <p className="text-[10.5px] text-ink-900/40">Colour-coded, AI-aware</p>
            </div>
            <div className="ml-auto">
              <MonthNav
                month={month}
                onMonthChange={setMonth}
                onToday={() => {
                  setMonth(new Date())
                  setSelectedDay(today)
                }}
              />
            </div>
          </div>

          <div className="px-3 pb-3 pt-4 sm:px-5">
            <MonthCalendar
              month={month}
              selected={selectedDay}
              onSelect={(iso) => setSelectedDay(iso)}
              tasks={data.tasks}
              events={data.events}
              highlights={data.highlights}
            />
            <CalendarLegend className="mt-3.5 border-t border-ink-900/[0.05] pt-3" />
          </div>

          {todayTasks.length ? (
            <div className="border-t border-ink-900/[0.06] bg-cream-50/60 px-4 py-3 sm:px-5">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-900/35">Today’s focus</p>
                <button
                  type="button"
                  onClick={() => setSelectedDay(today)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-coral-600 hover:text-coral-700"
                >
                  Open day <ArrowUpRight className="h-3 w-3" />
                </button>
              </div>
              <ul className="space-y-1">
                {todayTasks.slice(0, 3).map((task) => (
                  <li key={task.id} className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => void toggleTask(task, !task.done)}
                      className={cn(
                        'grid h-[17px] w-[17px] shrink-0 place-items-center rounded-full border-[1.5px] transition',
                        task.done ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-ink-900/20 text-transparent hover:border-emerald-400',
                      )}
                      aria-label={task.done ? 'Mark as not done' : 'Mark done'}
                    >
                      <Check className="h-2.5 w-2.5" />
                    </button>
                    <span className={cn('truncate text-[12.5px]', task.done ? 'text-ink-900/35 line-through' : 'text-ink-900/75')}>
                      {task.title}
                    </span>
                    {task.time ? (
                      <span className="ml-auto inline-flex shrink-0 items-center gap-1 text-[10.5px] text-ink-900/35">
                        <Clock3 className="h-3 w-3" /> {timeLabel(task.time)}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>

        {/* Cards */}
        <div className="grid gap-4 md:grid-cols-2">
          {/* Things I Done */}
          <section className="card flex flex-col p-4 sm:p-5">
            <CardHeader
              icon={<CheckCheck className="h-4 w-4" />}
              accent="bg-emerald-50 text-emerald-600"
              title="Things I Done"
              meta={`${doneThisWeek.length} logged this week`}
              action={
                <button type="button" onClick={() => navigate('/notes?tab=done')} className="icon-btn h-7 w-7" aria-label="View all done items">
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              }
            />
            <div className="mt-3 flex-1">
              {recentDone.length === 0 ? (
                <EmptyState compact icon={<CheckCheck />} title="Nothing logged yet" description="Tick a task or jot down a small win." />
              ) : (
                <ul className="space-y-1.5">
                  {recentDone.map((item) => (
                    <li key={item.id} className="flex items-start gap-2.5 rounded-lg px-1 py-1">
                      <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-emerald-500 text-white">
                        <Check className="h-2.5 w-2.5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12.5px] text-ink-900/75">{item.text}</span>
                        <span className="text-[10px] text-ink-900/30">{dayLabel(item.date)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="mt-3 flex gap-2">
              <Input
                value={doneText}
                onChange={(event) => setDoneText(event.target.value)}
                placeholder="Log a small win…"
                className="h-9 py-0 text-[12px]"
                maxLength={280}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void quickDone()
                }}
              />
              <Button size="sm" onClick={quickDone} loading={addingDone} disabled={!doneText.trim()} aria-label="Add done item" icon={<Plus className="h-3.5 w-3.5" />}>
                Log
              </Button>
            </div>
          </section>

          {/* Events Applied */}
          <section className="card flex flex-col p-4 sm:p-5">
            <CardHeader
              icon={<Sparkles className="h-4 w-4" />}
              accent="bg-violet-50 text-violet-600"
              title="Events Applied"
              meta={`${data.events.length} tracked application${data.events.length === 1 ? '' : 's'}`}
              action={
                <button type="button" onClick={() => navigate('/notes?tab=events')} className="icon-btn h-7 w-7" aria-label="Open events">
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              }
            />
            <div className="mt-3 flex-1">
              {eventsToShow.length === 0 ? (
                <EmptyState compact icon={<Sparkles />} title="No applications yet" description="Track hackathons, jobs or grants with a status." />
              ) : (
                <ul className="space-y-1.5">
                  {eventsToShow.map((event) => {
                    const status = STATUS_STYLES[event.status]
                    return (
                      <li key={event.id} className="flex items-center gap-2.5 rounded-lg px-1 py-1">
                        <span className={cn('h-7 w-[3px] shrink-0 rounded-full', TONES[event.color]?.bar ?? 'bg-violet-500')} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[12.5px] font-medium text-ink-900/80">{event.title}</span>
                          <span className="text-[10px] text-ink-900/35">{shortDate(event.date)} · {event.org || 'Personal'}</span>
                        </span>
                        <span className={cn('chip shrink-0', status.className)}>{status.label}</span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
            <button
              type="button"
              onClick={() => navigate('/notes?tab=events')}
              className="mt-3 flex items-center justify-center gap-1 rounded-lg border border-dashed border-ink-900/10 py-2 text-[11px] font-semibold text-ink-900/45 transition hover:border-coral-200 hover:text-coral-600"
            >
              <Plus className="h-3 w-3" /> Track something new
            </button>
          </section>

          {/* Credentials */}
          <section className="relative overflow-hidden rounded-[22px] bg-ink-900 p-4 text-white shadow-card sm:p-5">
            <div className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full bg-coral-500/25 blur-2xl" />
            <div className="pointer-events-none absolute inset-0 surface-dots opacity-[0.18]" />
            <div className="relative flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-white/10 text-white">
                <KeyRound className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-[13px] font-semibold">Stored Credentials</h3>
                <p className="text-[10.5px] text-white/40">End-to-end encrypted</p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-1 text-[9.5px] font-semibold text-white/60">
                <ShieldCheck className="h-3 w-3" /> AES-256
              </span>
            </div>

            <div className="relative mt-4 flex items-end gap-2">
              <span className="font-display text-[30px] font-semibold leading-none">{data.credentials.length}</span>
              <span className="pb-1 text-[11px] text-white/40">
                {data.credentials.length === 1 ? 'login saved' : 'logins saved'}
              </span>
            </div>

            <div className="relative mt-3 flex items-center gap-2 text-[10.5px] text-white/45">
              {vault.status === 'unlocked' ? (
                <>
                  <Unlock className="h-3 w-3 text-emerald-400" />
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Unlocked for this session
                </>
              ) : vault.status === 'locked' ? (
                <>
                  <Lock className="h-3 w-3" /> Locked — PIN required
                </>
              ) : (
                <>
                  <LockKeyhole className="h-3 w-3" /> Vault not set up yet
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => navigate('/passwords')}
              className="relative mt-4 flex w-full items-center justify-between rounded-xl bg-white px-3 py-2.5 text-[12px] font-semibold text-ink-900 transition hover:bg-cream-100"
            >
              <span className="inline-flex items-center gap-2">
                {vault.status === 'unset' ? <ShieldCheck className="h-3.5 w-3.5 text-coral-500" /> : <KeyRound className="h-3.5 w-3.5 text-coral-500" />}
                {vault.status === 'unset' ? 'Set up my locker' : vault.status === 'unlocked' ? 'Open my locker' : 'Unlock my locker'}
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 text-ink-900/40" />
            </button>
          </section>

          {/* PDFs */}
          <section className="card flex flex-col p-4 sm:p-5">
            <CardHeader
              icon={<FileText className="h-4 w-4" />}
              accent="bg-sky-50 text-sky-600"
              title="Important PDFs Vault"
              meta={`${data.pdfs.length} file${data.pdfs.length === 1 ? '' : 's'} encrypted at rest`}
              action={
                <button type="button" onClick={() => navigate('/vault')} className="icon-btn h-7 w-7" aria-label="Open vault">
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              }
            />
            <div className="mt-3 flex-1">
              {vaultPdfs.length === 0 ? (
                <EmptyState compact icon={<FileText />} title="Vault is empty" description="Upload offer letters, resumes or receipts." />
              ) : (
                <ul className="space-y-1.5">
                  {vaultPdfs.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => setPdf(item)}
                        className="flex w-full items-center gap-2.5 rounded-lg px-1 py-1 text-left transition hover:bg-cream-50"
                      >
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-sky-50 text-sky-500">
                          <FileText className="h-3.5 w-3.5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[12.5px] font-medium text-ink-900/80">{item.name}</span>
                          <span className="text-[10px] text-ink-900/35">
                            {formatBytes(item.size)} · {item.scope === 'vault' ? 'Unattached' : item.scope === 'note' ? 'Note attachment' : 'Event attachment'}
                          </span>
                        </span>
                        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-ink-900/20" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <button
              type="button"
              onClick={() => navigate('/vault')}
              className="mt-3 flex items-center justify-center gap-1 rounded-lg border border-dashed border-ink-900/10 py-2 text-[11px] font-semibold text-ink-900/45 transition hover:border-sky-200 hover:text-sky-600"
            >
              <Plus className="h-3 w-3" /> Upload a PDF
            </button>
          </section>
        </div>

        <p className="pb-2 text-center text-[10px] text-ink-900/25">
          Personal workspace · every item is scoped to {user.email}
        </p>
      </div>

      <ChatDock className="hidden xl:block" />

      <TaskModal open={taskModal} onClose={() => setTaskModal(false)} defaultDate={today} />
      <DayDetail date={selectedDay} onClose={() => setSelectedDay(null)} />
      <PdfPreview pdf={pdf} onClose={() => setPdf(null)} />
    </div>
  )
}
