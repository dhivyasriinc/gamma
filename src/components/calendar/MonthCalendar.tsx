import { ChevronLeft, ChevronRight, Sparkles } from 'lucide-react'
import { cn, TONES, WEEKDAYS, monthGrid, monthLabel, todayISO, toISO } from '@/lib/utils'
import type { EventItem, Highlight, Task } from '@/types'

export function MonthNav({
  month,
  onMonthChange,
  onToday,
  compact = false,
}: {
  month: Date
  onMonthChange: (date: Date) => void
  onToday?: () => void
  compact?: boolean
}) {
  return (
    <div className="flex items-center gap-1.5">
      {onToday ? (
        <button
          type="button"
          onClick={onToday}
          className={cn(
            'mr-1 rounded-lg border border-ink-900/10 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-ink-900/55 transition hover:border-ink-900/20 hover:text-ink-900',
            compact && 'hidden sm:block',
          )}
        >
          Today
        </button>
      ) : null}
      <button
        type="button"
        onClick={() => onMonthChange(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
        className="icon-btn h-8 w-8"
        aria-label="Previous month"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <span className={cn('min-w-[112px] text-center font-display font-semibold text-ink-900', compact ? 'text-sm' : 'text-[15px]')}>
        {monthLabel(month)}
      </span>
      <button
        type="button"
        onClick={() => onMonthChange(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
        className="icon-btn h-8 w-8"
        aria-label="Next month"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  )
}

interface CalendarProps {
  month: Date
  selected?: string | null
  onSelect: (iso: string) => void
  tasks: Task[]
  events: EventItem[]
  highlights: Highlight[]
  compact?: boolean
}

export function MonthCalendar({ month, selected, onSelect, tasks, events, highlights, compact = false }: CalendarProps) {
  const days = monthGrid(month)
  const currentMonth = month.getMonth()
  const today = todayISO()

  const highlightMap = new Map(highlights.map((item) => [item.date, item]))
  const taskMap = new Map<string, Task[]>()
  const eventMap = new Map<string, EventItem[]>()
  tasks.forEach((task) => {
    const list = taskMap.get(task.date) ?? []
    list.push(task)
    taskMap.set(task.date, list)
  })
  events.forEach((event) => {
    const list = eventMap.get(event.date) ?? []
    list.push(event)
    eventMap.set(event.date, list)
  })

  return (
    <div>
      <div className="mb-1.5 grid grid-cols-7 gap-1">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className={cn(
              'text-center font-semibold uppercase tracking-[0.14em] text-ink-900/30',
              compact ? 'text-[9px]' : 'text-[10px]',
            )}
          >
            {compact ? day.slice(0, 1) : day.slice(0, 3)}
          </div>
        ))}
      </div>

      <div className={cn('grid grid-cols-7', compact ? 'gap-1' : 'gap-1.5')}>
        {days.map((day) => {
          const iso = toISO(day)
          const info = highlightMap.get(iso)
          const tone = info ? TONES[info.color] : null
          const dayTasks = taskMap.get(iso) ?? []
          const dayEvents = eventMap.get(iso) ?? []
          const isCurrent = day.getMonth() === currentMonth
          const isSelected = selected === iso
          const isToday = iso === today
          const urgent = dayTasks.some((task) => task.priority === 'urgent' || task.priority === 'high')

          return (
            <button
              key={iso}
              type="button"
              onClick={() => onSelect(iso)}
              title={info?.label || undefined}
              className={cn(
                'group relative flex flex-col items-center justify-center rounded-xl border text-center transition duration-150',
                compact ? 'min-h-[34px] px-1 py-1 sm:min-h-[42px]' : 'min-h-[52px] px-1.5 py-1.5 sm:min-h-[58px]',
                isCurrent ? 'border-transparent text-ink-900' : 'border-transparent text-ink-900/25',
                tone ? tone.cell : 'hover:border-ink-900/10 hover:bg-cream-100/70',
                isSelected && 'ring-2 ring-ink-900/70 ring-offset-1 ring-offset-white',
                !isSelected && urgent && !tone && 'bg-coral-50/50',
              )}
            >
              <span
                className={cn(
                  'grid place-items-center rounded-full font-medium tabular-nums transition',
                  compact ? 'h-5 min-w-[20px] text-[11px]' : 'h-6 min-w-[24px] text-xs',
                  isToday ? 'bg-ink-800 font-semibold text-white' : '',
                  tone && !isToday ? tone.softText : '',
                )}
              >
                {day.getDate()}
              </span>

              <span className={cn('mt-0.5 flex h-1.5 items-center justify-center gap-0.5', compact && 'hidden sm:flex')}>
                {dayTasks.slice(0, 2).map((task) => (
                  <span
                    key={task.id}
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      task.done ? 'bg-emerald-400' : TONES[task.color]?.dot ?? 'bg-slate-400',
                      !task.done && (task.priority === 'urgent' || task.priority === 'high') && 'shadow-[0_0_6px_rgba(232,86,75,0.55)]',
                    )}
                  />
                ))}
                {dayEvents.length ? (
                  <span
                    className={cn('h-1.5 w-1.5 rounded-full', info?.color === 'violet' ? 'bg-white/70' : 'bg-violet-500')}
                  />
                ) : null}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function CalendarLegend({ className }: { className?: string }) {
  const items = [
    { label: 'Urgent', dot: 'bg-coral-500' },
    { label: 'Applied', dot: 'bg-violet-500' },
    { label: 'Done', dot: 'bg-emerald-500' },
    { label: 'Upcoming', dot: 'bg-amber-500' },
  ]
  return (
    <div className={cn('flex flex-wrap items-center gap-x-3.5 gap-y-1.5', className)}>
      {items.map((item) => (
        <span key={item.label} className="inline-flex items-center gap-1.5 text-[10.5px] font-medium text-ink-900/40">
          <span className={cn('h-1.5 w-1.5 rounded-full', item.dot)} />
          {item.label}
        </span>
      ))}
      <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-ink-900/30">
        <Sparkles className="h-3 w-3" /> AI can colour any day
      </span>
    </div>
  )
}
