import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  Check,
  Copy,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  LockKeyhole,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Unlock,
  Wand2,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Field, Input, Textarea } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { EmptyState } from '@/components/ui/EmptyState'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { useVault } from '@/context/VaultContext'
import { useWorkspace } from '@/context/WorkspaceContext'
import { useToast } from '@/context/ToastContext'
import { copyText } from '@/lib/api'
import { pinStrength } from '@/lib/crypto'
import { cn, firstName, generatePassword, passwordStrength } from '@/lib/utils'
import { useAuth } from '@/context/AuthContext'
import type { Credential, DecryptedCredential } from '@/types'

const EMPTY_SECRET: DecryptedCredential = { username: '', password: '', url: '', notes: '' }

function StrengthBar({ score, label }: { score: number; label: string }) {
  const colors = ['bg-rose-400', 'bg-orange-400', 'bg-amber-400', 'bg-emerald-400', 'bg-emerald-500']
  return (
    <div className="mt-1.5">
      <div className="flex gap-1">
        {[0, 1, 2, 3].map((index) => (
          <span key={index} className={cn('h-1 flex-1 rounded-full', index < score ? colors[score] : 'bg-ink-900/10')} />
        ))}
      </div>
      <p className="mt-1 text-[10px] text-ink-900/35">{label}</p>
    </div>
  )
}

