import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { api, ApiError } from '@/lib/api'
import { sortTasks } from '@/lib/utils'
import { useAuth } from './AuthContext'
import type {
  Credential,
  DoneItem,
  EventItem,
  Highlight,
  Note,
  PdfFile,
  Settings,
  Task,
  Tone,
  User,
  Workspace,
} from '@/types'

interface SaveEventInput {
  title: string
  org: string
  date: string
  status: EventItem['status']
  notes: string
  color: Tone
}

interface SaveNoteInput {
  title: string
  body: string
  color: Tone
  pinned: boolean
}

interface WorkspaceContextValue {
  data: Workspace | null
  loading: boolean
  refreshing: boolean
  error: string | null
  refresh: (quiet?: boolean) => Promise<void>
  createTask: (input: { title: string; date: string; time?: string | null; color?: Tone; priority?: Task['priority']; notes?: string }) => Promise<Task>
  updateTask: (id: string, patch: Partial<Pick<Task, 'title' | 'notes' | 'date' | 'time' | 'color' | 'priority' | 'done'>>) => Promise<Task>
  deleteTask: (id: string) => Promise<void>
  toggleTask: (task: Task, done: boolean) => Promise<void>
  setHighlight: (date: string, color: Tone, label?: string) => Promise<Highlight>
  clearHighlight: (date: string) => Promise<void>
  addDone: (text: string, date?: string) => Promise<DoneItem>
  updateDone: (id: string, patch: { text?: string; date?: string }) => Promise<DoneItem>
  deleteDone: (id: string) => Promise<void>
  saveEvent: (input: SaveEventInput, id?: string) => Promise<EventItem>
  deleteEvent: (id: string) => Promise<void>
  saveNote: (input: SaveNoteInput, id?: string) => Promise<Note>
  deleteNote: (id: string) => Promise<void>
  uploadPdf: (file: File, options?: { scope?: PdfFile['scope']; ownerId?: string | null; name?: string }) => Promise<PdfFile>
  renamePdf: (id: string, name: string) => Promise<PdfFile>
  deletePdf: (id: string) => Promise<void>
  saveCredential: (input: { label: string; blob: string }, id?: string) => Promise<Credential>
  deleteCredential: (id: string) => Promise<void>
  saveSettings: (patch: Partial<Settings>) => Promise<Settings>
  setUser: (user: User) => void
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null)

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [data, setData] = useState<Workspace | null>(null)
  const [loading, setLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const seq = useRef(0)

  const refresh = useCallback(
    async (quiet = false) => {
      if (!user) {
        setData(null)
        return
      }
      const requestId = ++seq.current
      if (!quiet) setLoading(true)
      setRefreshing(true)
      try {
        const next = await api.get<Workspace>('/workspace')
        if (seq.current === requestId) {
          setData(next)
          setError(null)
        }
      } catch (cause) {
        if (seq.current === requestId) {
          const message = cause instanceof ApiError ? cause.message : 'Could not load your workspace.'
          setError(message)
          if (!quiet) setData(null)
        }
      } finally {
        if (seq.current === requestId) {
          setLoading(false)
          setRefreshing(false)
        }
      }
    },
    [user],
  )

  useEffect(() => {
    if (user) {
      void refresh(false)
    } else {
      seq.current += 1
      setData(null)
      setLoading(false)
      setError(null)
    }
  }, [user?.id, refresh, user])

  const patchData = useCallback((updater: (current: Workspace) => Workspace) => {
    setData((current) => (current ? updater(current) : current))
  }, [])

  const createTask = useCallback<WorkspaceContextValue['createTask']>(
    async (input) => {
      const result = await api.post<{ task: Task }>('/workspace/tasks', {
        title: input.title,
        date: input.date,
        time: input.time ?? null,
        color: input.color ?? 'slate',
        priority: input.priority ?? 'normal',
        notes: input.notes ?? '',
      })
      patchData((current) => ({ ...current, tasks: sortTasks([...current.tasks, result.task]) }))
      return result.task
    },
    [patchData],
  )

  const updateTask = useCallback<WorkspaceContextValue['updateTask']>(
    async (id, patch) => {
      const result = await api.patch<{ task: Task }>(`/workspace/tasks/${id}`, patch)
      patchData((current) => ({
        ...current,
        tasks: sortTasks(current.tasks.map((task) => (task.id === id ? result.task : task))),
      }))
      if (patch.done !== undefined) void refresh(true)
      return result.task
    },
    [patchData, refresh],
  )

  const deleteTask = useCallback<WorkspaceContextValue['deleteTask']>(
    async (id) => {
      await api.del(`/workspace/tasks/${id}`)
      patchData((current) => ({
        ...current,
        tasks: current.tasks.filter((task) => task.id !== id),
        done: current.done.filter((item) => item.sourceId !== id),
      }))
    },
    [patchData],
  )

  const toggleTask = useCallback<WorkspaceContextValue['toggleTask']>(
    async (task, done) => {
      patchData((current) => ({
        ...current,
        tasks: current.tasks.map((item) => (item.id === task.id ? { ...item, done } : item)),
      }))
      try {
        await api.patch(`/workspace/tasks/${task.id}`, { done })
        void refresh(true)
      } catch (cause) {
        patchData((current) => ({
          ...current,
          tasks: current.tasks.map((item) => (item.id === task.id ? { ...item, done: task.done } : item)),
        }))
        throw cause
      }
    },
    [patchData, refresh],
  )

  const setHighlight = useCallback<WorkspaceContextValue['setHighlight']>(
    async (date, color, label = '') => {
      const result = await api.put<{ highlight: Highlight }>('/workspace/highlights', { date, color, label })
      patchData((current) => ({
        ...current,
        highlights: [...current.highlights.filter((item) => item.date !== date), result.highlight],
      }))
      return result.highlight
    },
    [patchData],
  )

  const clearHighlight = useCallback<WorkspaceContextValue['clearHighlight']>(
    async (date) => {
      await api.del(`/workspace/highlights/${date}`)
      patchData((current) => ({ ...current, highlights: current.highlights.filter((item) => item.date !== date) }))
    },
    [patchData],
  )

  const addDone = useCallback<WorkspaceContextValue['addDone']>(
    async (text, date) => {
      const result = await api.post<{ item: DoneItem }>('/workspace/done', { text, date })
      patchData((current) => ({ ...current, done: [result.item, ...current.done] }))
      return result.item
    },
    [patchData],
  )

  const deleteDone = useCallback<WorkspaceContextValue['deleteDone']>(
    async (id) => {
      await api.del(`/workspace/done/${id}`)
      patchData((current) => ({ ...current, done: current.done.filter((item) => item.id !== id) }))
    },
    [patchData],
  )

  const updateDone = useCallback<WorkspaceContextValue['updateDone']>(
    async (id, patch) => {
      const result = await api.patch<{ item: DoneItem }>(`/workspace/done/${id}`, patch)
      patchData((current) => ({ ...current, done: current.done.map((item) => (item.id === id ? result.item : item)) }))
      return result.item
    },
    [patchData],
  )

  const saveEvent = useCallback<WorkspaceContextValue['saveEvent']>(
    async (input, id) => {
      const result = id
        ? await api.patch<{ event: EventItem }>(`/workspace/events/${id}`, input)
        : await api.post<{ event: EventItem }>('/workspace/events', input)
      patchData((current) => ({
        ...current,
        events: id
          ? current.events.map((item) => (item.id === id ? result.event : item))
          : [...current.events, result.event],
      }))
      return result.event
    },
    [patchData],
  )

  const deleteEvent = useCallback<WorkspaceContextValue['deleteEvent']>(
    async (id) => {
      await api.del(`/workspace/events/${id}`)
      patchData((current) => ({
        ...current,
        events: current.events.filter((item) => item.id !== id),
        pdfs: current.pdfs.map((pdf) => (pdf.scope === 'event' && pdf.ownerId === id ? { ...pdf, scope: 'vault', ownerId: null } : pdf)),
      }))
    },
    [patchData],
  )

  const saveNote = useCallback<WorkspaceContextValue['saveNote']>(
    async (input, id) => {
      const result = id
        ? await api.patch<{ note: Note }>(`/workspace/notes/${id}`, input)
        : await api.post<{ note: Note }>('/workspace/notes', input)
      patchData((current) => {
        const notes = id
          ? current.notes.map((item) => (item.id === id ? result.note : item))
          : [result.note, ...current.notes]
        notes.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt))
        return { ...current, notes }
      })
      return result.note
    },
    [patchData],
  )

  const deleteNote = useCallback<WorkspaceContextValue['deleteNote']>(
    async (id) => {
      await api.del(`/workspace/notes/${id}`)
      patchData((current) => ({
        ...current,
        notes: current.notes.filter((item) => item.id !== id),
        pdfs: current.pdfs.map((pdf) => (pdf.scope === 'note' && pdf.ownerId === id ? { ...pdf, scope: 'vault', ownerId: null } : pdf)),
      }))
    },
    [patchData],
  )

  const uploadPdf = useCallback<WorkspaceContextValue['uploadPdf']>(
    async (file, options) => {
      const form = new FormData()
      form.append('file', file)
      if (options?.scope) form.append('scope', options.scope)
      if (options?.ownerId) form.append('ownerId', options.ownerId)
      if (options?.name) form.append('name', options.name)
      const result = await api.upload<{ pdf: PdfFile }>('/pdfs', form)
      patchData((current) => ({ ...current, pdfs: [result.pdf, ...current.pdfs] }))
      return result.pdf
    },
    [patchData],
  )

  const renamePdf = useCallback<WorkspaceContextValue['renamePdf']>(
    async (id, name) => {
      const result = await api.patch<{ pdf: PdfFile }>(`/pdfs/${id}`, { name })
      patchData((current) => ({
        ...current,
        pdfs: current.pdfs.map((pdf) => (pdf.id === id ? result.pdf : pdf)),
      }))
      return result.pdf
    },
    [patchData],
  )

  const deletePdf = useCallback<WorkspaceContextValue['deletePdf']>(
    async (id) => {
      await api.del(`/pdfs/${id}`)
      patchData((current) => ({ ...current, pdfs: current.pdfs.filter((pdf) => pdf.id !== id) }))
    },
    [patchData],
  )

  const saveCredential = useCallback<WorkspaceContextValue['saveCredential']>(
    async (input, id) => {
      const result = id
        ? await api.patch<{ credential: Credential }>(`/credentials/${id}`, input)
        : await api.post<{ credential: Credential }>('/credentials', input)
      patchData((current) => ({
        ...current,
        credentials: id
          ? current.credentials.map((item) => (item.id === id ? result.credential : item))
          : [result.credential, ...current.credentials],
      }))
      return result.credential
    },
    [patchData],
  )

  const deleteCredential = useCallback<WorkspaceContextValue['deleteCredential']>(
    async (id) => {
      await api.del(`/credentials/${id}`)
      patchData((current) => ({ ...current, credentials: current.credentials.filter((item) => item.id !== id) }))
    },
    [patchData],
  )

  const saveSettings = useCallback<WorkspaceContextValue['saveSettings']>(
    async (patch) => {
      const result = await api.patch<{ settings: Settings }>('/settings', patch)
      patchData((current) => ({ ...current, settings: result.settings }))
      return result.settings
    },
    [patchData],
  )

  const setUser = useCallback<WorkspaceContextValue['setUser']>(
    (nextUser) => patchData((current) => ({ ...current, user: nextUser })),
    [patchData],
  )

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      data,
      loading,
      refreshing,
      error,
      refresh,
      createTask,
      updateTask,
      deleteTask,
      toggleTask,
      setHighlight,
      clearHighlight,
      addDone,
      updateDone,
      deleteDone,
      saveEvent,
      deleteEvent,
      saveNote,
      deleteNote,
      uploadPdf,
      renamePdf,
      deletePdf,
      saveCredential,
      deleteCredential,
      saveSettings,
      setUser,
    }),
    [
      data,
      loading,
      refreshing,
      error,
      refresh,
      createTask,
      updateTask,
      deleteTask,
      toggleTask,
      setHighlight,
      clearHighlight,
      addDone,
      updateDone,
      deleteDone,
      saveEvent,
      deleteEvent,
      saveNote,
      deleteNote,
      uploadPdf,
      renamePdf,
      deletePdf,
      saveCredential,
      deleteCredential,
      saveSettings,
      setUser,
    ],
  )

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext)
  if (!context) throw new Error('useWorkspace must be used inside WorkspaceProvider')
  return context
}
