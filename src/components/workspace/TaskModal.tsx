import { useEffect, useState } from 'react'
import { CalendarDays, Clock3 } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Field, Input, Select, Textarea } from '@/components/ui/Field'
import { useWorkspace } from '@/context/WorkspaceContext'
import { useToast } from '@/context/ToastContext'
import { TONE_LIST, TONES, todayISO, cn } from '@/lib/utils'
import type { Task, Tone } from '@/types'

interface TaskModalProps {
  open: boolean
  onClose: () => void
  task?: Task | null
  defaultDate?: string
}

export function TaskModal({ open, onClose, task, defaultDate }: TaskModalProps) {
  const { createTask, updateTask } = useWorkspace()
  const { success } = useToast()
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(defaultDate || todayISO())
  const [time, setTime] = useState('')
  const [color, setColor] = useState<Tone>('slate')
  const [priority, setPriority] = useState<Task['priority']>('normal')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setTitle(task?.title ?? '')
    setDate(task?.date ?? defaultDate ?? todayISO())
    setTime(task?.time ?? '')
    setColor(task?.color ?? 'slate')
    setPriority(task?.priority ?? 'normal')
    setNotes(task?.notes ?? '')
    setError(null)
    setSaving(false)
  }, [open, task, defaultDate])

  const submit = async () => {
    if (!title.trim()) {
      setError('Give your task a title.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const payload = {
        title: title.trim(),
        date,
        time: time || null,
        color,
        priority,
        notes,
      }
      if (task) {
        await updateTask(task.id, payload)
        success('Task updated', title.trim())
      } else {
        await createTask(payload)
        success('Task scheduled', `${title.trim()} · ${date}`)
      }
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save that task.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={task ? 'Edit task' : 'New task'}
      description={task ? 'Adjust the details and Gamma will keep the calendar in sync.' : 'Add anything with a date — Gamma places it on your calendar.'}
      footer={
        <div className="flex items-center justify-between gap-3">
          <p className="hidden text-[11px] text-ink-900/35 sm:block">Tip: ask AI to “move this to next Tuesday”.</p>
          <div className="ml-auto flex gap-2">
            <Button variant="ghost" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={submit} loading={saving}>
              {task ? 'Save changes' : 'Add task'}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <Field label="What needs doing?">
          <Input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g. Submit hackathon PPT"
            autoFocus
            maxLength={200}
            onKeyDown={(event) => {
              if (event.key === 'Enter') void submit()
            }}
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Date">
            <div className="relative">
              <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-900/30" />
              <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="pl-9" />
            </div>
          </Field>
          <Field label="Time (optional)">
            <div className="relative">
              <Clock3 className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-900/30" />
              <Input type="time" value={time} onChange={(event) => setTime(event.target.value)} className="pl-9" />
            </div>
          </Field>
        </div>

        <div>
          <span className="label">Colour</span>
          <div className="flex flex-wrap gap-2">
            {TONE_LIST.map((tone) => (
              <button
                key={tone}
                type="button"
                onClick={() => setColor(tone)}
                className={cn(
                  'flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11.5px] font-medium transition',
                  color === tone ? 'border-ink-900/25 bg-white text-ink-900 shadow-sm' : 'border-transparent bg-cream-50 text-ink-900/45 hover:bg-cream-100',
                )}
              >
                <span className={cn('h-2.5 w-2.5 rounded-full', TONES[tone].swatch)} />
                {TONES[tone].name}
              </button>
            ))}
          </div>
        </div>

        <Field label="Priority">
          <Select value={priority} onChange={(event) => setPriority(event.target.value as Task['priority'])}>
            <option value="urgent">Urgent — glowing red on the calendar</option>
            <option value="high">High</option>
            <option value="normal">Normal</option>
            <option value="low">Low</option>
          </Select>
        </Field>

        <Field label="Notes (optional)">
          <Textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Context, links, next steps…"
            maxLength={4000}
            className="min-h-[80px]"
          />
        </Field>

        {error ? <p className="rounded-lg bg-coral-50 px-3 py-2 text-xs font-medium text-coral-700">{error}</p> : null}
      </div>
    </Modal>
  )
}
