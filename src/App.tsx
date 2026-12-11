import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { LogoMark } from '@/components/layout/Logo'
import { useAuth } from '@/context/AuthContext'
import { AuthPage } from '@/pages/AuthPage'
import { CalendarPage } from '@/pages/CalendarPage'
import { DashboardPage } from '@/pages/DashboardPage'
import { NotesPage } from '@/pages/NotesPage'
import { PasswordsPage } from '@/pages/PasswordsPage'
import { SettingsPage } from '@/pages/SettingsPage'
import { VaultPage } from '@/pages/VaultPage'

function Splash() {
  return (
    <div className="grid min-h-[100dvh] place-items-center bg-cream-100">
      <div className="flex animate-fade-in flex-col items-center gap-3">
        <LogoMark className="h-11 w-11" />
        <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-ink-900/25">Opening your day</p>
      </div>
    </div>
  )
}

function ProtectedShell() {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <Splash />
  if (!user) return <Navigate to="/auth" replace state={{ from: location.pathname + location.search }} />
  return <AppShell />
}

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [pathname])
  return null
}

export function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/auth" element={<AuthPage />} />
        <Route element={<ProtectedShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="calendar" element={<CalendarPage />} />
          <Route path="notes" element={<NotesPage />} />
          <Route path="vault" element={<VaultPage />} />
          <Route path="passwords" element={<PasswordsPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}
