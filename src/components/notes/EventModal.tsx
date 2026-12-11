import { useEffect, useState } from 'react'
import { CalendarDays, Sparkles } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Field, Input, Select, Textarea } from '@/components/ui/Field'
import { Attachments } from './Attachments'
import { useWorkspace } from '@/context/WorkspaceContext'
import { useToast } from '@/context/ToastContext'
import { EVENT_STATUSES, STATUS_STYLES, TONE_LIST, TONES, cn, todayISO } from '@/lib/utils'
import type { EventItem, EventStatus, PdfFile, Tone } from '@/types'

export function EventModal({
  open,
  onClose,
  event,
  onPreview,
}: {
  open: boolean
  onClose: () => void
  event: EventItem | null
  onPreview: (pdf: PdfFile) => void
}) {
  const { saveEvent } = useWorkspace()
  const { success } = useToast()
  const [title, setTitle] = useState('')
  const [org, setOrg] = useState('')
  const [date, setDate] = useState(todayISO())
  const [status, setStatus] = useState<EventStatus>('applied')
  const [color, setColor] = useState<Tone>('violet')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setTitle(event?.title ?? '')
    setOrg(event?.org ?? '')
    setDate(event?.date ?? todayISO())
    setStatus(event?.status ?? 'applied')
    setColor(event?.color ?? 'violet')
    setNotes(event?.notes ?? '')
    setError(null)
    setSaving(false)
  }, [open, event])

  const submit = async () => {
    if (!title.trim()) {
      setError('Give this application or event a title.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      await saveEvent(
        { title: title.trim(), org: org.trim(), date, status, notes: notes.trim(), color },
        event?.id,
      )
      success(event ? 'Event updated' : 'Application tracked', title.trim())
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save that event.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={event ? 'Edit application' : 'Track an application or event'}
      description="Keep the status current and attach the offer letter, receipt or confirmation PDF."
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={submit} loading={saving}>
            {event ? 'Save changes' : 'Track event'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Field label="Title">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. HackVerse 2027 application" autoFocus maxLength={160} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Organisation">
            <Input value={org} onChange={(e) => setOrg(e.target.value)} placeholder="Optional" maxLength={120} />
          </Field>
          <Field label="Date">
            <div className="relative">
              <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-900/30" />
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="pl-9" />
            </div>
          </Field>
        </div>
        <Field label="Status">
          <Select value={status} onChange={(e) => setStatus(e.target.value as EventStatus)}>
            {EVENT_STATUSES.map((value) => (
              <option key={value} value={value}>
                {STATUS_STYLES[value].label}
              </option>
            ))}
          </Select>
        </Field>
        <div>
          <span className="label">Accent</span>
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
        <Field label="Notes">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Round, contact, next steps…" maxLength={3000} className="min-h-[76px]" />
        </Field>

        {event ? (
          <Attachments scope="event" ownerId={event.id} onPreview={onPreview} />
        ) : (
          <p className="flex items-start gap-2 rounded-xl border border-dashed border-ink-900/10 bg-cream-50/70 px-3 py-2.5 text-[10.5px] leading-relaxed text-ink-900/40">
            <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-violet-400" />
            Save this event once, then reopen it to attach confirmation PDFs.
          </p>
        )}

        {error ? <p className="rounded-lg bg-coral-50 px-3 py-2 text-xs font-medium text-coral-700">{error}</p> : null}
      </div>
    </Modal>
  )
}
