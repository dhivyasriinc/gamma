import { CalendarDays, FileText, KeyRound, LayoutDashboard, NotebookPen, Settings, type LucideIcon } from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  short: string
  icon: LucideIcon
  end?: boolean
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', short: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/calendar', label: 'Calendar & Chat', short: 'Calendar', icon: CalendarDays },
  { to: '/notes', label: 'Short Notes & Logs', short: 'Notes', icon: NotebookPen },
  { to: '/vault', label: 'PDF Vault', short: 'Vault', icon: FileText },
  { to: '/passwords', label: 'Password Locker', short: 'Passwords', icon: KeyRound },
]

export const MOBILE_NAV = NAV_ITEMS.filter((item) => item.to !== '/' && item.to !== '/settings')

export const SETTINGS_ITEM: NavItem = { to: '/settings', label: 'Settings', short: 'Settings', icon: Settings }
