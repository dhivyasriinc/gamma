import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { api, ApiError } from '@/lib/api'
import { todayISO } from '@/lib/utils'
import type { ActionPayload, ChatMessage } from '@/types'
import { useAuth } from './AuthContext'
import { useToast } from './ToastContext'
import { useWorkspace } from './WorkspaceContext'

interface ChatContextValue {
  messages: ChatMessage[]
  loading: boolean
  sending: boolean
  open: boolean
  openChat: () => void
  closeChat: () => void
  send: (message: string) => Promise<void>
  clear: () => Promise<void>
}

const ChatContext = createContext<ChatContextValue | null>(null)

export function ChatProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const { refresh } = useWorkspace()
  const { error: toastError, info } = useToast()
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [loading, setLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    let cancelled = false
    if (!user) {
      setMessages([])
      setOpen(false)
      return () => {
        cancelled = true
      }
    }
    setLoading(true)
    api
      .get<{ messages: ChatMessage[] }>('/chat')
      .then((result) => {
        if (!cancelled) setMessages(result.messages)
      })
      .catch(() => {
        if (!cancelled) setMessages([])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [user?.id])

  const send = useCallback(
    async (message: string) => {
      const text = message.trim()
      if (!text || sending) return
      const optimistic: ChatMessage = {
        id: `pending-${Date.now()}`,
        role: 'user',
        content: text,
        action: null,
        createdAt: new Date().toISOString(),
      }
      setMessages((current) => [...current, optimistic])
      setSending(true)
      try {
        const result = await api.post<{
          reply: string
          action: ActionPayload | null
          userMessage: ChatMessage
          assistantMessage: ChatMessage
        }>('/chat', { message: text, localDate: todayISO() })
        setMessages((current) => [
          ...current.filter((item) => item.id !== optimistic.id),
          result.userMessage,
          result.assistantMessage,
        ])
        if (result.action) void refresh(true)
      } catch (cause) {
        setMessages((current) => current.filter((item) => item.id !== optimistic.id))
        const messageText = cause instanceof ApiError ? cause.message : 'Gamma could not respond just now.'
        toastError('Message not sent', messageText)
      } finally {
        setSending(false)
      }
    },
    [refresh, sending, toastError],
  )

  const clear = useCallback(async () => {
    await api.del('/chat')
    setMessages([])
    info('Conversation cleared', 'Your calendar and notes are untouched.')
  }, [info])

  const value = useMemo<ChatContextValue>(
    () => ({
      messages,
      loading,
      sending,
      open,
      openChat: () => setOpen(true),
      closeChat: () => setOpen(false),
      send,
      clear,
    }),
    [messages, loading, sending, open, send, clear],
  )

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>
}

export function useChat() {
  const context = useContext(ChatContext)
  if (!context) throw new Error('useChat must be used inside ChatProvider')
  return context
}
