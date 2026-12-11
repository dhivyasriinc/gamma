import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { format } from 'date-fns'
import {
  AlertTriangle,
  ArrowUpRight,
  BadgeCheck,
  Download,
  KeyRound,
  LogOut,
  MonitorSmartphone,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  UserRound,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Field, Input, Select } from '@/components/ui/Field'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Avatar } from '@/components/ui/Avatar'
import { useAuth } from '@/context/AuthContext'
import { useWorkspace } from '@/context/WorkspaceContext'
import { useVault } from '@/context/VaultContext'
import { useInstall } from '@/context/InstallContext'
import { useToast } from '@/context/ToastContext'
import { api, downloadBlob } from '@/lib/api'
import { cn } from '@/lib/utils'

function Section({
  icon,
  title,
  description,
  children,
  danger = false,
}: {
  icon: ReactNode
  title: string
  description: string
  children: ReactNode
  danger?: boolean
}) {
  return (
    <section className={cn('card overflow-hidden', danger && 'border-coral-200/70')}>
      <div className={cn('flex items-start gap-3 border-b border-ink-900/[0.06] px-5 py-4', danger && 'bg-coral-50/40')}>
        <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-xl', danger ? 'bg-coral-50 text-coral-500' : 'bg-cream-100 text-ink-900/45')}>
          {icon}
        </span>
        <div className="min-w-0">
          <h2 className="text-[13.5px] font-semibold text-ink-900">{title}</h2>
          <p className="mt-0.5 text-[11px] leading-relaxed text-ink-900/40">{description}</p>
        </div>
      </div>
      <div className="p-5">{children}</div>
    </section>
  )
}

