export type Tone = 'red' | 'violet' | 'green' | 'amber' | 'blue' | 'slate'

export interface User {
  id: string
  name: string
  email: string
  createdAt: string
}

export interface Settings {
  autoLockMinutes: number
  shareExpiryDays: number
}

export interface Task {
  id: string
  title: string
  notes: string
  date: string
  time: string | null
  color: Tone
  priority: 'urgent' | 'high' | 'normal' | 'low'
  done: boolean
  createdAt: string
  updatedAt: string
}

export interface Highlight {
  id: string
  date: string
  color: Tone
  label: string
}

export interface DoneItem {
  id: string
  text: string
  date: string
  sourceId: string | null
  createdAt: string
}

export type EventStatus = 'applied' | 'shortlisted' | 'interview' | 'upcoming' | 'won' | 'rejected'

export interface EventItem {
  id: string
  title: string
  org: string
  date: string
  status: EventStatus
  notes: string
  color: Tone
  createdAt: string
  updatedAt: string
}

export interface Note {
  id: string
  title: string
  body: string
  color: Tone
  pinned: boolean
  createdAt: string
  updatedAt: string
}

export type PdfScope = 'vault' | 'note' | 'event'

export interface PdfFile {
  id: string
  name: string
  size: number
  mime: string
  scope: PdfScope
  ownerId: string | null
  createdAt: string
}

export interface Credential {
  id: string
  label: string
  blob: string
  createdAt: string
  updatedAt: string
}

export interface DecryptedCredential {
  username: string
  password: string
  url: string
  notes: string
}

export type ActionType =
  | 'task.created'
  | 'task.updated'
  | 'task.completed'
  | 'task.deleted'
  | 'highlight.set'
  | 'highlight.removed'
  | 'event.created'
  | 'event.updated'
  | 'event.deleted'
  | 'note.created'
  | 'note.deleted'
  | 'done.created'
  | 'query'

export interface ActionPayload {
  type: ActionType
  label: string
  detail?: string
  date?: string
  time?: string | null
  color?: Tone
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  action: ActionPayload | null
  createdAt: string
}

export interface Workspace {
  user: User
  settings: Settings
  tasks: Task[]
  highlights: Highlight[]
  done: DoneItem[]
  events: EventItem[]
  notes: Note[]
  pdfs: PdfFile[]
  credentials: Credential[]
}

export interface SearchResult {
  type: 'task' | 'event' | 'note' | 'pdf' | 'done'
  id: string
  title: string
  subtitle: string
  date?: string
}

export interface VaultMeta {
  exists: boolean
  salt?: string
  verifier?: string
  iterations?: number
}
