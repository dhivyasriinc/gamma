import { useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  CalendarDays,
  Check,
  CheckCheck,
  ChevronRight,
  FileText,
  Paperclip,
  Pencil,
  Pin,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { Field } from '@/components/ui/Field'
import { EmptyState } from '@/components/ui/EmptyState'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EventModal } from '@/components/notes/EventModal'
import { NoteModal } from '@/components/notes/NoteModal'
import { PdfPreview } from '@/components/vault/PdfPreview'
import { useWorkspace } from '@/context/WorkspaceContext'
import { useToast } from '@/context/ToastContext'
import {
  STATUS_STYLES,
  TONES,
  cn,
  dayLabel,
  formatBytes,
  shortDate,
  todayISO,
} from '@/lib/utils'
import type { DoneItem, EventItem, EventStatus, Note, PdfFile } from '@/types'

type Tab = 'done' | 'events' | 'notes'

const TABS: Array<{ id: Tab; label: string; icon: typeof CheckCheck }> = [
  { id: 'done', label: 'Things I Done', icon: CheckCheck },
  { id: 'events', label: 'Events Applied', icon: Sparkles },
  { id: 'notes', label: 'Short Notes', icon: FileText },
]

export function NotesPage() {
  const { data, loading, addDone, updateDone, deleteDone, saveEvent, deleteEvent, saveNote, deleteNote } = useWorkspace()
  const { success, error: toastError } = useToast()
  const [params, setParams] = useSearchParams()
  const rawTab = params.get('tab') as Tab | null
  const tab: Tab = rawTab === 'events' || rawTab === 'notes' ? rawTab : 'done'
  const [query, setQuery] = useState('')
  const [doneText, setDoneText] = useState('')
  const [doneDate, setDoneDate] = useState(todayISO())
  const [addingDone, setAddingDone] = useState(false)
  const [doneEdit, setDoneEdit] = useState<DoneItem | null>(null)
  const [doneEditText, setDoneEditText] = useState('')
  const [doneEditDate, setDoneEditDate] = useState(todayISO())
  const [eventModal, setEventModal] = useState<{ open: boolean; event: EventItem | null }>({ open: false, event: null })
  const [noteModal, setNoteModal] = useState<{ open: boolean; note: Note | null }>({ open: false, note: null })
  const [pdf, setPdf] = useState<PdfFile | null>(null)
  const [pending, setPending] = useState<{ kind: 'done' | 'event' | 'note'; id: string; label: string } | null>(null)
  const composer = useRef<HTMLInputElement>(null)

  const setTab = (next: Tab) => {
    const nextParams = new URLSearchParams(params)
    nextParams.set('tab', next)
    setParams(nextParams, { replace: true })
    setQuery('')
  }

  const term = query.trim().toLowerCase()

  const doneItems = useMemo(() => {
    if (!data) return []
    return data.done.filter((item) => !term || item.text.toLowerCase().includes(term))
  }, [data, term])

  const doneGroups = useMemo(() => {
    const groups = new Map<string, DoneItem[]>()
    doneItems.forEach((item) => {
      const list = groups.get(item.date) ?? []
      list.push(item)
      groups.set(item.date, list)
    })
    return Array.from(groups.entries()).sort((a, b) => b[0].localeCompare(a[0]))
  }, [doneItems])

  const events = useMemo(() => {
    if (!data) return []
    return data.events
      .filter((event) => !term || `${event.title} ${event.org} ${event.notes}`.toLowerCase().includes(term))
      .sort((a, b) => a.date.localeCompare(b.date))
  }, [data, term])

  const notes = useMemo(() => {
    if (!data) return []
    return data.notes.filter((note) => !term || `${note.title} ${note.body}`.toLowerCase().includes(term))
  }, [data, term])

  const attachmentsFor = (scope: 'note' | 'event', ownerId: string) =>
    data?.pdfs.filter((item) => item.scope === scope && item.ownerId === ownerId) ?? []

  const logDone = async () => {
    const text = doneText.trim()
    if (!text) return
    setAddingDone(true)
    try {
      await addDone(text, doneDate)
      setDoneText('')
      success('Logged it', 'Added to Things I Done.')
    } catch (cause) {
      toastError('Could not log that', cause instanceof Error ? cause.message : undefined)
    } finally {
      setAddingDone(false)
    }
  }

  const beginDoneEdit = (item: DoneItem) => {
    setDoneEdit(item)
    setDoneEditText(item.text)
    setDoneEditDate(item.date)
  }

  const saveDoneEdit = async () => {
    if (!doneEdit || !doneEditText.trim()) return
    try {
      await updateDone(doneEdit.id, { text: doneEditText.trim(), date: doneEditDate })
      setDoneEdit(null)
      success('Log updated')
    } catch (cause) {
      toastError('Could not update that log', cause instanceof Error ? cause.message : undefined)
    }
  }

  const changeEventStatus = async (event: EventItem, status: EventStatus) => {
    try {
      await saveEvent(
        { title: event.title, org: event.org, date: event.date, status, notes: event.notes, color: event.color },
        event.id,
      )
      success('Status updated', `${event.title} · ${STATUS_STYLES[status].label}`)
    } catch (cause) {
      toastError('Could not update status', cause instanceof Error ? cause.message : undefined)
    }
  }

  const togglePin = async (note: Note) => {
    try {
      await saveNote({ title: note.title, body: note.body, color: note.color, pinned: !note.pinned }, note.id)
      success(note.pinned ? 'Note unpinned' : 'Note pinned')
    } catch (cause) {
      toastError('Could not update note', cause instanceof Error ? cause.message : undefined)
    }
  }

  const confirmDelete = async () => {
    if (!pending) return
    try {
      if (pending.kind === 'done') await deleteDone(pending.id)
      if (pending.kind === 'event') await deleteEvent(pending.id)
      if (pending.kind === 'note') await deleteNote(pending.id)
      success(pending.kind === 'done' ? 'Log removed' : pending.kind === 'event' ? 'Event removed' : 'Note deleted', pending.label)
      setPending(null)
    } catch (cause) {
      toastError('Could not delete', cause instanceof Error ? cause.message : undefined)
    }
  }

  const counts = {
    done: data?.done.length ?? 0,
    events: data?.events.length ?? 0,
    notes: data?.notes.length ?? 0,
  }

  const addNew = () => {
    if (tab === 'events') setEventModal({ open: true, event: null })
    else if (tab === 'notes') setNoteModal({ open: true, note: null })
    else composer.current?.focus()
  }

  if (loading && !data) {
    return (
      <div className="space-y-5">
        <div className="skeleton h-14 w-2/3 max-w-md" />
        <div className="skeleton h-11 w-full max-w-xl" />
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="card h-40 p-5">
            <div className="skeleton h-4 w-32" />
          </div>
          <div className="card h-40 p-5">
            <div className="skeleton h-4 w-32" />
          </div>
        </div>
      </div>
    )
  }

  if (!data) return null

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-900/35">Short Notes & Logs</p>
          <h2 className="mt-1.5 font-display text-[25px] font-semibold tracking-[-0.03em] text-ink-900 sm:text-[30px]">
            Small logs, calm context.
          </h2>
          <p className="mt-1.5 max-w-xl text-[12.5px] leading-relaxed text-ink-900/45">
            Wins, applications and quick thoughts — each one private, searchable and attachable.
          </p>
        </div>
        <Button onClick={addNew} icon={<Plus className="h-4 w-4" />}>
          {tab === 'events' ? 'Track event' : tab === 'notes' ? 'New note' : 'Log a win'}
        </Button>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex w-full gap-1 rounded-2xl border border-ink-900/[0.07] bg-white p-1 sm:w-auto">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                'flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[11.5px] font-semibold transition sm:flex-none',
                tab === item.id ? 'bg-ink-900 text-white shadow-sm' : 'text-ink-900/45 hover:bg-cream-50 hover:text-ink-900',
              )}
            >
              <item.icon className="h-3.5 w-3.5" />
              <span className="whitespace-nowrap">{item.label}</span>
              <span className={cn('rounded-full px-1.5 py-0.5 text-[9px]', tab === item.id ? 'bg-white/15 text-white/75' : 'bg-ink-900/[0.05] text-ink-900/40')}>
                {counts[item.id]}
              </span>
            </button>
          ))}
        </div>

        <div className="relative ml-auto w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-900/30" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={`Search ${tab === 'done' ? 'logs' : tab === 'events' ? 'events' : 'notes'}…`}
            className="h-10 pl-9 text-[12px]"
          />
        </div>
      </div>

      {/* Things I Done */}
      {tab === 'done' ? (
        <div className="space-y-4">
          <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-end sm:p-5">
            <Field label="Log something you finished" className="flex-1">
              <Input
                ref={composer}
                value={doneText}
                onChange={(event) => setDoneText(event.target.value)}
                placeholder="e.g. Shipped the vault redesign"
                maxLength={280}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void logDone()
                }}
              />
            </Field>
            <Field label="Date" className="sm:w-40">
              <Input type="date" value={doneDate} onChange={(event) => setDoneDate(event.target.value)} />
            </Field>
            <Button onClick={logDone} loading={addingDone} disabled={!doneText.trim()} className="sm:mb-0.5">
              Log win
            </Button>
          </div>

          {doneGroups.length === 0 ? (
            <EmptyState
              icon={<CheckCheck />}
              title={term ? 'No matching wins' : 'Your wins will live here'}
              description={term ? 'Try a different word.' : 'Tick a task on the calendar or log a small win above. Every entry is a receipt of progress.'}
            />
          ) : (
            doneGroups.map(([date, items]) => (
              <section key={date} className="card overflow-hidden">
                <div className="flex items-center gap-2 border-b border-ink-900/[0.06] bg-cream-50/60 px-4 py-2.5">
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-emerald-500 text-white">
                    <Check className="h-3 w-3" />
                  </span>
                  <p className="text-[11.5px] font-semibold text-ink-900/60">{dayLabel(date)}</p>
                  <span className="ml-auto text-[10px] text-ink-900/30">{items.length} logged</span>
                </div>
                <ul className="divide-y divide-ink-900/[0.05]">
                  {items.map((item) => (
                    <li key={item.id} className="group flex items-center gap-3 px-4 py-2.5">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                      <p className="min-w-0 flex-1 truncate text-[13px] text-ink-900/75">{item.text}</p>
                      {item.sourceId ? <span className="chip shrink-0 bg-emerald-50 text-emerald-700 ring-emerald-200">from task</span> : null}
                      <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
                        <button type="button" onClick={() => beginDoneEdit(item)} className="icon-btn h-7 w-7" aria-label="Edit log">
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPending({ kind: 'done', id: item.id, label: item.text })}
                          className="icon-btn h-7 w-7 hover:text-coral-600"
                          aria-label="Delete log"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </div>
      ) : null}

      {/* Events Applied */}
      {tab === 'events' ? (
        events.length === 0 ? (
          <EmptyState
            icon={<Sparkles />}
            title={term ? 'No matching events' : 'Track your first application'}
            description={term ? 'Try another keyword.' : 'Hackathons, grants, jobs — keep the status honest and the confirmation PDFs close.'}
            action={<Button size="sm" onClick={() => setEventModal({ open: true, event: null })} icon={<Plus className="h-3.5 w-3.5" />}>Track event</Button>}
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {events.map((event) => {
              const status = STATUS_STYLES[event.status]
              const files = attachmentsFor('event', event.id)
              return (
                <article key={event.id} className="card group relative overflow-hidden p-4 sm:p-5">
                  <span className={cn('absolute inset-x-0 top-0 h-1', TONES[event.color]?.bar ?? 'bg-violet-500')} />
                  <div className="flex items-start gap-3 pt-1">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-500">
                      <Sparkles className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-[14px] font-semibold text-ink-900">{event.title}</h3>
                      <p className="truncate text-[11px] text-ink-900/40">{event.org || 'Personal track'}</p>
                    </div>
                    <span className={cn('chip shrink-0', status.className)}>{status.label}</span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-ink-900/40">
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays className="h-3 w-3" /> {shortDate(event.date)} · {dayLabel(event.date)}
                    </span>
                    {files.length ? (
                      <span className="inline-flex items-center gap-1">
                        <Paperclip className="h-3 w-3" /> {files.length} PDF{files.length === 1 ? '' : 's'}
                      </span>
                    ) : null}
                  </div>

                  {event.notes ? <p className="mt-2 line-clamp-2 text-[11.5px] leading-relaxed text-ink-900/50">{event.notes}</p> : null}

                  {files.length ? (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {files.map((file) => (
                        <button
                          key={file.id}
                          type="button"
                          onClick={() => setPdf(file)}
                          className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-ink-900/[0.08] bg-cream-50 px-2 py-1 text-[10px] font-medium text-ink-900/55 transition hover:border-sky-200 hover:text-sky-600"
                        >
                          <FileText className="h-3 w-3 shrink-0 text-sky-500" />
                          <span className="max-w-[150px] truncate">{file.name}</span>
                          <span className="text-ink-900/25">{formatBytes(file.size)}</span>
                        </button>
                      ))}
                    </div>
                  ) : null}

                  <div className="mt-3.5 flex items-center gap-2 border-t border-ink-900/[0.06] pt-3">
                    <select
                      value={event.status}
                      onChange={(event_) => void changeEventStatus(event, event_.target.value as EventStatus)}
                      className="rounded-lg border border-ink-900/10 bg-white px-2 py-1.5 text-[10.5px] font-medium text-ink-900/60 outline-none transition focus:border-violet-300"
                      aria-label="Update status"
                    >
                      {(Object.keys(STATUS_STYLES) as EventStatus[]).map((value) => (
                        <option key={value} value={value}>
                          {STATUS_STYLES[value].label}
                        </option>
                      ))}
                    </select>
                    <div className="ml-auto flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => setEventModal({ open: true, event })}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[10.5px] font-semibold text-ink-900/45 transition hover:bg-cream-50 hover:text-ink-900"
                      >
                        <Pencil className="h-3 w-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setPending({ kind: 'event', id: event.id, label: event.title })}
                        className="icon-btn h-7 w-7 hover:text-coral-600"
                        aria-label="Delete event"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )
      ) : null}

      {/* Notes */}
      {tab === 'notes' ? (
        notes.length === 0 ? (
          <EmptyState
            icon={<FileText />}
            title={term ? 'No matching notes' : 'No short notes yet'}
            description={term ? 'Try another keyword.' : 'Capture a thought before it disappears. Pin the ones that keep mattering.'}
            action={<Button size="sm" onClick={() => setNoteModal({ open: true, note: null })} icon={<Plus className="h-3.5 w-3.5" />}>New note</Button>}
          />
        ) : (
          <div className="columns-1 gap-4 sm:columns-2 xl:columns-3 [&>*]:mb-4">
            {notes.map((note) => {
              const files = attachmentsFor('note', note.id)
              return (
                <article
                  key={note.id}
                  className="card group relative break-inside-avoid overflow-hidden p-4 transition hover:shadow-lift"
                >
                  <span className={cn('absolute inset-y-0 left-0 w-1', TONES[note.color]?.bar ?? 'bg-amber-400')} />
                  <div className="flex items-start gap-2 pl-2">
                    <h3 className="min-w-0 flex-1 font-display text-[14px] font-semibold leading-snug text-ink-900">
                      {note.title || 'Untitled note'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => void togglePin(note)}
                      className={cn('grid h-6 w-6 shrink-0 place-items-center rounded-md transition', note.pinned ? 'text-amber-600' : 'text-ink-900/20 hover:text-ink-900/50')}
                      aria-label={note.pinned ? 'Unpin note' : 'Pin note'}
                      title={note.pinned ? 'Unpin' : 'Pin'}
                    >
                      <Pin className={cn('h-3.5 w-3.5', note.pinned && 'fill-amber-500')} />
                    </button>
                  </div>
                  {note.body ? (
                    <p className="mt-1.5 whitespace-pre-wrap pl-2 text-[11.5px] leading-relaxed text-ink-900/55 line-clamp-6">{note.body}</p>
                  ) : null}

                  {files.length ? (
                    <div className="mt-2.5 flex flex-wrap gap-1.5 pl-2">
                      {files.map((file) => (
                        <button
                          key={file.id}
                          type="button"
                          onClick={() => setPdf(file)}
                          className="inline-flex max-w-full items-center gap-1 rounded-md bg-cream-100/80 px-1.5 py-1 text-[9.5px] font-medium text-ink-900/50 transition hover:text-sky-600"
                        >
                          <FileText className="h-2.5 w-2.5 text-sky-500" />
                          <span className="max-w-[120px] truncate">{file.name}</span>
                        </button>
                      ))}
                    </div>
                  ) : null}

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-ink-900/[0.06] pt-2.5 pl-2">
                    <span className="text-[9.5px] text-ink-900/30">Updated {shortDate(note.updatedAt.slice(0, 10))}</span>
                    <div className="flex items-center gap-0.5">
                      <button type="button" onClick={() => setNoteModal({ open: true, note })} className="icon-btn h-7 w-7" aria-label="Edit note">
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPending({ kind: 'note', id: note.id, label: note.title || 'Untitled note' })}
                        className="icon-btn h-7 w-7 hover:text-coral-600"
                        aria-label="Delete note"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                      <button type="button" onClick={() => setNoteModal({ open: true, note })} className="icon-btn h-7 w-7" aria-label="Open note">
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )
      ) : null}

      <EventModal open={eventModal.open} event={eventModal.event} onClose={() => setEventModal({ open: false, event: null })} onPreview={setPdf} />
      <NoteModal open={noteModal.open} note={noteModal.note} onClose={() => setNoteModal({ open: false, note: null })} onPreview={setPdf} />
      <PdfPreview pdf={pdf} onClose={() => setPdf(null)} />

      <Modal
        open={Boolean(doneEdit)}
        onClose={() => setDoneEdit(null)}
        title="Edit log entry"
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setDoneEdit(null)}>
              Cancel
            </Button>
            <Button onClick={saveDoneEdit} disabled={!doneEditText.trim()}>
              Save
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <Field label="What did you do?">
            <Input value={doneEditText} onChange={(event) => setDoneEditText(event.target.value)} maxLength={280} autoFocus />
          </Field>
          <Field label="Date">
            <Input type="date" value={doneEditDate} onChange={(event) => setDoneEditDate(event.target.value)} />
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(pending)}
        title="Are you sure?"
        description={pending ? `“${pending.label}” will be permanently removed.` : ''}
        confirmLabel="Delete"
        onClose={() => setPending(null)}
        onConfirm={confirmDelete}
      />
    </div>
  )
}