export function SettingsPage() {
  const { user, logout, refreshUser } = useAuth()
  const { data, saveSettings, setUser } = useWorkspace()
  const { status: vaultStatus } = useVault()
  const { canInstall, installed, ios, install } = useInstall()
  const { success, error: toastError } = useToast()
  const navigate = useNavigate()

  const [name, setName] = useState(user?.name ?? '')
  const [savingName, setSavingName] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [savingPassword, setSavingPassword] = useState(false)
  const [prefsBusy, setPrefsBusy] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deletePassword, setDeletePassword] = useState('')
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    setName(user?.name ?? '')
  }, [user?.name])

  const saveName = async () => {
    if (name.trim().length < 2) {
      toastError('Name is too short', 'Use at least 2 characters.')
      return
    }
    setSavingName(true)
    try {
      const result = await api.patch<{ user: typeof user }>('/auth/me', { name: name.trim() })
      if (result.user) {
        setUser(result.user)
        await refreshUser()
      }
      success('Profile updated')
    } catch (cause) {
      toastError('Could not update profile', cause instanceof Error ? cause.message : undefined)
    } finally {
      setSavingName(false)
    }
  }

  const changePassword = async () => {
    if (newPassword.length < 8) {
      toastError('Password too short', 'Use at least 8 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      toastError('Passwords do not match', 'Type the same new password twice.')
      return
    }
    setSavingPassword(true)
    try {
      await api.patch('/auth/me', { currentPassword, newPassword })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      success('Password changed', 'Use the new password next time you sign in.')
    } catch (cause) {
      toastError('Could not change password', cause instanceof Error ? cause.message : undefined)
    } finally {
      setSavingPassword(false)
    }
  }

  const setPreference = async (patch: { autoLockMinutes?: number; shareExpiryDays?: number }) => {
    setPrefsBusy(true)
    try {
      await saveSettings(patch)
      success('Preferences saved')
    } catch (cause) {
      toastError('Could not save preference', cause instanceof Error ? cause.message : undefined)
    } finally {
      setPrefsBusy(false)
    }
  }

  const exportData = async () => {
    setExporting(true)
    try {
      const response = await fetch('/api/auth/export', { credentials: 'include' })
      if (!response.ok) throw new Error('Export failed.')
      const blob = await response.blob()
      downloadBlob(blob, `gamma-export-${new Date().toISOString().slice(0, 10)}.json`)
      success('Export downloaded', 'A JSON copy of your workspace data.')
    } catch (cause) {
      toastError('Could not export', cause instanceof Error ? cause.message : undefined)
    } finally {
      setExporting(false)
    }
  }

  const deleteAccount = async () => {
    if (!deletePassword) throw new Error('Enter your account password to continue.')
    await api.del('/auth/me', { password: deletePassword })
    success('Account deleted', 'Every workspace record and encrypted file is gone.')
    setDeleteOpen(false)
    await logout()
    navigate('/auth', { replace: true })
  }

  if (!user) return null

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header>
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-900/35">Settings</p>
        <h2 className="mt-1.5 font-display text-[25px] font-semibold tracking-[-0.03em] text-ink-900 sm:text-[30px]">
          Your Gamma, your rules.
        </h2>
        <p className="mt-1.5 max-w-xl text-[12.5px] leading-relaxed text-ink-900/45">
          Profile, security and the quiet defaults that keep your day running.
        </p>
      </header>

      <Section icon={<UserRound className="h-4 w-4" />} title="Profile" description="Shown only inside your own workspace.">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <Avatar name={user.name} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-semibold text-ink-900">{user.name}</p>
            <p className="truncate text-[11.5px] text-ink-900/45">{user.email}</p>
            <p className="mt-0.5 text-[10px] text-ink-900/30">Member since {format(new Date(user.createdAt), 'MMM d, yyyy')}</p>
          </div>
          {user.email.endsWith('@gamma.local') ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[9.5px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-200">
              <Sparkles className="h-3 w-3" /> Demo workspace
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[9.5px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
              <BadgeCheck className="h-3 w-3" /> Private account
            </span>
          )}
        </div>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end">
          <Field label="Display name" className="flex-1">
            <Input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} />
          </Field>
          <Button onClick={saveName} loading={savingName} disabled={name.trim() === user.name}>
            Save name
          </Button>
        </div>
      </Section>

      <Section icon={<ShieldCheck className="h-4 w-4" />} title="Account security" description="Your account password protects the workspace. The locker PIN is separate.">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Current password">
            <Input type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} autoComplete="current-password" />
          </Field>
          <Field label="New password">
            <Input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} autoComplete="new-password" />
          </Field>
          <Field label="Confirm new password">
            <Input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" />
          </Field>
        </div>
        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="text-[10px] leading-relaxed text-ink-900/30">
            Changing your account password does not re-encrypt the locker — it stays sealed by your vault PIN.
          </p>
          <Button variant="secondary" size="sm" onClick={changePassword} loading={savingPassword} disabled={!currentPassword || !newPassword || !confirmPassword}>
            Update password
          </Button>
        </div>
      </Section>

      <Section icon={<KeyRound className="h-4 w-4" />} title="Locker & sharing" description="Auto-lock keeps decrypted secrets short-lived. Share expiry controls public links.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Auto-lock locker after" hint={`Status: ${vaultStatus === 'unlocked' ? 'unlocked now' : vaultStatus === 'locked' ? 'locked' : vaultStatus === 'unset' ? 'not set up' : 'loading'}`}>
            <Select
              value={data?.settings.autoLockMinutes ?? 5}
              disabled={prefsBusy}
              onChange={(event) => void setPreference({ autoLockMinutes: Number(event.target.value) })}
            >
              <option value={0}>Never (not recommended)</option>
              <option value={2}>2 minutes</option>
              <option value={5}>5 minutes</option>
              <option value={10}>10 minutes</option>
              <option value={30}>30 minutes</option>
            </Select>
          </Field>
          <Field label="Expiring PDF links last" hint="Applies to links you create from now on.">
            <Select
              value={data?.settings.shareExpiryDays ?? 7}
              disabled={prefsBusy}
              onChange={(event) => void setPreference({ shareExpiryDays: Number(event.target.value) })}
            >
              <option value={1}>1 day</option>
              <option value={3}>3 days</option>
              <option value={7}>7 days</option>
              <option value={30}>30 days</option>
            </Select>
          </Field>
        </div>
        <div className="mt-3 flex items-center gap-2 rounded-xl bg-cream-50 px-3 py-2.5">
          <RefreshCw className="h-3.5 w-3.5 text-ink-900/30" />
          <p className="text-[10.5px] leading-relaxed text-ink-900/40">
            Manage saved logins in the <button type="button" onClick={() => navigate('/passwords')} className="font-semibold text-coral-600 hover:underline">Password Locker</button>.
          </p>
        </div>
      </Section>

      <Section icon={<MonitorSmartphone className="h-4 w-4" />} title="Install Gamma" description="Use Gamma like a native app — full screen, offline shell, home screen icon.">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-ink-900 text-white">
            {ios ? <Smartphone className="h-5 w-5" /> : <MonitorSmartphone className="h-5 w-5" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] font-semibold text-ink-900">
              {installed ? 'Gamma is installed' : canInstall ? 'Ready to install' : ios ? 'Add to Home Screen on iPhone' : 'Install from your browser menu'}
            </p>
            <p className="mt-0.5 text-[10.5px] leading-relaxed text-ink-900/40">
              {installed
                ? 'You’re running the installed app. Updates arrive automatically.'
                : canInstall
                  ? 'One tap installs Gamma with its own icon and window.'
                  : ios
                    ? 'Tap Share in Safari, then “Add to Home Screen”.'
                    : 'Open the browser menu and choose “Install app” or “Add to Home Screen”.'}
            </p>
          </div>
          {canInstall ? (
            <Button onClick={() => void install()} icon={<Download className="h-4 w-4" />}>
              Install app
            </Button>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-cream-100 px-2.5 py-1 text-[9.5px] font-semibold text-ink-900/45">
              {installed ? <BadgeCheck className="h-3 w-3" /> : <ArrowUpRight className="h-3 w-3" />}
              {installed ? 'Installed' : 'PWA ready'}
            </span>
          )}
        </div>
      </Section>

      <Section icon={<Download className="h-4 w-4" />} title="Your data" description="Take a copy, sign out, or erase everything. No dark patterns.">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={exportData} loading={exporting} icon={<Download className="h-3.5 w-3.5" />}>
            Export workspace JSON
          </Button>
          <Button variant="secondary" size="sm" onClick={() => void logout()} icon={<LogOut className="h-3.5 w-3.5" />}>
            Sign out
          </Button>
        </div>
        <p className="mt-2.5 text-[10px] leading-relaxed text-ink-900/30">
          Exports include tasks, events, notes, PDF metadata and chat history. Credential ciphertext is included but cannot be decrypted without your PIN.
        </p>
      </Section>

      <Section
        icon={<AlertTriangle className="h-4 w-4" />}
        title="Delete account"
        description="Permanently removes your account, every record and all encrypted uploads."
        danger
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[10.5px] leading-relaxed text-ink-900/40">
            This cannot be undone. Export anything you want to keep first.
          </p>
          <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)} icon={<Trash2 className="h-3.5 w-3.5" />}>
            Delete my account
          </Button>
        </div>
      </Section>

      <div className="pb-2 text-center text-[10px] leading-relaxed text-ink-900/25">
        Gamma · AI day OS · secured with scrypt, JWT sessions, AES-256-GCM file storage and client-side credential encryption.
        <br />
        Data folder stays on this machine.
      </div>

      <ConfirmDialog
        open={deleteOpen}
        title="Delete your account?"
        description="This permanently deletes your workspace, PDFs and credentials. Type your account password to confirm."
        confirmLabel="Delete everything"
        onClose={() => {
          setDeleteOpen(false)
          setDeletePassword('')
        }}
        onConfirm={deleteAccount}
      >
        <Field label="Account password">
          <Input
            type="password"
            value={deletePassword}
            onChange={(event) => setDeletePassword(event.target.value)}
            placeholder="Your Gamma password"
            autoFocus
          />
        </Field>
      </ConfirmDialog>
    </div>
  )
}
