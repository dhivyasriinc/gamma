import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  CalendarDays,
  Check,
  Clock3,
  Expand,
  MessageSquareText,
  Palette,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Field'
import { EmptyState } from '@/components/ui/EmptyState'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { CalendarLegend, MonthCalendar, MonthNav } from '@/components/calendar/MonthCalendar'
import { ChatDock } from '@/components/chat/ChatDrawer'
import { DayDetail } from '@/components/workspace/DayDetail'
import { TaskModal } from '@/components/workspace/TaskModal'
import { useWorkspace } from '@/context/WorkspaceContext'
import { useChat } from '@/context/ChatContext'
import { useToast } from '@/context/ToastContext'
import {
  HIGHLIGHT_TONES,
  STATUS_STYLES,
  TONES,
  cn,
  longDayLabel,
  timeLabel,
  toDate,
  todayISO,
} from '@/lib/utils'
import type { Task, Tone } from '@/types'

export function CalendarPage() {
  const { data, loading, setHighlight, clearHighlight, toggleTask, createTask, deleteTask } = useWorkspace()
  const { openChat } = useChat()
  const { success, error: toastError } = useToast()
  const [params] = useSearchParams()
  const [selected, setSelected] = useState(() => params.get('date') || todayISO())
  const [month, setMonth] = useState(() => {
    const seed = params.get('date')
    return seed ? toDate(seed) : new Date()
  })
  const [dayOpen, setDayOpen] = useState(false)
  const [taskModal, setTaskModal] = useState<{ open: boolean; task?: Task | null }>({ open: false })
  const [quick, setQuick] = useState('')
  const [adding, setAdding] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<Task | null>(null)
  const [colorBusy, setColorBusy] = useState(false)

  useEffect(() => {
    const date = params.get('date')
    if (date) {
      setSelected(date)
      setMonth(toDate(date))
    }
  }, [params])

  const dayTasks = useMemo(
    () =>
      data
        ? data.tasks
            .filter((task) => task.date === selected)
            .sort((a, b) => (a.time ?? '99:99').localeCompare(b.time ?? '99:99'))
        : [],
    [data, selected],
  )
  const dayEvents = useMemo(() => (data ? data.events.filter((event) => event.date === selected) : []), [data, selected])
  const highlight = data?.highlights.find((item) => item.date === selected) ?? null
  const monthTasks = data ? data.tasks.filter((task) => toDate(task.date).getMonth() === month.getMonth() && toDate(task.date).getFullYear() === month.getFullYear()) : []

  const pickColor = async (tone: Tone) => {
    setColorBusy(true)
    try {
      if (highlight?.color === tone) {
        await clearHighlight(selected)
        success('Highlight removed')
      } else {
        await setHighlight(selected, tone)
        success(`Highlighted ${TONES[tone].name.toLowerCase()}`)
      }
    } catch (cause) {
      toastError('Could not update highlight', cause instanceof Error ? cause.message : undefined)
    } finally {
      setColorBusy(false)
    }
  }

  const addQuick = async () => {
    if (!quick.trim()) return
    setAdding(true)
    try {
      await createTask({ title: quick.trim(), date: selected })
      success('Task added', quick.trim())
      setQuick('')
    } catch (cause) {
      toastError('Could not add task', cause instanceof Error ? cause.message : undefined)
    } finally {
      setAdding(false)
    }
  }

  const confirmDelete = async () => {
    if (!pendingDelete) return
    await deleteTask(pendingDelete.id)
    setPendingDelete(null)
    success('Task deleted')
  }

  if (loading && !data) {
    return (
      <div className="space-y-5">
        <div className="skeleton h-14 w-2/3 max-w-md" />
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-5">
            <div className="card p-5">
              <div className="skeleton mb-4 h-6 w-48" />
              <div className="skeleton h-[360px] w-full" />
            </div>
            <div className="card p-5">
              <div className="skeleton h-5 w-32" />
            </div>
          </div>
          <div className="card hidden h-[calc(100dvh-7.25rem)] xl:block" />
        </div>
      </div>
    )
  }

  if (!data) return null

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px] 2xl:grid-cols-[minmax(0,1fr)_390px]">
      <div className="min-w-0 space-y-5">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-900/35">Calendar & Chat</p>
            <h2 className="mt-1.5 font-display text-[25px] font-semibold tracking-[-0.03em] text-ink-900 sm:text-[30px]">
              Plan the month, talk it through.
            </h2>
            <p className="mt-1.5 max-w-lg text-[12.5px] leading-relaxed text-ink-900/45">
              {monthTasks.length} task{monthTasks.length === 1 ? '' : 's'} this month. Colours carry meaning — ask Gamma to change any day.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={openChat} icon={<MessageSquareText className="h-4 w-4" />} className="xl:hidden">
              Ask Gamma
            </Button>
            <Button onClick={() => setTaskModal({ open: true, task: null })} icon={<Plus className="h-4 w-4" />}>
              New task
            </Button>
          </div>
        </header>

        <section className="card overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-b border-ink-900/[0.06] px-4 py-3.5 sm:px-5">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-coral-50 text-coral-500">
              <CalendarDays className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h3 className="text-[13px] font-semibold text-ink-900">Monthly view</h3>
              <p className="text-[10.5px] text-ink-900/40">Tap any date for the full day</p>
            </div>
            <div className="ml-auto">
              <MonthNav
                month={month}
                onMonthChange={setMonth}
                onToday={() => {
                  setMonth(new Date())
                  setSelected(todayISO())
                }}
              />
            </div>
          </div>

          <div className="px-3 pb-3 pt-4 sm:px-5 sm:pb-5">
            <MonthCalendar
              month={month}
              selected={selected}
              onSelect={(iso) => {
                setSelected(iso)
                setDayOpen(true)
              }}
              tasks={data.tasks}
              events={data.events}
              highlights={data.highlights}
            />
            <CalendarLegend className="mt-4 border-t border-ink-900/[0.05] pt-3.5" />
          </div>
        </section>

        <section className="card p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-ink-900">{longDayLabel(selected)}</h3>
              <p className="mt-0.5 text-[11px] text-ink-900/40">
                {dayTasks.length} task{dayTasks.length === 1 ? '' : 's'} · {dayEvents.length} event{dayEvents.length === 1 ? '' : 's'}
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setDayOpen(true)} icon={<Expand className="h-3.5 w-3.5" />}>
              Day details
            </Button>
          </div>

          <div className="mt-3.5 flex flex-wrap items-center gap-2 rounded-xl border border-ink-900/[0.06] bg-cream-50/70 px-3 py-2.5">
            <Palette className="h-3.5 w-3.5 text-ink-900/35" />
            <span className="text-[11px] font-medium text-ink-900/45">Highlight</span>
            <div className="ml-1 flex items-center gap-1.5">
              {HIGHLIGHT_TONES.map((tone) => (
                <button
                  key={tone}
                  type="button"
                  disabled={colorBusy}
                  onClick={() => void pickColor(tone)}
                  aria-label={`Highlight ${TONES[tone].name}`}
                  className={cn(
                    'h-5 w-5 rounded-full transition hover:scale-110 disabled:opacity-60',
                    TONES[tone].swatch,
                    highlight?.color === tone && 'ring-2 ring-ink-900 ring-offset-2 ring-offset-cream-50',
                  )}
                />
              ))}
            </div>
            {highlight ? (
              <button type="button" onClick={() => void pickColor(highlight.color)} className="ml-auto text-[10.5px] font-medium text-ink-900/35 hover:text-coral-600">
                Clear
              </button>
            ) : (
              <span className="ml-auto hidden text-[10px] text-ink-900/30 sm:block">Try “Highlight this day in purple”</span>
            )}
          </div>

          <div className="mt-3.5 grid gap-4 lg:grid-cols-2">
            <div>
              {dayTasks.length === 0 ? (
                <EmptyState compact icon={<CalendarDays />} title="No tasks this day" description="Add one below or ask Gamma." />
              ) : (
                <ul className="space-y-1.5">
                  {dayTasks.map((task) => (
                    <li key={task.id} className="group flex items-center gap-2.5 rounded-xl border border-ink-900/[0.07] bg-white px-2.5 py-2">
                      <button
                        type="button"
                        onClick={() => void toggleTask(task, !task.done)}
                        className={cn(
                          'grid h-[17px] w-[17px] shrink-0 place-items-center rounded-full border-[1.5px] transition',
                          task.done ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-ink-900/20 text-transparent hover:border-emerald-400',
                        )}
                        aria-label={task.done ? 'Mark not done' : 'Mark done'}
                      >
                        <Check className="h-2.5 w-2.5" />
                      </button>
                      <span className={cn('h-6 w-[3px] shrink-0 rounded-full', TONES[task.color]?.bar ?? 'bg-slate-400')} />
                      <span className="min-w-0 flex-1">
                        <span className={cn('block truncate text-[12.5px]', task.done ? 'text-ink-900/35 line-through' : 'text-ink-900/80')}>{task.title}</span>
                        <span className="inline-flex items-center gap-1 text-[10px] text-ink-900/35">
                          {task.time ? (
                            <>
                              <Clock3 className="h-2.5 w-2.5" /> {timeLabel(task.time)}
                            </>
                          ) : (
                            'All day'
                          )}
                        </span>
                      </span>
                      <button type="button" onClick={() => setPendingDelete(task)} className="icon-btn h-6 w-6 opacity-0 group-hover:opacity-100 hover:text-coral-600" aria-label="Delete task">
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-2 flex gap-2">
                <Input
                  value={quick}
                  onChange={(event) => setQuick(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') void addQuick()
                  }}
                  placeholder="Quick add for this day…"
                  className="h-9 py-0 text-[12px]"
                />
                <Button size="sm" onClick={addQuick} loading={adding} disabled={!quick.trim()} icon={<Plus className="h-3.5 w-3.5" />}>
                  Add
                </Button>
              </div>
            </div>

            <div>
              {dayEvents.length === 0 ? (
                <div className="flex h-full min-h-[120px] flex-col items-center justify-center rounded-2xl border border-dashed border-ink-900/10 bg-cream-50/50 px-4 py-6 text-center">
                  <Sparkles className="mb-2 h-4 w-4 text-violet-400" />
                  <p className="text-[12px] font-medium text-ink-900/50">No applications or events</p>
                  <p className="mt-0.5 text-[10.5px] text-ink-900/35">“I applied to HackVerse on Jan 4”</p>
                </div>
              ) : (
                <ul className="space-y-1.5">
                  {dayEvents.map((event) => {
                    const status = STATUS_STYLES[event.status]
                    return (
                      <li key={event.id} className="flex items-center gap-2.5 rounded-xl border border-ink-900/[0.07] bg-white px-2.5 py-2.5">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-violet-50 text-violet-500">
                          <Sparkles className="h-3.5 w-3.5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[12.5px] font-medium text-ink-900/80">{event.title}</span>
                          <span className="block truncate text-[10px] text-ink-900/35">{event.org || 'Personal track'}</span>
                        </span>
                        <span className={cn('chip shrink-0', status.className)}>{status.label}</span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </div>
        </section>

        <p className="text-center text-[10px] text-ink-900/25">
          {data.highlights.length} coloured day{data.highlights.length === 1 ? '' : 's'} · {data.events.length} event{data.events.length === 1 ? '' : 's'} tracked
        </p>
      </div>

      <ChatDock className="hidden xl:block" />

      <TaskModal open={taskModal.open} task={taskModal.task} defaultDate={selected} onClose={() => setTaskModal({ open: false })} />
      <DayDetail date={dayOpen ? selected : null} onClose={() => setDayOpen(false)} />
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete this task?"
        description={pendingDelete ? `“${pendingDelete.title}” will be removed from your calendar.` : ''}
        confirmLabel="Delete task"
        onClose={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  )
}
