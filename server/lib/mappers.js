export const mapTask = (row) => ({
  id: row.id,
  title: row.title,
  notes: row.notes,
  date: row.date,
  time: row.time,
  color: row.color,
  priority: row.priority,
  done: Boolean(row.done),
  createdAt: row.created_at,
  updatedAt: row.updated_at,
})

export const mapHighlight = (row) => ({
  id: row.id,
  date: row.date,
  color: row.color,
  label: row.label,
})

export const mapDone = (row) => ({
  id: row.id,
  text: row.text,
  date: row.date,
  sourceId: row.source_id,
  createdAt: row.created_at,
})

export const mapEvent = (row) => ({
  id: row.id,
  title: row.title,
  org: row.org,
  date: row.date,
  status: row.status,
  notes: row.notes,
  color: row.color,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
})

export const mapNote = (row) => ({
  id: row.id,
  title: row.title,
  body: row.body,
  color: row.color,
  pinned: Boolean(row.pinned),
  createdAt: row.created_at,
  updatedAt: row.updated_at,
})

export const mapPdf = (row) => ({
  id: row.id,
  name: row.name,
  size: row.size,
  mime: row.mime,
  scope: row.scope,
  ownerId: row.owner_id,
  createdAt: row.created_at,
})

export const mapCredential = (row) => ({
  id: row.id,
  label: row.label,
  blob: row.blob,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
})

export const mapChat = (row) => ({
  id: row.id,
  role: row.role,
  content: row.content,
  action: row.action ? safeParse(row.action) : null,
  createdAt: row.created_at,
})

function safeParse(value) {
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}
