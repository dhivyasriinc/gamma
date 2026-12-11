import { useEffect, useState } from 'react'
import { Pin, PinOff } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Field, Input, Textarea } from '@/components/ui/Field'
import { Attachments } from './Attachments'
import { useWorkspace } from '@/context/WorkspaceContext'
import { useToast } from '@/context/ToastContext'
import { TONE_LIST, TONES, cn } from '@/lib/utils'
import type { Note, PdfFile, Tone } from '@/types'

export function NoteModal({
  open,
  onClose,
  note,
  onPreview,
}: {
  open: boolean
  onClose: () => void
  note: Note | null
  onPreview: (pdf: PdfFile) => void
}) {
  const { saveNote } = useWorkspace()
  const { success } = useToast()
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [color, setColor] = useState<Tone>('amber')
  const [pinned, setPinned] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setTitle(note?.title ?? '')
    setBody(note?.body ?? '')
    setColor(note?.color ?? 'amber')
    setPinned(note?.pinned ?? false)
    setError(null)
    setSaving(false)
  }, [open, note])

  const submit = async () => {
    if (!title.trim() && !body.trim()) {
      setError('Add a title or a few words first.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      await saveNote({ title: title.trim(), body: body.trim(), color, pinned }, note?.id)
      success(note ? 'Note saved' : 'Note added', title.trim() || 'Short note')
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save that note.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={note ? 'Edit short note' : 'New short note'}
      description="Quick thoughts, reminders and context — attach a PDF if it belongs somewhere."
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={submit} loading={saving}>
            {note ? 'Save changes' : 'Add note'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Field label="Title (optional)">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="A short headline" autoFocus maxLength={120} />
        </Field>
        <Field label="Note">
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write anything — Gamma keeps it private to you."
            maxLength={8000}
            className="min-h-[140px]"
          />
        </Field>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="label">Colour</span>
            <div className="flex gap-2">
              {TONE_LIST.map((tone) => (
                <button
                  key={tone}
                  type="button"
                  onClick={() => setColor(tone)}
                  aria-label={TONES[tone].name}
                  className={cn(
                    'h-7 w-7 rounded-full transition hover:scale-110',
                    TONES[tone].swatch,
                    color === tone && 'ring-2 ring-ink-900 ring-offset-2 ring-offset-cream-50',
                  )}
                />
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPinned((value) => !value)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11.5px] font-semibold transition',
              pinned ? 'border-amber-200 bg-amber-50 text-amber-700' : 'border-ink-900/10 bg-white text-ink-900/45 hover:text-ink-900',
            )}
          >
            {pinned ? <Pin className="h-3.5 w-3.5" /> : <PinOff className="h-3.5 w-3.5" />}
            {pinned ? 'Pinned' : 'Pin note'}
          </button>
        </div>

        {note ? (
          <Attachments scope="note" ownerId={note.id} onPreview={onPreview} />
        ) : (
          <p className="rounded-xl border border-dashed border-ink-900/10 bg-cream-50/70 px-3 py-2.5 text-[10.5px] leading-relaxed text-ink-900/40">
            Save the note once, then reopen it to attach PDFs.
          </p>
        )}

        {error ? <p className="rounded-lg bg-coral-50 px-3 py-2 text-xs font-medium text-coral-700">{error}</p> : null}
      </div>
    </Modal>
  )
}