function SetupVault() {
  const { setup } = useVault()
  const { success } = useToast()
  const [pin, setPin] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [show, setShow] = useState(false)
  const strength = pinStrength(pin)

  const submit = async () => {
    if (pin.length < 6) return setError('Use at least 6 characters for your vault PIN.')
    if (pin !== confirm) return setError('Those PINs do not match.')
    setBusy(true)
    setError(null)
    try {
      await setup(pin)
      success('Vault created', 'Your PIN never leaves this device.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create the vault.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card mx-auto max-w-md p-6 sm:p-7">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-coral-50 text-coral-500">
        <ShieldCheck className="h-6 w-6" />
      </span>
      <h2 className="mt-4 font-display text-[22px] font-semibold tracking-[-0.02em] text-ink-900">Create your vault PIN</h2>
      <p className="mt-1.5 text-[12px] leading-relaxed text-ink-900/50">
        Credentials are encrypted in your browser with AES-256-GCM. The key is derived from this PIN and never sent to the server.
      </p>

      <div className="mt-5 space-y-3">
        <Field label="Vault PIN">
          <div className="relative">
            <Input
              type={show ? 'text' : 'password'}
              value={pin}
              onChange={(event) => setPin(event.target.value)}
              placeholder="At least 6 characters"
              autoFocus
              maxLength={128}
              className="pr-10"
            />
            <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink-900/35 hover:text-ink-900" aria-label="Toggle PIN visibility">
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <StrengthBar score={strength} label={['Too short', 'Basic', 'Decent', 'Strong'][strength]} />
        </Field>
        <Field label="Confirm PIN">
          <Input
            type={show ? 'text' : 'password'}
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            placeholder="Repeat your PIN"
            maxLength={128}
            onKeyDown={(event) => {
              if (event.key === 'Enter') void submit()
            }}
          />
        </Field>
        <div className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-[10.5px] leading-relaxed text-amber-800/80">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
          This PIN is the only way to read your credentials. Gamma cannot recover it — a reset wipes every saved login.
        </div>
        {error ? <p className="text-[11.5px] font-medium text-coral-600">{error}</p> : null}
        <Button className="w-full" onClick={submit} loading={busy} icon={<Lock className="h-4 w-4" />}>
          Create encrypted vault
        </Button>
      </div>
    </div>
  )
}

function UnlockVault() {
  const { unlock, reset } = useVault()
  const { success, error: toastError } = useToast()
  const [pin, setPin] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [resetOpen, setResetOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [resetBusy, setResetBusy] = useState(false)
  const [show, setShow] = useState(false)

  const submit = async () => {
    if (!pin) return
    setBusy(true)
    setError(null)
    try {
      await unlock(pin)
      success('Vault unlocked', 'Auto-lock is active while you browse.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'That PIN did not work.')
    } finally {
      setBusy(false)
    }
  }

  const confirmReset = async () => {
    if (!password) return
    setResetBusy(true)
    try {
      await reset(password)
      setResetOpen(false)
      setPassword('')
      success('Locker reset', 'Create a fresh PIN whenever you’re ready.')
    } catch (cause) {
      toastError('Reset failed', cause instanceof Error ? cause.message : 'Check your account password.')
    } finally {
      setResetBusy(false)
    }
  }

  return (
    <div className="card mx-auto max-w-md p-6 sm:p-7">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-ink-900 text-white">
        <LockKeyhole className="h-6 w-6" />
      </span>
      <h2 className="mt-4 font-display text-[22px] font-semibold tracking-[-0.02em] text-ink-900">Unlock your locker</h2>
      <p className="mt-1.5 text-[12px] leading-relaxed text-ink-900/50">
        Enter your vault PIN to decrypt credentials for this session. The key lives only in memory.
      </p>

      <div className="mt-5 space-y-3">
        <Field label="Vault PIN">
          <div className="relative">
            <Input
              type={show ? 'text' : 'password'}
              value={pin}
              onChange={(event) => setPin(event.target.value)}
              placeholder="Your vault PIN"
              autoFocus
              maxLength={128}
              className="pr-10"
              onKeyDown={(event) => {
                if (event.key === 'Enter') void submit()
              }}
            />
            <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink-900/35 hover:text-ink-900" aria-label="Toggle PIN visibility">
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>
        {error ? <p className="text-[11.5px] font-medium text-coral-600">{error}</p> : null}
        <Button className="w-full" onClick={submit} loading={busy} disabled={!pin} icon={<Unlock className="h-4 w-4" />}>
          Unlock
        </Button>
        <button
          type="button"
          onClick={() => setResetOpen(true)}
          className="w-full text-center text-[10.5px] font-medium text-ink-900/35 underline-offset-2 transition hover:text-coral-600 hover:underline"
        >
          Forgot your PIN? Reset the locker
        </button>
      </div>

      <Modal
        open={resetOpen}
        onClose={() => {
          if (!resetBusy) setResetOpen(false)
        }}
        title="Reset the password locker?"
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setResetOpen(false)} disabled={resetBusy}>
              Cancel
            </Button>
            <Button onClick={confirmReset} loading={resetBusy} disabled={!password}>
              Wipe locker
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <p className="text-[12px] leading-relaxed text-ink-900/60">
            This permanently deletes every saved credential and your PIN. Your notes, events and PDFs are untouched. Confirm with your account password.
          </p>
          <Field label="Account password">
            <Input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Your Gamma password"
              autoFocus
            />
          </Field>
        </div>
      </Modal>
    </div>
  )
}

export function PasswordsPage() {
  const { status, lock, meta, encryptPayload, decryptPayload } = useVault()
  const { data, saveCredential, deleteCredential } = useWorkspace()
  const { user } = useAuth()
  const { success, error: toastError } = useToast()
  const [query, setQuery] = useState('')
  const [secrets, setSecrets] = useState<Record<string, DecryptedCredential>>({})
  const [revealed, setRevealed] = useState<Record<string, number>>({})
  const [opening, setOpening] = useState<string | null>(null)
  const [editor, setEditor] = useState<{ credential: Credential | null; secret: DecryptedCredential } | null>(null)
  const [form, setForm] = useState<{ label: string; secret: DecryptedCredential }>({ label: '', secret: EMPTY_SECRET })
  const [showPassword, setShowPassword] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<Credential | null>(null)

  useEffect(() => {
    if (status !== 'unlocked') {
      setSecrets({})
      setRevealed({})
      setEditor(null)
    }
  }, [status])

  useEffect(() => {
    const timer = window.setInterval(() => {
      setRevealed((current) => {
        const now = Date.now()
        const next = Object.fromEntries(Object.entries(current).filter(([, at]) => now - at < 20_000))
        return Object.keys(next).length === Object.keys(current).length ? current : next
      })
    }, 4000)
    return () => window.clearInterval(timer)
  }, [])

  const credentials = useMemo(() => {
    if (!data) return []
    const term = query.trim().toLowerCase()
    return data.credentials.filter((credential) => !term || credential.label.toLowerCase().includes(term))
  }, [data, query])

  const openNew = () => {
    setEditor(null)
    setForm({ label: '', secret: { ...EMPTY_SECRET } })
    setShowPassword(false)
    setFormError(null)
    setEditor({ credential: null, secret: EMPTY_SECRET })
  }

  const openEdit = async (credential: Credential) => {
    setOpening(credential.id)
    try {
      let secret = secrets[credential.id]
      if (!secret) {
        secret = await decryptPayload(credential.blob)
        setSecrets((current) => ({ ...current, [credential.id]: secret }))
      }
      setForm({ label: credential.label, secret: { ...secret } })
      setShowPassword(false)
      setFormError(null)
      setEditor({ credential, secret })
    } catch {
      toastError('Could not decrypt', 'Lock and unlock the vault, then try again.')
    } finally {
      setOpening(null)
    }
  }

  const reveal = async (credential: Credential) => {
    setOpening(credential.id)
    try {
      const secret = secrets[credential.id] ?? (await decryptPayload(credential.blob))
      setSecrets((current) => ({ ...current, [credential.id]: secret }))
      setRevealed((current) => ({ ...current, [credential.id]: Date.now() }))
    } catch {
      toastError('Could not decrypt', 'Lock and unlock the vault, then try again.')
    } finally {
      setOpening(null)
    }
  }

  const copy = async (label: string, value: string) => {
    const ok = await copyText(value)
    if (ok) success(`${label} copied`, 'Clipboard clears when you copy something else.')
    else toastError('Could not copy')
  }

  const save = async () => {
    if (!form.label.trim()) return setFormError('Give this login a label, such as “GitHub”.')
    if (!form.secret.password) return setFormError('Add a password to save.')
    setSaving(true)
    setFormError(null)
    try {
      const blob = await encryptPayload({
        username: form.secret.username.trim(),
        password: form.secret.password,
        url: form.secret.url.trim(),
        notes: form.secret.notes.trim(),
      })
      const saved = await saveCredential({ label: form.label.trim(), blob }, editor?.credential?.id)
      setSecrets((current) => ({ ...current, [saved.id]: { ...form.secret } }))
      success(editor?.credential ? 'Login updated' : 'Login saved', form.label.trim())
      setEditor(null)
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Could not save that credential.')
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = async () => {
    if (!pendingDelete) return
    try {
      await deleteCredential(pendingDelete.id)
      setSecrets((current) => {
        const next = { ...current }
        delete next[pendingDelete.id]
        return next
      })
      success('Login deleted', pendingDelete.label)
      setPendingDelete(null)
    } catch (cause) {
      toastError('Could not delete', cause instanceof Error ? cause.message : undefined)
    }
  }

  if (status === 'loading') {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-ink-900/25" />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-900/35">Password Locker</p>
          <h2 className="mt-1.5 font-display text-[25px] font-semibold tracking-[-0.03em] text-ink-900 sm:text-[30px]">
            Secrets that never travel in plain text.
          </h2>
          <p className="mt-1.5 max-w-xl text-[12.5px] leading-relaxed text-ink-900/45">
            End-to-end encrypted with your vault PIN. The server only ever sees ciphertext.
          </p>
        </div>
        {status === 'unlocked' ? (
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={lock} icon={<Lock className="h-4 w-4" />}>
              Lock now
            </Button>
            <Button onClick={openNew} icon={<Plus className="h-4 w-4" />}>
              Add login
            </Button>
          </div>
        ) : null}
      </header>

      {status === 'unset' ? <SetupVault /> : null}
      {status === 'locked' ? <UnlockVault /> : null}

      {status === 'unlocked' ? (
        <>
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-emerald-200/70 bg-emerald-50/60 px-4 py-3">
            <span className="relative flex h-8 w-8 items-center justify-center">
              <span className="absolute inset-0 animate-pulse-soft rounded-full bg-emerald-400/25" />
              <Unlock className="relative h-4 w-4 text-emerald-600" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-semibold text-emerald-800">Vault unlocked for {firstName(user?.name ?? 'you')}</p>
              <p className="text-[10.5px] text-emerald-700/60">
                Key held in memory only · auto-locks after {data?.settings.autoLockMinutes || 0} min{data?.settings.autoLockMinutes ? '' : ' (disabled)'}
              </p>
            </div>
            <span className="hidden items-center gap-1 rounded-full bg-white/70 px-2 py-1 text-[9.5px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200 sm:inline-flex">
              <ShieldCheck className="h-3 w-3" /> AES-256-GCM
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-900/30" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search labels…"
                className="h-10 pl-9 text-[12px]"
              />
            </div>
            <p className="ml-auto text-[10.5px] text-ink-900/35">
              {data?.credentials.length ?? 0} login{(data?.credentials.length ?? 0) === 1 ? '' : 's'} · labels visible, secrets encrypted
            </p>
          </div>

          {credentials.length === 0 ? (
            <EmptyState
              icon={<KeyRound />}
              title={query ? 'No logins match that search' : 'Your locker is empty'}
              description={query ? 'Try a different label.' : 'Save your first login — Gamma encrypts it before it leaves this device.'}
              action={
                <Button size="sm" onClick={openNew} icon={<Plus className="h-3.5 w-3.5" />}>
                  Add a login
                </Button>
              }
            />
          ) : (
            <ul className="space-y-3">
              {credentials.map((credential) => {
                const secret = secrets[credential.id]
                const isRevealed = Boolean(revealed[credential.id])
                return (
                  <li key={credential.id} className="card p-4 sm:p-5">
                    <div className="flex items-start gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ink-900/[0.04] font-display text-[15px] font-semibold uppercase text-ink-900/55 ring-1 ring-inset ring-ink-900/[0.06]">
                        {credential.label.slice(0, 1)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate text-[14px] font-semibold text-ink-900">{credential.label}</h3>
                          {secret ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-700">
                              <Check className="h-2.5 w-2.5" /> decrypted
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-ink-900/[0.04] px-1.5 py-0.5 text-[9px] font-semibold text-ink-900/40">
                              <Lock className="h-2.5 w-2.5" /> encrypted
                            </span>
                          )}
                        </div>

                        {secret ? (
                          <div className="mt-2 space-y-1.5">
                            <div className="flex items-center gap-2 text-[12px]">
                              <span className="w-14 shrink-0 text-[9.5px] font-semibold uppercase tracking-wide text-ink-900/30">User</span>
                              <span className="min-w-0 flex-1 truncate font-mono text-[11.5px] text-ink-900/70">{secret.username || '—'}</span>
                              {secret.username ? (
                                <button type="button" onClick={() => void copy('Username', secret.username)} className="icon-btn h-6 w-6" aria-label="Copy username">
                                  <Copy className="h-3 w-3" />
                                </button>
                              ) : null}
                            </div>
                            <div className="flex items-center gap-2 text-[12px]">
                              <span className="w-14 shrink-0 text-[9.5px] font-semibold uppercase tracking-wide text-ink-900/30">Pass</span>
                              <span className={cn('min-w-0 flex-1 truncate font-mono text-[11.5px] text-ink-900/70', !isRevealed && 'tracking-[0.2em] text-ink-900/45')}>
                                {isRevealed ? secret.password : '••••••••••••'}
                              </span>
                              <button type="button" onClick={() => setRevealed((current) => ({ ...current, [credential.id]: Date.now() }))} className="icon-btn h-6 w-6" aria-label="Reveal password">
                                <Eye className="h-3 w-3" />
                              </button>
                              <button type="button" onClick={() => void copy('Password', secret.password)} className="icon-btn h-6 w-6" aria-label="Copy password">
                                <Copy className="h-3 w-3" />
                              </button>
                            </div>
                            {secret.url ? (
                              <div className="flex items-center gap-2 text-[11px]">
                                <span className="w-14 shrink-0 text-[9.5px] font-semibold uppercase tracking-wide text-ink-900/30">Site</span>
                                <a
                                  href={/^https?:\/\//i.test(secret.url) ? secret.url : `https://${secret.url}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex min-w-0 items-center gap-1 truncate font-medium text-sky-600 hover:underline"
                                >
                                  <Globe className="h-3 w-3 shrink-0" /> {secret.url}
                                </a>
                              </div>
                            ) : null}
                            {secret.notes ? <p className="rounded-lg bg-cream-50 px-2 py-1.5 text-[10.5px] leading-relaxed text-ink-900/50">{secret.notes}</p> : null}
                          </div>
                        ) : (
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[11.5px] tracking-[0.2em] text-ink-900/30">••••••••••</span>
                            <button
                              type="button"
                              onClick={() => void reveal(credential)}
                              disabled={opening === credential.id}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-cream-100 px-2 py-1 text-[10.5px] font-semibold text-ink-900/55 transition hover:bg-cream-200 hover:text-ink-900 disabled:opacity-50"
                            >
                              {opening === credential.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Eye className="h-3 w-3" />}
                              Reveal
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-0.5">
                        <button type="button" onClick={() => void openEdit(credential)} disabled={opening === credential.id} className="icon-btn h-7 w-7" aria-label="Edit login">
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button type="button" onClick={() => setPendingDelete(credential)} className="icon-btn h-7 w-7 hover:text-coral-600" aria-label="Delete login">
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-ink-900/[0.05] pt-2">
                      <span className="text-[9.5px] text-ink-900/25">Updated {new Date(credential.updatedAt).toLocaleDateString()}</span>
                      <button
                        type="button"
                        onClick={() => void reveal(credential)}
                        className="text-[9.5px] font-medium text-ink-900/30 transition hover:text-coral-600"
                      >
                        {secret ? 'Re-reveal password' : 'Decrypt on this device'}
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}

          <div className="rounded-2xl border border-ink-900/[0.07] bg-white/70 p-4">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-ink-900/35" />
              <div className="text-[10.5px] leading-relaxed text-ink-900/40">
                <span className="font-semibold text-ink-900/55">How this works:</span> your PIN derives a 256-bit key with PBKDF2-SHA256 ({meta?.iterations?.toLocaleString() ?? '210,000'} iterations). Each secret is sealed with AES-GCM using your user id as authenticated context. Locking clears the key from memory.
              </div>
            </div>
          </div>
        </>
      ) : null}

      <Modal
        open={Boolean(editor)}
        onClose={() => {
          if (!saving) setEditor(null)
        }}
        title={editor?.credential ? 'Edit login' : 'Save a login'}
        description="Everything below is encrypted on this device before it is sent."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEditor(null)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={save} loading={saving} icon={<Lock className="h-3.5 w-3.5" />}>
              {editor?.credential ? 'Save changes' : 'Encrypt & save'}
            </Button>
          </div>
        }
      >
        <div className="space-y-3.5">
          <Field label="Label">
            <Input
              value={form.label}
              onChange={(event) => setForm((current) => ({ ...current, label: event.target.value }))}
              placeholder="e.g. GitHub, College portal"
              autoFocus
              maxLength={80}
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Username / email">
              <Input
                value={form.secret.username}
                onChange={(event) => setForm((current) => ({ ...current, secret: { ...current.secret, username: event.target.value } }))}
                placeholder="you@example.com"
                autoComplete="off"
                maxLength={160}
              />
            </Field>
            <Field label="Website (optional)">
              <Input
                value={form.secret.url}
                onChange={(event) => setForm((current) => ({ ...current, secret: { ...current.secret, url: event.target.value } }))}
                placeholder="github.com"
                maxLength={300}
              />
            </Field>
          </div>
          <Field label="Password">
            <div className="relative">
              <Input
                type={showPassword ? 'text' : 'password'}
                value={form.secret.password}
                onChange={(event) => setForm((current) => ({ ...current, secret: { ...current.secret, password: event.target.value } }))}
                placeholder="Paste or generate a strong one"
                autoComplete="new-password"
                maxLength={300}
                className="pr-[76px]"
              />
              <div className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-0.5">
                <button type="button" onClick={() => setShowPassword((value) => !value)} className="rounded-md p-1.5 text-ink-900/35 hover:text-ink-900" aria-label="Toggle password visibility">
                  {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setForm((current) => ({ ...current, secret: { ...current.secret, password: generatePassword(20) } }))
                    setShowPassword(true)
                  }}
                  className="rounded-md p-1.5 text-coral-500 hover:bg-coral-50"
                  aria-label="Generate password"
                  title="Generate strong password"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            {form.secret.password ? (
              <StrengthBar
                score={passwordStrength(form.secret.password).score}
                label={passwordStrength(form.secret.password).label}
              />
            ) : null}
          </Field>
          <Field label="Notes (optional)">
            <Textarea
              value={form.secret.notes}
              onChange={(event) => setForm((current) => ({ ...current, secret: { ...current.secret, notes: event.target.value } }))}
              placeholder="Recovery codes, security answers…"
              className="min-h-[72px]"
              maxLength={2000}
            />
          </Field>
          {formError ? <p className="rounded-lg bg-coral-50 px-3 py-2 text-[11.5px] font-medium text-coral-700">{formError}</p> : null}
          <p className="flex items-center gap-1.5 text-[10px] text-ink-900/30">
            <RefreshCw className="h-3 w-3" /> Revealed passwords auto-hide after 20 seconds.
          </p>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete this login?"
        description={pendingDelete ? `“${pendingDelete.label}” will be removed permanently. You can’t undo this.` : ''}
        confirmLabel="Delete login"
        onClose={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  )
}
