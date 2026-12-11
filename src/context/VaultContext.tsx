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
import { api } from '@/lib/api'
import {
  VAULT_ITERATIONS,
  checkVerifier,
  decryptCredential,
  deriveVaultKey,
  encryptCredential,
  generateSalt,
  makeVerifier,
} from '@/lib/crypto'
import type { DecryptedCredential, VaultMeta } from '@/types'
import { useAuth } from './AuthContext'
import { useWorkspace } from './WorkspaceContext'
import { useToast } from './ToastContext'

type VaultStatus = 'loading' | 'unset' | 'locked' | 'unlocked'

interface VaultContextValue {
  status: VaultStatus
  meta: VaultMeta | null
  setup: (pin: string) => Promise<void>
  unlock: (pin: string) => Promise<void>
  lock: () => void
  reset: (password: string) => Promise<void>
  encryptPayload: (payload: DecryptedCredential) => Promise<string>
  decryptPayload: (blob: string) => Promise<DecryptedCredential>
}

const VaultContext = createContext<VaultContextValue | null>(null)

export function VaultProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const { data } = useWorkspace()
  const { toast } = useToast()
  const [meta, setMeta] = useState<VaultMeta | null>(null)
  const [status, setStatus] = useState<VaultStatus>('loading')
  const [key, setKey] = useState<CryptoKey | null>(null)
  const lastActivity = useRef(Date.now())

  useEffect(() => {
    let cancelled = false
    setKey(null)
    if (!user) {
      setMeta(null)
      setStatus('loading')
      return () => {
        cancelled = true
      }
    }
    setStatus('loading')
    api
      .get<VaultMeta>('/vault')
      .then((result) => {
        if (cancelled) return
        setMeta(result)
        setStatus(result.exists ? 'locked' : 'unset')
      })
      .catch(() => {
        if (!cancelled) {
          setMeta({ exists: false })
          setStatus('unset')
        }
      })
    return () => {
      cancelled = true
    }
  }, [user?.id])

  const touch = useCallback(() => {
    lastActivity.current = Date.now()
  }, [])

  const setup = useCallback(
    async (pin: string) => {
      if (!user) throw new Error('Sign in first.')
      if (pin.length < 6) throw new Error('Use at least 6 characters for your vault PIN.')
      const salt = generateSalt()
      const derived = await deriveVaultKey(pin, salt, VAULT_ITERATIONS)
      const verifier = await makeVerifier(derived, user.id)
      await api.post('/vault/init', { salt, verifier, iterations: VAULT_ITERATIONS })
      setMeta({ exists: true, salt, verifier, iterations: VAULT_ITERATIONS })
      setKey(derived)
      setStatus('unlocked')
      touch()
      toast('Vault created', { description: 'Your secrets are encrypted on this device with AES-256-GCM.', variant: 'success' })
    },
    [toast, touch, user],
  )

  const unlock = useCallback(
    async (pin: string) => {
      if (!user) throw new Error('Sign in first.')
      if (!meta?.exists || !meta.salt || !meta.verifier) throw new Error('No vault is set up yet.')
      const derived = await deriveVaultKey(pin, meta.salt, meta.iterations ?? VAULT_ITERATIONS)
      const valid = await checkVerifier(derived, meta.verifier, user.id)
      if (!valid) throw new Error('That PIN does not unlock your vault.')
      setKey(derived)
      setStatus('unlocked')
      touch()
    },
    [meta, touch, user],
  )

  const lock = useCallback(() => {
    setKey(null)
    setStatus(meta?.exists ? 'locked' : 'unset')
  }, [meta?.exists])

  const reset = useCallback(
    async (password: string) => {
      await api.del('/vault', { password })
      setMeta({ exists: false })
      setKey(null)
      setStatus('unset')
      toast('Locker reset', { description: 'Every saved credential was permanently removed.', variant: 'success' })
    },
    [toast],
  )

  useEffect(() => {
    if (status !== 'unlocked') return
    const minutes = data?.settings.autoLockMinutes ?? 5
    if (minutes <= 0) return
    const handler = () => touch()
    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'scroll', 'touchstart']
    events.forEach((event) => window.addEventListener(event, handler, { passive: true }))
    const interval = window.setInterval(() => {
      if (Date.now() - lastActivity.current >= minutes * 60_000) {
        setKey(null)
        setStatus('locked')
        toast('Locker auto-locked', { description: 'Unlock with your vault PIN to view credentials again.' })
      }
    }, 5000)
    return () => {
      events.forEach((event) => window.removeEventListener(event, handler))
      window.clearInterval(interval)
    }
  }, [status, data?.settings.autoLockMinutes, toast, touch])

  const encryptPayload = useCallback(
    async (payload: DecryptedCredential) => {
      if (!key || !user) throw new Error('Unlock your vault first.')
      return encryptCredential(key, user.id, payload)
    },
    [key, user],
  )

  const decryptPayload = useCallback(
    async (blob: string) => {
      if (!key || !user) throw new Error('Unlock your vault first.')
      return decryptCredential<DecryptedCredential>(key, user.id, blob)
    },
    [key, user],
  )

  const value = useMemo<VaultContextValue>(
    () => ({ status, meta, setup, unlock, lock, reset, encryptPayload, decryptPayload }),
    [status, meta, setup, unlock, lock, reset, encryptPayload, decryptPayload],
  )

  return <VaultContext.Provider value={value}>{children}</VaultContext.Provider>
}

export function useVault() {
  const context = useContext(VaultContext)
  if (!context) throw new Error('useVault must be used inside VaultProvider')
  return context
}
