import { useRef, useState } from 'react'
import { Download, FileText, Loader2, Paperclip, Plus, Trash2 } from 'lucide-react'
import { useWorkspace } from '@/context/WorkspaceContext'
import { useToast } from '@/context/ToastContext'
import { downloadPdf } from '@/lib/api'
import { UPLOAD_LIMIT_BYTES, UPLOAD_LIMIT_MB } from '@/lib/upload'
import { cn, formatBytes } from '@/lib/utils'
import type { PdfFile, PdfScope } from '@/types'

export function Attachments({
  scope,
  ownerId,
  onPreview,
}: {
  scope: Exclude<PdfScope, 'vault'>
  ownerId: string
  onPreview: (pdf: PdfFile) => void
}) {
  const { data, uploadPdf, deletePdf } = useWorkspace()
  const { success, error: toastError } = useToast()
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  const files = data?.pdfs.filter((pdf) => pdf.scope === scope && pdf.ownerId === ownerId) ?? []

  const pick = async (file: File | undefined) => {
    if (!file) return
    if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') {
      toastError('Only PDFs allowed', 'Attach a .pdf file to this item.')
      return
    }
    if (file.size > UPLOAD_LIMIT_BYTES) {
      toastError('File is too large', `The upload limit is ${UPLOAD_LIMIT_MB} MB.`)
      return
    }
    setBusy(true)
    try {
      await uploadPdf(file, { scope, ownerId })
      success('PDF attached', file.name)
    } catch (cause) {
      toastError('Could not attach PDF', cause instanceof Error ? cause.message : undefined)
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const remove = async (pdf: PdfFile) => {
    try {
      await deletePdf(pdf.id)
      success('Attachment removed', pdf.name)
    } catch (cause) {
      toastError('Could not remove attachment', cause instanceof Error ? cause.message : undefined)
    }
  }

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="label mb-0">PDF attachments</span>
        <span className="text-[10px] text-ink-900/30">Encrypted at rest</span>
      </div>

      {files.length ? (
        <ul className="mb-2 space-y-1">
          {files.map((pdf) => (
            <li key={pdf.id} className="flex items-center gap-2 rounded-lg border border-ink-900/[0.07] bg-white px-2.5 py-1.5">
              <FileText className="h-3.5 w-3.5 shrink-0 text-sky-500" />
              <button type="button" onClick={() => onPreview(pdf)} className="min-w-0 flex-1 truncate text-left text-[11.5px] font-medium text-ink-900/75 hover:text-sky-600">
                {pdf.name}
              </button>
              <span className="shrink-0 text-[9.5px] text-ink-900/30">{formatBytes(pdf.size)}</span>
              <button type="button" onClick={() => void downloadPdf(pdf.id, pdf.name)} className="icon-btn h-6 w-6" aria-label="Download attachment">
                <Download className="h-3 w-3" />
              </button>
              <button type="button" onClick={() => void remove(pdf)} className="icon-btn h-6 w-6 hover:text-coral-600" aria-label="Remove attachment">
                <Trash2 className="h-3 w-3" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-2 rounded-lg border border-dashed border-ink-900/10 px-2.5 py-2 text-[10.5px] text-ink-900/35">
          No PDFs attached yet.
        </p>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(event) => void pick(event.target.files?.[0])}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-lg border border-ink-900/10 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-ink-900/55 transition hover:border-sky-200 hover:text-sky-600 disabled:opacity-50',
        )}
      >
        {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Paperclip className="h-3 w-3" />}
        {busy ? 'Attaching…' : 'Attach PDF'}
        <Plus className="h-2.5 w-2.5" />
      </button>
    </div>
  )
}
