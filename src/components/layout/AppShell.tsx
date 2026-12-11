import { Outlet } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'
import { BottomNav } from './BottomNav'
import { ChatDrawer } from '@/components/chat/ChatDrawer'
import { useChat } from '@/context/ChatContext'
import { cn } from '@/lib/utils'

function AskAiButton() {
  const { open, openChat } = useChat()
  return (
    <button
      type="button"
      onClick={openChat}
      className={cn(
        'fixed bottom-[86px] right-4 z-30 inline-flex items-center gap-2 rounded-full bg-ink-900 py-2.5 pl-3 pr-4 text-[12px] font-semibold text-white shadow-lift transition hover:bg-ink-800 active:scale-95 lg:bottom-6 lg:right-6',
        open && 'pointer-events-none opacity-0',
      )}
      aria-label="Open Gamma AI assistant"
    >
      <span className="grid h-6 w-6 place-items-center rounded-full bg-coral-500">
        <Sparkles className="h-3 w-3" />
      </span>
      Ask AI
    </button>
  )
}

export function AppShell() {
  return (
    <div className="relative min-h-[100dvh] bg-cream-100">
      <Sidebar />
      <div className="flex min-h-[100dvh] flex-col lg:pl-[258px]">
        <Topbar />
        <main className="mx-auto w-full max-w-[1560px] flex-1 px-4 pb-24 pt-4 sm:px-6 sm:pt-6 lg:px-8 lg:pb-10">
          <Outlet />
        </main>
      </div>
      <AskAiButton />
      <BottomNav />
      <ChatDrawer />
    </div>
  )
}
