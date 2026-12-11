import { useEffect, useState } from 'react'
import { Download, ExternalLink, FileWarning, Loader2 } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { fetchPdfBlob, downloadBlob } from '@/lib/api'
import { formatBytes } from '@/lib/utils'
import type { PdfFile } from '@/types'

export function PdfPreview({ pdf, onClose }: { pdf: PdfFile | null; onClose: () => void }) {
  const [url, setUrl] = useState<string | null>(null)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!pdf) {
      setUrl(null)
      setBlob(null)
      setError(null)
      return
    }
    let revoked: string | null = null
    let cancelled = false
    setLoading(true)
    setError(null)
    setUrl(null)
    setBlob(null)
    fetchPdfBlob(pdf.id)
      .then((data) => {
        if (cancelled) return
        const objectUrl = URL.createObjectURL(data)
        revoked = objectUrl
        setBlob(data)
        setUrl(objectUrl)
      })
      .catch((cause) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : 'Could not open this PDF.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
      if (revoked) URL.revokeObjectURL(revoked)
    }
  }, [pdf?.id])

  const openTab = () => {
    if (url) window.open(url, '_blank', 'noopener,noreferrer')
  }

  return (
    <Modal
      open={Boolean(pdf)}
      onClose={onClose}
      title={pdf?.name ?? 'PDF'}
      description={pdf ? `${formatBytes(pdf.size)} · stored encrypted · ${pdf.scope === 'vault' ? 'PDF vault' : pdf.scope === 'note' ? 'note attachment' : 'event attachment'}` : ''}
      size="xl"
      bodyClassName="p-0 bg-ink-950/[0.03]"
      footer={
        <div className="flex items-center justify-between gap-2">
          <p className="hidden text-[10.5px] text-ink-900/35 sm:block">Files are decrypted only for your session.</p>
          <div className="ml-auto flex gap-2">
            <Button variant="secondary" size="sm" onClick={openTab} disabled={!url} icon={<ExternalLink className="h-3.5 w-3.5" />}>
              Open tab
            </Button>
            <Button
              size="sm"
              disabled={!blob || !pdf}
              onClick={() => {
                if (blob && pdf) downloadBlob(blob, pdf.name)
              }}
              icon={<Download className="h-3.5 w-3.5" />}
            >
              Download
            </Button>
          </div>
        </div>
      }
    >
      <div className="h-[62dvh] min-h-[320px] w-full sm:h-[68dvh]">
        {loading ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-ink-900/35">
            <Loader2 className="h-5 w-5 animate-spin" />
            <p className="text-[11.5px]">Decrypting your PDF…</p>
          </div>
        ) : error ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 px-8 text-center text-ink-900/40">
            <FileWarning className="h-6 w-6 text-coral-400" />
            <p className="text-[13px] font-medium text-ink-900/60">{error}</p>
            <p className="text-[11px]">Try downloading the file instead.</p>
          </div>
        ) : url ? (
          <iframe title={pdf?.name ?? 'PDF preview'} src={`${url}#toolbar=1&view=FitH`} className="h-full w-full bg-white" />
        ) : null}
      </div>
    </Modal>
  )
}
