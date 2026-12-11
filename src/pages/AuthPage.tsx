import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import {
  ArrowRight,
  CalendarDays,
  Check,
  Eye,
  EyeOff,
  FileLock2,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Sparkles,
  UserRound,
} from 'lucide-react'
import { LogoMark } from '@/components/layout/Logo'
import { Button } from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Field'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import { cn } from '@/lib/utils'

type Mode = 'login' | 'signup'

const FEATURES = [
  {
    icon: CalendarDays,
    title: 'A calendar that listens',
    copy: '“Move my Friday task to Tuesday.” Done, with the right day highlighted.',
  },
  {
    icon: Sparkles,
    title: 'Wins, applications, notes',
    copy: 'One calm place for what you finished and what you’re waiting on.',
  },
  {
    icon: FileLock2,
    title: 'A vault that stays sealed',
    copy: 'PDFs encrypted at rest, credentials encrypted before they leave your device.',
  },
]

export function AuthPage() {
  const { user, loading, login, signup, demo } = useAuth()
  const { error: toastError, success } = useToast()
  const [mode, setMode] = useState<Mode>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [demoBusy, setDemoBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setError(null)
  }, [mode])

  if (loading) {
    return (
      <div className="grid min-h-[100dvh] place-items-center bg-cream-100">
        <div className="flex flex-col items-center gap-3">
          <LogoMark className="h-11 w-11" />
          <Loader2 className="h-4 w-4 animate-spin text-ink-900/25" />
        </div>
      </div>
    )
  }

  if (user) return <Navigate to="/" replace />

  const submit = async () => {
    const cleanEmail = email.trim()
    if (mode === 'signup' && name.trim().length < 2) {
      setError('Please tell Gamma your name.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('That email address doesn’t look right.')
      return
    }
    if (password.length < 8) {
      setError('Use a password with at least 8 characters.')
      return
    }
    if (mode === 'signup' && password !== confirm) {
      setError('Those passwords don’t match.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      if (mode === 'signup') {
        await signup(name.trim(), cleanEmail, password)
        success('Welcome to Gamma', 'Your private workspace is ready.')
      } else {
        await login(cleanEmail, password)
        success('Welcome back', 'Picking up where you left off.')
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Something went wrong. Try again.')
    } finally {
      setBusy(false)
    }
  }

  const startDemo = async () => {
    setDemoBusy(true)
    setError(null)
    try {
      await demo()
      success('Demo workspace ready', 'Poke around — nothing here touches your real data.')
    } catch (cause) {
      toastError('Could not start the demo', cause instanceof Error ? cause.message : undefined)
    } finally {
      setDemoBusy(false)
    }
  }

  return (
    <div className="min-h-[100dvh] bg-cream-100 lg:grid lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden bg-ink-900 px-10 py-10 text-white lg:flex lg:flex-col xl:px-16">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-coral-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 -left-20 h-80 w-80 rounded-full bg-violet-500/20 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 surface-dots opacity-[0.15]" />

        <div className="relative flex items-center gap-2.5">
          <LogoMark className="h-9 w-9" />
          <span className="flex flex-col leading-none">
            <span className="font-display text-[21px] font-semibold tracking-[-0.03em]">Gamma</span>
            <span className="mt-1 text-[9px] font-medium uppercase tracking-[0.26em] text-white/40">AI Day OS</span>
          </span>
        </div>

        <div className="relative mt-16 max-w-md">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/55">
            <Sparkles className="h-3 w-3 text-coral-400" /> Talk to your day
          </p>
          <h1 className="mt-5 font-display text-[38px] font-semibold leading-[1.08] tracking-[-0.035em] xl:text-[44px]">
            The calm home for
            <span className="text-coral-400"> everything </span>
            you’re juggling.
          </h1>
          <p className="mt-4 text-[13.5px] leading-relaxed text-white/50">
            One private workspace for your calendar, short notes, PDF vault and password locker — with an assistant that
            actually changes things instead of just talking.
          </p>
        </div>

        <ul className="relative mt-10 space-y-4">
          {FEATURES.map((feature) => (
            <li key={feature.title} className="flex items-start gap-3">
              <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white/[0.07] text-coral-300 ring-1 ring-inset ring-white/10">
                <feature.icon className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[12.5px] font-semibold text-white/85">{feature.title}</p>
                <p className="mt-0.5 max-w-sm text-[11px] leading-relaxed text-white/40">{feature.copy}</p>
              </div>
            </li>
          ))}
        </ul>

        <div className="relative mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-10 text-[9.5px] font-medium uppercase tracking-[0.14em] text-white/25">
          <span className="inline-flex items-center gap-1.5">
            <Lock className="h-3 w-3" /> Scoped to you
          </span>
          <span className="inline-flex items-center gap-1.5">
            <KeyRound className="h-3 w-3" /> AES-256 locker
          </span>
          <span className="inline-flex items-center gap-1.5">
            <FileLock2 className="h-3 w-3" /> Encrypted PDFs
          </span>
        </div>
      </aside>

      {/* Form panel */}
      <main className="flex min-h-[100dvh] flex-col justify-center px-4 py-10 sm:px-8">
        <div className="mx-auto w-full max-w-[410px]">
          <div className="mb-7 flex items-center gap-2.5 lg:hidden">
            <LogoMark className="h-9 w-9" />
            <span className="font-display text-[21px] font-semibold tracking-[-0.03em] text-ink-900">Gamma</span>
          </div>

          <div className="mb-6">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-900/35">
              {mode === 'login' ? 'Welcome back' : 'Start fresh'}
            </p>
            <h2 className="mt-1.5 font-display text-[28px] font-semibold tracking-[-0.03em] text-ink-900">
              {mode === 'login' ? 'Sign in to your day.' : 'Create your private workspace.'}
            </h2>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-900/45">
              {mode === 'login'
                ? 'Your tasks, notes, PDFs and locker stay exactly where you left them.'
                : 'No feeds, no noise. Just your calendar, your notes and your secrets.'}
            </p>
          </div>

          <div className="mb-5 grid grid-cols-2 gap-1 rounded-2xl border border-ink-900/[0.07] bg-white p-1">
            {(
              [
                { id: 'login', label: 'Sign in' },
                { id: 'signup', label: 'Create account' },
              ] as Array<{ id: Mode; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={cn(
                  'rounded-xl py-2 text-[12px] font-semibold transition',
                  mode === tab.id ? 'bg-ink-900 text-white shadow-sm' : 'text-ink-900/45 hover:bg-cream-50 hover:text-ink-900',
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <form
            className="card space-y-3.5 p-5 sm:p-6"
            onSubmit={(event) => {
              event.preventDefault()
              void submit()
            }}
          >
            {mode === 'signup' ? (
              <Field label="Your name">
                <div className="relative">
                  <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-900/30" />
                  <Input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Dhivya Sri"
                    autoComplete="name"
                    maxLength={80}
                    className="pl-9"
                    autoFocus
                  />
                </div>
              </Field>
            ) : null}

            <Field label="Email">
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-900/30" />
                <Input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  inputMode="email"
                  className="pl-9"
                  autoFocus={mode === 'login'}
                />
              </div>
            </Field>

            <Field label="Password" hint={mode === 'signup' ? 'At least 8 characters. Stored hashed with scrypt.' : undefined}>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-900/30" />
                <Input
                  type={show ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="••••••••"
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  maxLength={200}
                  className="pl-9 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShow((value) => !value)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-ink-900/35 transition hover:text-ink-900"
                  aria-label={show ? 'Hide password' : 'Show password'}
                >
                  {show ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
            </Field>

            {mode === 'signup' ? (
              <Field label="Confirm password">
                <div className="relative">
                  <Check className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-900/30" />
                  <Input
                    type={show ? 'text' : 'password'}
                    value={confirm}
                    onChange={(event) => setConfirm(event.target.value)}
                    placeholder="Repeat your password"
                    autoComplete="new-password"
                    maxLength={200}
                    className="pl-9"
                  />
                </div>
              </Field>
            ) : null}

            {error ? (
              <p className="rounded-xl bg-coral-50 px-3 py-2.5 text-[11.5px] font-medium leading-relaxed text-coral-700">{error}</p>
            ) : null}

            <Button type="submit" className="w-full" size="lg" loading={busy} icon={<ArrowRight className="h-4 w-4" />}>
              {mode === 'login' ? 'Sign in' : 'Create my workspace'}
            </Button>
          </form>

          <div className="my-4 flex items-center gap-3">
            <span className="h-px flex-1 bg-ink-900/10" />
            <span className="text-[9.5px] font-semibold uppercase tracking-[0.18em] text-ink-900/30">or explore first</span>
            <span className="h-px flex-1 bg-ink-900/10" />
          </div>

          <Button variant="secondary" className="w-full" onClick={startDemo} loading={demoBusy} icon={<Sparkles className="h-4 w-4 text-coral-500" />}>
            Try the demo workspace
          </Button>
          <p className="mt-2 text-center text-[10px] leading-relaxed text-ink-900/30">
            The demo creates a throwaway account with sample tasks, events and notes.
          </p>

          <p className="mt-7 text-center text-[10px] leading-relaxed text-ink-900/30">
            {mode === 'login' ? (
              <>
                New here?{' '}
                <button type="button" onClick={() => setMode('signup')} className="font-semibold text-coral-600 hover:underline">
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have a workspace?{' '}
                <button type="button" onClick={() => setMode('login')} className="font-semibold text-coral-600 hover:underline">
                  Sign in
                </button>
              </>
            )}
          </p>

          <p className="mt-1.5 text-center text-[9.5px] leading-relaxed text-ink-900/20">
            Every task, note, PDF and credential is scoped to your user — never shared.
          </p>
        </div>
      </main>
    </div>
  )
}
