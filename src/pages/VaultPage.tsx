import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Download,
  FileText,
  FolderLock,
  HardDrive,
  Loader2,
  Pencil,
  Plus,
  Search,
  Share2,
  ShieldCheck,
  Trash2,
  UploadCloud,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input, Field } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { EmptyState } from '@/components/ui/EmptyState'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { PdfPreview } from '@/components/vault/PdfPreview'
import { ShareSheet } from '@/components/vault/ShareSheet'
import { useWorkspace } from '@/context/WorkspaceContext'
import { useToast } from '@/context/ToastContext'
import { downloadPdf } from '@/lib/api'
import { UPLOAD_LIMIT_BYTES, UPLOAD_LIMIT_MB } from '@/lib/upload'
import { cn, formatBytes, shortDate, todayISO } from '@/lib/utils'
import type { PdfFile, PdfScope } from '@/types'

const SCOPE_LABEL: Record<PdfScope, string> = {
  vault: 'Vault',
  note: 'Note attachment',
  event: 'Event attachment',
}

export function VaultPage() {
  const { data, loading, uploadPdf, renamePdf, deletePdf } = useWorkspace()
  const { success, error: toastError } = useToast()
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [scopeFilter, setScopeFilter] = useState<'all' | PdfScope>('all')
  const [preview, setPreview] = useState<PdfFile | null>(null)
  const [share, setShare] = useState<PdfFile | null>(null)
  const [renaming, setRenaming] = useState<PdfFile | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [renamingBusy, setRenamingBusy] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<PdfFile | null>(null)
  const [uploading, setUploading] = useState(0)
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const id = params.get('preview')
    if (!id || !data) return
    const found = data.pdfs.find((pdf) => pdf.id === id)
    if (found) setPreview(found)
  }, [params, data])

  const closePreview = () => {
    setPreview(null)
    if (params.get('preview')) {
      const next = new URLSearchParams(params)
      next.delete('preview')
      setParams(next, { replace: true })
    }
  }

  const pdfs = useMemo(() => {
    if (!data) return []
    const term = query.trim().toLowerCase()
    return data.pdfs.filter((pdf) => {
      if (scopeFilter !== 'all' && pdf.scope !== scopeFilter) return false
      if (term && !pdf.name.toLowerCase().includes(term)) return false
      return true
    })
  }, [data, query, scopeFilter])

  const totalSize = data ? data.pdfs.reduce((sum, pdf) => sum + pdf.size, 0) : 0
  const attachments = data ? data.pdfs.filter((pdf) => pdf.scope !== 'vault').length : 0

  const handleFiles = async (files: FileList | File[] | null) => {
    if (!files) return
    const list = Array.from(files)
    for (const file of list) {
      if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') {
        toastError('Not a PDF', `${file.name} was skipped.`)
        continue
      }
      if (file.size > UPLOAD_LIMIT_BYTES) {
        toastError('Too large', `${file.name} is over the ${UPLOAD_LIMIT_MB} MB limit.`)
        continue
      }
      setUploading((value) => value + 1)
      try {
        await uploadPdf(file)
        success('Uploaded to vault', file.name)
      } catch (cause) {
        toastError('Upload failed', cause instanceof Error ? cause.message : file.name)
      } finally {
        setUploading((value) => Math.max(0, value - 1))
      }
    }
    if (inputRef.current) inputRef.current.value = ''
  }

  const beginRename = (pdf: PdfFile) => {
    setRenaming(pdf)
    setRenameValue(pdf.name.replace(/\.pdf$/i, ''))
  }

  const submitRename = async () => {
    if (!renaming) return
    const value = renameValue.trim()
    if (!value) return
    setRenamingBusy(true)
    try {
      await renamePdf(renaming.id, value.toLowerCase().endsWith('.pdf') ? value : `${value}.pdf`)
      success('Renamed', `${value}.pdf`)
      setRenaming(null)
    } catch (cause) {
      toastError('Could not rename', cause instanceof Error ? cause.message : undefined)
    } finally {
      setRenamingBusy(false)
    }
  }

  const confirmDelete = async () => {
    if (!pendingDelete) return
    try {
      await deletePdf(pendingDelete.id)
      success('PDF deleted', pendingDelete.name)
      setPendingDelete(null)
    } catch (cause) {
      toastError('Could not delete', cause instanceof Error ? cause.message : undefined)
    }
  }

  if (loading && !data) {
    return (
      <div className="space-y-5">
        <div className="skeleton h-14 w-2/3 max-w-md" />
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="card h-24 p-5">
            <div className="skeleton h-4 w-24" />
          </div>
          <div className="card h-24 p-5">
            <div className="skeleton h-4 w-24" />
          </div>
          <div className="card h-24 p-5">
            <div className="skeleton h-4 w-24" />
          </div>
        </div>
        <div className="skeleton h-48 w-full" />
      </div>
    )
  }

  if (!data) return null

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-900/35">PDF Vault</p>
          <h2 className="mt-1.5 font-display text-[25px] font-semibold tracking-[-0.03em] text-ink-900 sm:text-[30px]">
            Every important document, sealed.
          </h2>
          <p className="mt-1.5 max-w-xl text-[12.5px] leading-relaxed text-ink-900/45">
            Offer letters, resumes, receipts. Encrypted at rest, previewable and shareable on your terms.
          </p>
        </div>
        <Button onClick={() => inputRef.current?.click()} loading={uploading > 0} icon={<Plus className="h-4 w-4" />}>
          Upload PDF
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          multiple
          className="hidden"
          onChange={(event) => void handleFiles(event.target.files)}
        />
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card flex items-center gap-3 px-4 py-3.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-sky-50 text-sky-500">
            <FileText className="h-4 w-4" />
          </span>
          <div>
            <p className="font-display text-[20px] font-semibold leading-none text-ink-900">{data.pdfs.length}</p>
            <p className="mt-0.5 text-[10.5px] text-ink-900/40">PDFs stored</p>
          </div>
        </div>
        <div className="card flex items-center gap-3 px-4 py-3.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
            <HardDrive className="h-4 w-4" />
          </span>
          <div>
            <p className="font-display text-[20px] font-semibold leading-none text-ink-900">{formatBytes(totalSize)}</p>
            <p className="mt-0.5 text-[10.5px] text-ink-900/40">{attachments} attached to notes or events</p>
          </div>
        </div>
        <div className="card flex items-center gap-3 px-4 py-3.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-coral-50 text-coral-500">
            <ShieldCheck className="h-4 w-4" />
          </span>
          <div>
            <p className="font-display text-[20px] font-semibold leading-none text-ink-900">AES-256</p>
            <p className="mt-0.5 text-[10.5px] text-ink-900/40">Encrypted at rest, scoped to you</p>
          </div>
        </div>
      </div>

      <div
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault()
          setDragging(false)
          void handleFiles(event.dataTransfer.files)
        }}
        className={cn(
          'relative flex flex-col items-center justify-center rounded-[22px] border-2 border-dashed px-6 py-8 text-center transition',
          dragging ? 'border-coral-300 bg-coral-50/50' : 'border-ink-900/[0.12] bg-white/60 hover:border-ink-900/20',
        )}
      >
        <span className="mb-2.5 grid h-11 w-11 place-items-center rounded-2xl bg-white text-ink-900/35 shadow-sm ring-1 ring-ink-900/[0.06]">
          {uploading > 0 ? <Loader2 className="h-5 w-5 animate-spin text-coral-500" /> : <UploadCloud className="h-5 w-5" />}
        </span>
        <p className="text-[13px] font-semibold text-ink-900">
          {uploading > 0 ? `Uploading ${uploading} file${uploading === 1 ? '' : 's'}…` : 'Drop a PDF here, or click to browse'}
        </p>
        <p className="mt-1 text-[11px] text-ink-900/40">Up to {UPLOAD_LIMIT_MB} MB · PDF only · AES-256 encrypted at rest</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1 rounded-xl border border-ink-900/[0.07] bg-white p-1">
          {(
            [
              { id: 'all', label: 'All files' },
              { id: 'vault', label: 'Unattached' },
              { id: 'note', label: 'Notes' },
              { id: 'event', label: 'Events' },
            ] as Array<{ id: 'all' | PdfScope; label: string }>
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setScopeFilter(item.id)}
              className={cn(
                'rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition',
                scopeFilter === item.id ? 'bg-ink-900 text-white' : 'text-ink-900/45 hover:bg-cream-50 hover:text-ink-900',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="relative ml-auto w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-900/30" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search PDFs…"
            className="h-10 pl-9 text-[12px]"
          />
        </div>
      </div>

      {pdfs.length === 0 ? (
        <EmptyState
          icon={<FolderLock />}
          title={query || scopeFilter !== 'all' ? 'No PDFs match that filter' : 'Your vault is waiting'}
          description={
            query || scopeFilter !== 'all'
              ? 'Try another name or switch back to All files.'
              : 'Upload a resume, an offer letter or a receipt. Gamma keeps it encrypted and ready to share.'
          }
          action={
            <Button size="sm" onClick={() => inputRef.current?.click()} icon={<Plus className="h-3.5 w-3.5" />}>
              Upload your first PDF
            </Button>
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {pdfs.map((pdf) => (
            <article key={pdf.id} className="card group flex flex-col overflow-hidden">
              <button type="button" onClick={() => setPreview(pdf)} className="relative flex items-start gap-3 p-4 text-left">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-sky-50 to-sky-100 text-sky-500 ring-1 ring-inset ring-sky-200/60">
                  <FileText className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-[13px] font-semibold leading-snug text-ink-900">{pdf.name}</span>
                  <span className="mt-1 block text-[10.5px] text-ink-900/40">
                    {formatBytes(pdf.size)} · {shortDate(pdf.createdAt.slice(0, 10))}
                  </span>
                </span>
                <span
                  className={cn(
                    'shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide',
                    pdf.scope === 'vault'
                      ? 'bg-cream-100 text-ink-900/40'
                      : pdf.scope === 'note'
                        ? 'bg-amber-50 text-amber-600'
                        : 'bg-violet-50 text-violet-600',
                  )}
                >
                  {SCOPE_LABEL[pdf.scope]}
                </span>
              </button>

              <div className="mt-auto flex items-center gap-0.5 border-t border-ink-900/[0.06] bg-cream-50/50 px-2 py-1.5">
                <button
                  type="button"
                  onClick={() => setPreview(pdf)}
                  className="flex-1 rounded-lg py-1.5 text-[10.5px] font-semibold text-ink-900/55 transition hover:bg-white hover:text-ink-900"
                >
                  Preview
                </button>
                <button type="button" onClick={() => setShare(pdf)} className="icon-btn h-7 w-7" aria-label="Share PDF" title="Share">
                  <Share2 className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => void downloadPdf(pdf.id, pdf.name)} className="icon-btn h-7 w-7" aria-label="Download PDF" title="Download">
                  <Download className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => beginRename(pdf)} className="icon-btn h-7 w-7" aria-label="Rename PDF" title="Rename">
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => setPendingDelete(pdf)} className="icon-btn h-7 w-7 hover:text-coral-600" aria-label="Delete PDF" title="Delete">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <p className="pb-2 text-center text-[10px] text-ink-900/25">
        Uploaded {data.pdfs.filter((pdf) => pdf.createdAt.slice(0, 10) === todayISO()).length} file(s) today · only you can decrypt these
      </p>

      <PdfPreview pdf={preview} onClose={closePreview} />
      <ShareSheet pdf={share} onClose={() => setShare(null)} />

      <Modal
        open={Boolean(renaming)}
        onClose={() => setRenaming(null)}
        title="Rename PDF"
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setRenaming(null)}>
              Cancel
            </Button>
            <Button onClick={submitRename} loading={renamingBusy} disabled={!renameValue.trim()}>
              Save name
            </Button>
          </div>
        }
      >
        <Field label="File name" hint=".pdf is added automatically">
          <Input
            autoFocus
            value={renameValue}
            onChange={(event) => setRenameValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') void submitRename()
            }}
            maxLength={150}
          />
        </Field>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete this PDF?"
        description={pendingDelete ? `“${pendingDelete.name}” will be removed from your vault and any attached note or event. This can’t be undone.` : ''}
        confirmLabel="Delete PDF"
        onClose={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  )
}
