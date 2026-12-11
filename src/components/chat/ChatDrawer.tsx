import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { ChatThread } from './ChatThread'
import { useChat } from '@/context/ChatContext'

export function ChatDrawer() {
  const { open, closeChat } = useChat()

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeChat()
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [open, closeChat])

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-[75]">
      <button
        type="button"
        aria-label="Close assistant"
        onClick={closeChat}
        className="absolute inset-0 cursor-default bg-ink-950/40 backdrop-blur-[2px] animate-fade-in"
      />
      <div className="absolute inset-x-0 bottom-0 flex h-[90dvh] animate-slide-up flex-col overflow-hidden rounded-t-[26px] border border-ink-900/10 bg-cream-50 shadow-sheet sm:inset-y-0 sm:left-auto sm:right-0 sm:h-full sm:w-[420px] sm:animate-fade-in sm:rounded-none sm:border-y-0 sm:border-r-0 sm:shadow-lift">
        <div className="mx-auto mt-2 h-1 w-9 rounded-full bg-ink-900/15 sm:hidden" />
        <ChatThread onClose={closeChat} />
      </div>
    </div>,
    document.body,
  )
}

export function ChatDock({ className }: { className?: string }) {
  return (
    <aside className={className}>
      <div className="card flex h-[calc(100dvh-7.25rem)] flex-col overflow-hidden">
        <ChatThread docked />
      </div>
    </aside>
  )
}
