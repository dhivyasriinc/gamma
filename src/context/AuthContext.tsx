import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, ApiError } from '@/lib/api'
import type { User } from '@/types'

interface AuthContextValue {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  signup: (name: string, email: string, password: string) => Promise<void>
  demo: () => Promise<void>
  logout: () => Promise<void>
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  const refreshUser = useCallback(async () => {
    try {
      const data = await api.get<{ user: User }>('/auth/me', undefined)
      setUser(data.user)
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401) {
        console.warn('[gamma] session check failed', error)
      }
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refreshUser()
  }, [refreshUser])

  useEffect(() => {
    const onUnauthorized = () => setUser(null)
    window.addEventListener('gamma:unauthorized', onUnauthorized)
    return () => window.removeEventListener('gamma:unauthorized', onUnauthorized)
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const data = await api.post<{ user: User }>('/auth/login', { email, password }, true)
    setUser(data.user)
  }, [])

  const signup = useCallback(async (name: string, email: string, password: string) => {
    const data = await api.post<{ user: User }>('/auth/signup', { name, email, password }, true)
    setUser(data.user)
  }, [])

  const demo = useCallback(async () => {
    const data = await api.post<{ user: User }>('/auth/demo', {}, true)
    setUser(data.user)
  }, [])

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout')
    } catch {
      /* local sign-out still wins */
    }
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({ user, loading, login, signup, demo, logout, refreshUser }),
    [user, loading, login, signup, demo, logout, refreshUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
