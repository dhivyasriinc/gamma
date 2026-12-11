import { useEffect, useRef, useState } from 'react'
import {
  ArrowUp,
  CheckCheck,
  Loader2,
  MessageSquareText,
  RotateCcw,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react'
import { useChat } from '@/context/ChatContext'
import { LogoMark } from '@/components/layout/Logo'
import { cn } from '@/lib/utils'
import type { ChatMessage } from '@/types'

const SUGGESTIONS = [
  'Schedule a design review on Friday at 3pm',
  'Move my Friday task to next Tuesday',
  'Highlight Dec 11 in purple',
  'What events do I have coming up?',
]

function RichText({ text }: { text: string }) {
  return (
    <div className="space-y-1">
      {text.split('\n').map((line, lineIndex) => (
        <p key={lineIndex} className={cn(line.trim() === '' && 'h-1')}>
          {line.split(/(\*\*[^*]+\*\*)/g).map((part, index) => {
            if (part.startsWith('**') && part.endsWith('**')) {
              return (
                <strong key={index} className="font-semibold text-ink-900">
                  {part.slice(2, -2)}
                </strong>
              )
            }
            return <span key={index}>{part}</span>
          })}
        </p>
      ))}
    </div>
  )
}

function ActionConfirmation({ message }: { message: ChatMessage }) {
  if (!message.action) return null
  return (
    <div className="mt-2 flex items-start gap-2 rounded-xl border border-emerald-200/70 bg-emerald-50/80 px-2.5 py-2">
      <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-500 text-white">
        <CheckCheck className="h-3 w-3" />
      </span>
      <div className="min-w-0">
        <p className="text-[11.5px] font-semibold text-emerald-800">{message.action.label}</p>
        {message.action.detail ? <p className="mt-0.5 text-[11px] leading-snug text-emerald-700/75">{message.action.detail}</p> : null}
      </div>
    </div>
  )
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const mine = message.role === 'user'
  if (mine) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-ink-800 px-3.5 py-2.5 text-[13px] leading-relaxed text-white/95 shadow-sm">
          {message.content}
        </div>
      </div>
    )
  }
  return (
    <div className="flex items-start gap-2.5">
      <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-ink-900/[0.04] ring-1 ring-ink-900/[0.06]">
        <LogoMark className="h-5 w-5" />
      </span>
      <div className="min-w-0 max-w-[calc(100%-38px)]">
        <div className="rounded-2xl rounded-tl-md border border-ink-900/[0.07] bg-white px-3.5 py-2.5 text-[13px] leading-relaxed text-ink-900/75 shadow-sm">
          <RichText text={message.content} />
          <ActionConfirmation message={message} />
        </div>
        <p className="mt-1 pl-1 text-[10px] text-ink-900/25">Gamma AI · just now</p>
      </div>
    </div>
  )
}

export function ChatThread({ onClose, docked = false }: { onClose?: () => void; docked?: boolean }) {
  const { messages, loading, sending, send, clear } = useChat()
  const [value, setValue] = useState('')
  const scroller = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const node = scroller.current
    if (node) node.scrollTo({ top: node.scrollHeight, behavior: 'smooth' })
  }, [messages.length, sending])

  const submit = () => {
    const text = value.trim()
    if (!text || sending) return
    setValue('')
    void send(text)
    input.current?.focus()
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 border-b border-ink-900/[0.07] px-4 py-3.5">
        <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-ink-800">
          <LogoMark className="h-6 w-6" />
          <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-400" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-[13px] font-semibold text-ink-900">
            Gamma AI <Sparkles className="h-3 w-3 text-coral-500" />
          </p>
          <p className="text-[10.5px] text-ink-900/40">Calendar-aware assistant · online</p>
        </div>
        <button
          type="button"
          onClick={() => void clear()}
          className="icon-btn h-7 w-7"
          title="Clear conversation"
          aria-label="Clear conversation"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
        {onClose ? (
          <button type="button" onClick={onClose} className="icon-btn h-7 w-7" aria-label="Close assistant">
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      <div ref={scroller} className="min-h-0 flex-1 space-y-3.5 overflow-y-auto overscroll-contain px-4 py-4">
        {loading ? (
          <div className="flex h-full items-center justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-ink-900/25" />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col justify-center">
            <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-coral-500 to-coral-600 text-white shadow-glow">
              <Wand2 className="h-5 w-5" />
            </div>
            <p className="text-center font-display text-[15px] font-semibold text-ink-900">Ask Gamma to run your day</p>
            <p className="mx-auto mt-1 max-w-[30ch] text-center text-[11.5px] leading-relaxed text-ink-900/45">
              Schedule, reschedule, colour your calendar or ask what’s coming up. Changes land instantly.
            </p>
            <div className="mt-4 space-y-1.5">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => void send(suggestion)}
                  className="flex w-full items-center gap-2 rounded-xl border border-ink-900/[0.07] bg-white px-3 py-2 text-left text-[11.5px] font-medium text-ink-900/60 transition hover:border-coral-200 hover:bg-coral-50/40 hover:text-ink-900"
                >
                  <MessageSquareText className="h-3.5 w-3.5 shrink-0 text-coral-400" />
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((message) => <MessageBubble key={message.id} message={message} />)
        )}
        {sending ? (
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-ink-900/[0.04] ring-1 ring-ink-900/[0.06]">
              <LogoMark className="h-5 w-5" />
            </span>
            <div className="flex items-center gap-1 rounded-2xl rounded-tl-md border border-ink-900/[0.07] bg-white px-3.5 py-3 shadow-sm">
              {[0, 1, 2].map((dot) => (
                <span
                  key={dot}
                  className="h-1.5 w-1.5 animate-typing-dot rounded-full bg-ink-900/30"
                  style={{ animationDelay: `${dot * 0.15}s` }}
                />
              ))}
            </div>
          </div>
        ) : null}
      </div>

      <div className={cn('border-t border-ink-900/[0.07] bg-white/70 px-3 py-3', docked && 'pb-3')}>
        <div className="flex items-end gap-2 rounded-2xl border border-ink-900/10 bg-white p-1.5 pl-3 shadow-sm transition focus-within:border-coral-300 focus-within:ring-4 focus-within:ring-coral-500/10">
          <textarea
            ref={input}
            rows={1}
            value={value}
            onChange={(event) => {
              setValue(event.target.value)
              event.target.style.height = 'auto'
              event.target.style.height = `${Math.min(96, event.target.scrollHeight)}px`
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                submit()
              }
            }}
            placeholder="Ask Gamma anything…"
            className="max-h-24 min-h-[24px] flex-1 resize-none bg-transparent py-1.5 text-[13px] text-ink-900 outline-none placeholder:text-ink-900/30"
            maxLength={1000}
          />
          <button
            type="button"
            onClick={submit}
            disabled={!value.trim() || sending}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-coral-500 text-white transition hover:bg-coral-600 disabled:opacity-40"
            aria-label="Send message"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-1.5 text-center text-[9.5px] text-ink-900/25">
          Enter to send · Shift + Enter for a new line · demo data only
        </p>
      </div>
    </div>
  )
}
