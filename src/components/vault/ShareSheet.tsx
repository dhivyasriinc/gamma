import { useEffect, useState } from 'react'
import {
  Check,
  Copy,
  Download,
  FileText,
  Link2,
  Loader2,
  Share2,
  ShieldAlert,
  Timer,
} from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { api, copyText, downloadPdf, fetchPdfBlob } from '@/lib/api'
import { useToast } from '@/context/ToastContext'
import { formatBytes } from '@/lib/utils'
import type { PdfFile } from '@/types'

interface ShareLink {
  path: string
  expiresAt: string
  days: number
}

export function ShareSheet({ pdf, onClose }: { pdf: PdfFile | null; onClose: () => void }) {
  const { success, error: toastError, info } = useToast()
  const [link, setLink] = useState<ShareLink | null>(null)
  const [creating, setCreating] = useState(false)
  const [copied, setCopied] = useState(false)
  const [sharing, setSharing] = useState(false)

  useEffect(() => {
    setLink(null)
    setCopied(false)
    setCreating(false)
    setSharing(false)
  }, [pdf?.id])

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  const createLink = async () => {
    if (!pdf) return
    setCreating(true)
    try {
      const result = await api.post<ShareLink>(`/pdfs/${pdf.id}/share`)
      setLink(result)
      success('Secure link ready', `Expires in ${result.days} day${result.days === 1 ? '' : 's'}.`)
    } catch (cause) {
      toastError('Could not create link', cause instanceof Error ? cause.message : undefined)
    } finally {
      setCreating(false)
    }
  }

  const copyLink = async (path: string) => {
    const url = `${window.location.origin}${path}`
    const ok = await copyText(url)
    if (ok) {
      setCopied(true)
      success('Link copied', 'Anyone with this link can download the PDF until it expires.')
      window.setTimeout(() => setCopied(false), 2500)
    } else {
      toastError('Could not copy', 'Copy the link manually from the box.')
    }
  }

  const nativeShare = async () => {
    if (!pdf) return
    setSharing(true)
    try {
      const blob = await fetchPdfBlob(pdf.id)
      const file = new File([blob], pdf.name, { type: 'application/pdf' })
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: pdf.name, text: 'Shared from my Gamma vault' })
        success('Shared', pdf.name)
      } else {
        info('File sharing not supported', 'Use the expiring link or download the PDF instead.')
      }
    } catch (cause) {
      if (cause instanceof Error && cause.name === 'AbortError') return
      toastError('Could not share file', cause instanceof Error ? cause.message : undefined)
    } finally {
      setSharing(false)
    }
  }

  return (
    <Modal
      open={Boolean(pdf)}
      onClose={onClose}
      title="Share securely"
      description={pdf ? `${pdf.name} · ${formatBytes(pdf.size)}` : ''}
      size="md"
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-xl border border-ink-900/[0.07] bg-cream-50 px-3 py-2.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-sky-50 text-sky-500">
            <FileText className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12.5px] font-semibold text-ink-900">{pdf?.name}</p>
            <p className="text-[10.5px] text-ink-900/40">Encrypted at rest · decrypted only when shared</p>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => void nativeShare()}
            disabled={!canNativeShare || sharing}
            className="flex items-start gap-3 rounded-xl border border-ink-900/10 bg-white p-3 text-left transition hover:border-coral-200 hover:bg-coral-50/30 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-coral-50 text-coral-500">
              {sharing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Share2 className="h-4 w-4" />}
            </span>
            <span>
              <span className="block text-[12px] font-semibold text-ink-900">Share file</span>
              <span className="block text-[10px] leading-snug text-ink-900/40">
                {canNativeShare ? 'Native share sheet — WhatsApp, Mail, AirDrop…' : 'Not supported in this browser'}
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => pdf && void downloadPdf(pdf.id, pdf.name)}
            className="flex items-start gap-3 rounded-xl border border-ink-900/10 bg-white p-3 text-left transition hover:border-sky-200 hover:bg-sky-50/30"
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-sky-50 text-sky-500">
              <Download className="h-4 w-4" />
            </span>
            <span>
              <span className="block text-[12px] font-semibold text-ink-900">Download copy</span>
              <span className="block text-[10px] leading-snug text-ink-900/40">Saves the decrypted PDF to this device.</span>
            </span>
          </button>
        </div>

        <div className="rounded-xl border border-ink-900/[0.07] bg-cream-50/80 p-3.5">
          <div className="flex items-center gap-2">
            <Link2 className="h-3.5 w-3.5 text-ink-900/40" />
            <p className="text-[11.5px] font-semibold text-ink-900/65">Expiring link</p>
            {link ? (
              <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[9.5px] font-medium text-ink-900/45 ring-1 ring-inset ring-ink-900/10">
                <Timer className="h-2.5 w-2.5" /> until {new Date(link.expiresAt).toLocaleDateString()}
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-[10.5px] leading-relaxed text-ink-900/40">
            A private, unguessable link that works without signing in. Expiry is controlled in Settings.
          </p>

          {link ? (
            <div className="mt-2.5 flex gap-2">
              <input readOnly value={`${window.location.origin}${link.path}`} className="field-sm flex-1 truncate bg-white font-mono text-[10.5px]" />
              <Button size="sm" variant={copied ? 'soft' : 'dark'} onClick={() => void copyLink(link.path)} icon={copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}>
                {copied ? 'Copied' : 'Copy'}
              </Button>
            </div>
          ) : (
            <Button className="mt-2.5 w-full" size="sm" variant="secondary" onClick={createLink} loading={creating} icon={<Link2 className="h-3.5 w-3.5" />}>
              Create expiring link
            </Button>
          )}
        </div>

        <p className="flex items-start gap-2 text-[10px] leading-relaxed text-ink-900/35">
          <ShieldAlert className="mt-0.5 h-3 w-3 shrink-0 text-amber-500" />
          Links can be opened by anyone who has them until they expire. Generate a fresh link whenever you share again.
        </p>
      </div>
    </Modal>
  )
}
