import { useMemo, useState } from 'react'
import { CalendarPlus, Check, Clock3, Palette, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Field'
import { EmptyState } from '@/components/ui/EmptyState'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { TaskModal } from './TaskModal'
import { useWorkspace } from '@/context/WorkspaceContext'
import { useToast } from '@/context/ToastContext'
import {
  HIGHLIGHT_TONES,
  STATUS_STYLES,
  TONES,
  cn,
  dayLabel,
  longDayLabel,
  timeLabel,
} from '@/lib/utils'
import type { Task, Tone } from '@/types'

export function DayDetail({ date, onClose }: { date: string | null; onClose: () => void }) {
  const { data, setHighlight, clearHighlight, toggleTask, deleteTask } = useWorkspace()
  const { success, error: toastError } = useToast()
  const [quick, setQuick] = useState('')
  const [adding, setAdding] = useState(false)
  const [taskModal, setTaskModal] = useState<{ open: boolean; task?: Task | null }>({ open: false })
  const [pendingDelete, setPendingDelete] = useState<Task | null>(null)
  const [colorBusy, setColorBusy] = useState(false)
  const { createTask } = useWorkspace()

  const dayTasks = useMemo(() => {
    if (!date || !data) return []
    return data.tasks
      .filter((task) => task.date === date)
      .sort((a, b) => (a.time ?? '99:99').localeCompare(b.time ?? '99:99'))
  }, [data, date])

  const dayEvents = useMemo(() => {
    if (!date || !data) return []
    return data.events.filter((event) => event.date === date)
  }, [data, date])

  const highlight = data?.highlights.find((item) => item.date === date) ?? null

  const pickColor = async (tone: Tone) => {
    if (!date) return
    setColorBusy(true)
    try {
      if (highlight?.color === tone) {
        await clearHighlight(date)
        success('Highlight removed')
      } else {
        await setHighlight(date, tone)
        success(`Day highlighted ${TONES[tone].name.toLowerCase()}`)
      }
    } catch (cause) {
      toastError('Could not update highlight', cause instanceof Error ? cause.message : undefined)
    } finally {
      setColorBusy(false)
    }
  }

  const addQuick = async () => {
    if (!date || !quick.trim()) return
    setAdding(true)
    try {
      await createTask({ title: quick.trim(), date })
      setQuick('')
      success('Task added', quick.trim())
    } catch (cause) {
      toastError('Could not add task', cause instanceof Error ? cause.message : undefined)
    } finally {
      setAdding(false)
    }
  }

  const removeTask = async () => {
    if (!pendingDelete) return
    await deleteTask(pendingDelete.id)
    setPendingDelete(null)
    success('Task deleted')
  }

  return (
    <>
      <Modal
        open={Boolean(date)}
        onClose={onClose}
        title={date ? longDayLabel(date) : ''}
        description={date ? `${dayLabel(date)} · ${dayTasks.length} task${dayTasks.length === 1 ? '' : 's'}, ${dayEvents.length} event${dayEvents.length === 1 ? '' : 's'}` : ''}
        size="md"
        bodyClassName="p-0"
      >
        {date ? (
          <div>
            <div className="border-b border-ink-900/[0.07] bg-cream-50/60 px-5 py-4">
              <div className="flex items-center gap-2">
                <Palette className="h-3.5 w-3.5 text-ink-900/35" />
                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-900/40">Colour this day</span>
                <span className="ml-auto text-[10.5px] text-ink-900/35">Also works via AI</span>
              </div>
              <div className="mt-2.5 flex items-center gap-2">
                {HIGHLIGHT_TONES.map((tone) => (
                  <button
                    key={tone}
                    type="button"
                    disabled={colorBusy}
                    onClick={() => void pickColor(tone)}
                    title={TONES[tone].name}
                    className={cn(
                      'grid h-8 w-8 place-items-center rounded-full transition hover:scale-110 disabled:opacity-60',
                      TONES[tone].swatch,
                      highlight?.color === tone && 'ring-2 ring-ink-900 ring-offset-2 ring-offset-white',
                    )}
                  >
                    {highlight?.color === tone ? <Check className="h-3.5 w-3.5 text-white" /> : null}
                  </button>
                ))}
                {highlight ? (
                  <button
                    type="button"
                    onClick={() => void pickColor(highlight.color)}
                    className="ml-1 rounded-lg px-2 py-1 text-[11px] font-medium text-ink-900/40 transition hover:bg-ink-900/5 hover:text-ink-900"
                  >
                    Clear
                  </button>
                ) : null}
              </div>
            </div>

            <div className="space-y-5 px-5 py-4">
              <section>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-900/40">Tasks</h3>
                  <button
                    type="button"
                    onClick={() => setTaskModal({ open: true, task: null })}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-coral-600 transition hover:text-coral-700"
                  >
                    <Plus className="h-3 w-3" /> New task
                  </button>
                </div>

                {dayTasks.length === 0 ? (
                  <EmptyState
                    compact
                    icon={<CalendarPlus />}
                    title="Nothing scheduled"
                    description="Add a task or let Gamma schedule it for you."
                  />
                ) : (
                  <ul className="space-y-1.5">
                    {dayTasks.map((task) => (
                      <li
                        key={task.id}
                        className="group flex items-center gap-3 rounded-xl border border-ink-900/[0.07] bg-white px-3 py-2.5"
                      >
                        <button
                          type="button"
                          onClick={() => void toggleTask(task, !task.done)}
                          aria-label={task.done ? 'Mark as not done' : 'Mark as done'}
                          className={cn(
                            'grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full border-[1.5px] transition',
                            task.done
                              ? 'border-emerald-500 bg-emerald-500 text-white'
                              : 'border-ink-900/20 text-transparent hover:border-emerald-400',
                          )}
                        >
                          <Check className="h-3 w-3" />
                        </button>
                        <span className={cn('h-7 w-[3px] shrink-0 rounded-full', TONES[task.color]?.bar ?? 'bg-slate-400')} />
                        <div className="min-w-0 flex-1">
                          <p className={cn('truncate text-[13px] font-medium', task.done ? 'text-ink-900/35 line-through' : 'text-ink-900')}>
                            {task.title}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1 text-[10.5px] text-ink-900/40">
                            {task.time ? (
                              <>
                                <Clock3 className="h-3 w-3" /> {timeLabel(task.time)}
                              </>
                            ) : (
                              'All day'
                            )}
                            {task.priority === 'urgent' ? <span className="ml-1 rounded bg-coral-50 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-coral-600">Urgent</span> : null}
                          </p>
                        </div>
                        <div className="flex items-center gap-0.5 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
                          <button type="button" onClick={() => setTaskModal({ open: true, task })} className="icon-btn h-7 w-7" aria-label="Edit task">
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button type="button" onClick={() => setPendingDelete(task)} className="icon-btn h-7 w-7 hover:text-coral-600" aria-label="Delete task">
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="mt-2.5 flex gap-2">
                  <Input
                    value={quick}
                    onChange={(event) => setQuick(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') void addQuick()
                    }}
                    placeholder="Quick add a task for this day…"
                    className="h-9 py-0 text-[12.5px]"
                  />
                  <Button size="sm" onClick={addQuick} loading={adding} disabled={!quick.trim()} icon={<Plus className="h-3.5 w-3.5" />}>
                    Add
                  </Button>
                </div>
              </section>

              {dayEvents.length ? (
                <section>
                  <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-900/40">Events applied</h3>
                  <div className="space-y-1.5">
                    {dayEvents.map((event) => {
                      const status = STATUS_STYLES[event.status]
                      return (
                        <div key={event.id} className="flex items-center gap-3 rounded-xl border border-ink-900/[0.07] bg-white px-3 py-2.5">
                          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-violet-50 text-violet-500">
                            <Sparkles className="h-3.5 w-3.5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13px] font-medium text-ink-900">{event.title}</p>
                            <p className="truncate text-[10.5px] text-ink-900/40">{event.org || 'Personal track'}</p>
                          </div>
                          <span className={cn('chip shrink-0', status.className)}>{status.label}</span>
                        </div>
                      )
                    })}
                  </div>
                </section>
              ) : null}
            </div>
          </div>
        ) : null}
      </Modal>

      <TaskModal
        open={taskModal.open}
        task={taskModal.task}
        defaultDate={date ?? undefined}
        onClose={() => setTaskModal({ open: false })}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete this task?"
        description={pendingDelete ? `“${pendingDelete.title}” will be removed from your calendar.` : ''}
        confirmLabel="Delete task"
        onClose={() => setPendingDelete(null)}
        onConfirm={removeTask}
      />
    </>
  )
}
