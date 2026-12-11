import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowUpRight, CheckSquare, FileText, Loader2, NotebookPen, Search, Sparkles, X } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { api } from '@/lib/api'
import { cn, shortDate } from '@/lib/utils'
import type { SearchResult } from '@/types'

const ICONS = {
  task: CheckSquare,
  event: Sparkles,
  note: NotebookPen,
  pdf: FileText,
  done: CheckSquare,
}

const LABELS = {
  task: 'Task',
  event: 'Event',
  note: 'Note',
  pdf: 'PDF',
  done: 'Done',
}

export function SearchPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [loading, setLoading] = useState(false)
  const [active, setActive] = useState(0)

  useEffect(() => {
    if (!open) {
      setQuery('')
      setResults([])
      setActive(0)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const text = query.trim()
    if (text.length < 2) {
      setResults([])
      setLoading(false)
      return
    }
    const controller = new AbortController()
    setLoading(true)
    const timer = window.setTimeout(() => {
      api
        .get<{ results: SearchResult[] }>(`/workspace/search?q=${encodeURIComponent(text)}`, controller.signal)
        .then((data) => {
          setResults(data.results)
          setActive(0)
        })
        .catch(() => {
          /* aborted or offline */
        })
        .finally(() => setLoading(false))
    }, 220)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [query, open])

  const go = (result: SearchResult) => {
    onClose()
    if (result.type === 'pdf') navigate(`/vault?preview=${result.id}`)
    else if (result.type === 'event' || result.type === 'done') navigate('/notes?tab=events')
    else if (result.type === 'note') navigate('/notes?tab=notes')
    else navigate(`/calendar?date=${result.date ?? ''}`)
  }

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((index) => Math.min(results.length - 1, index + 1))
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((index) => Math.max(0, index - 1))
    }
    if (event.key === 'Enter' && results[active]) {
      event.preventDefault()
      go(results[active])
    }
  }

  return (
    <Modal open={open} onClose={onClose} hideClose bodyClassName="p-0" size="lg">
      <div className="flex items-center gap-3 border-b border-ink-900/[0.07] px-4 py-3.5">
        <Search className="h-4 w-4 shrink-0 text-ink-900/35" />
        <input
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Search tasks, events, notes, PDFs…"
          className="min-w-0 flex-1 bg-transparent text-sm text-ink-900 outline-none placeholder:text-ink-900/30"
          maxLength={80}
        />
        {loading ? <Loader2 className="h-4 w-4 animate-spin text-ink-900/30" /> : null}
        <button type="button" onClick={onClose} className="icon-btn h-7 w-7" aria-label="Close search">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="max-h-[58vh] overflow-y-auto p-2">
        {query.trim().length < 2 ? (
          <div className="px-3 py-8 text-center">
            <p className="text-[13px] font-medium text-ink-900/55">Search your whole workspace</p>
            <p className="mx-auto mt-1 max-w-[38ch] text-[11.5px] leading-relaxed text-ink-900/35">
              Try a task title, an application, a note, or a PDF name. Results are scoped to your account only.
            </p>
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              {['hackathon', 'resume', 'design review', 'applied'].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => setQuery(sample)}
                  className="rounded-full border border-ink-900/10 bg-white px-2.5 py-1 text-[11px] font-medium text-ink-900/50 transition hover:border-coral-200 hover:text-ink-900"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>
        ) : results.length === 0 && !loading ? (
          <p className="px-3 py-10 text-center text-[12.5px] text-ink-900/35">No matches for “{query.trim()}”.</p>
        ) : (
          <ul className="space-y-0.5">
            {results.map((result, index) => {
              const Icon = ICONS[result.type]
              return (
                <li key={`${result.type}-${result.id}`}>
                  <button
                    type="button"
                    onMouseEnter={() => setActive(index)}
                    onClick={() => go(result)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition',
                      index === active ? 'bg-cream-100' : 'hover:bg-cream-50',
                    )}
                  >
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white text-ink-900/45 ring-1 ring-ink-900/[0.06]">
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-[13px] font-medium text-ink-900">{result.title}</span>
                        <span className="shrink-0 rounded bg-ink-900/[0.05] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-ink-900/35">
                          {LABELS[result.type]}
                        </span>
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-ink-900/40">
                        {result.date ? `${shortDate(result.date)} · ${result.subtitle}` : result.subtitle}
                      </span>
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-ink-900/20" />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <div className="flex items-center gap-3 border-t border-ink-900/[0.07] bg-cream-50/60 px-4 py-2 text-[10px] text-ink-900/30">
        <span>
          <kbd className="rounded border border-ink-900/15 bg-white px-1 py-0.5 font-sans">↑</kbd>{' '}
          <kbd className="rounded border border-ink-900/15 bg-white px-1 py-0.5 font-sans">↓</kbd> navigate
        </span>
        <span>
          <kbd className="rounded border border-ink-900/15 bg-white px-1 py-0.5 font-sans">Enter</kbd> open
        </span>
        <span className="ml-auto hidden sm:block">Private to your account</span>
      </div>
    </Modal>
  )
}
