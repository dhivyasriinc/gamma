import { clsx, type ClassValue } from 'clsx'
import {
  addDays,
  eachDayOfInterval,
  endOfWeek,
  format,
  isToday,
  parseISO,
  startOfWeek,
  subDays,
} from 'date-fns'
import type { EventStatus, Tone } from '@/types'

export const cn = (...inputs: ClassValue[]) => clsx(inputs)

export const APP_NAME = 'Gamma'

/* ------------------------------------------------------------------ */
/*  Dates                                                              */
/* ------------------------------------------------------------------ */

export const todayISO = () => format(new Date(), 'yyyy-MM-dd')
export const toDate = (iso: string) => parseISO(iso)
export const toISO = (date: Date) => format(date, 'yyyy-MM-dd')

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export function monthGrid(month: Date): Date[] {
  const start = startOfWeek(new Date(month.getFullYear(), month.getMonth(), 1), { weekStartsOn: 1 })
  const end = endOfWeek(new Date(month.getFullYear(), month.getMonth() + 1, 0), { weekStartsOn: 1 })
  const days = eachDayOfInterval({ start, end })
  while (days.length < 42) days.push(addDays(days[days.length - 1], 1))
  return days.slice(0, 42)
}

export function monthLabel(date: Date) {
  return format(date, 'MMMM yyyy')
}

export function dayLabel(iso: string) {
  const date = toDate(iso)
  if (isToday(date)) return 'Today'
  if (isToday(addDays(date, 1))) return 'Yesterday'
  if (isToday(subDays(date, 1))) return 'Tomorrow'
  return format(date, 'EEE, MMM d')
}

export function longDayLabel(iso: string) {
  return format(toDate(iso), 'EEEE, MMMM d')
}

export function shortDate(iso: string) {
  return format(toDate(iso), 'MMM d')
}

export function timeLabel(time: string | null) {
  if (!time) return ''
  const [hourRaw, minute] = time.split(':').map(Number)
  const suffix = hourRaw >= 12 ? 'PM' : 'AM'
  const hour = hourRaw % 12 === 0 ? 12 : hourRaw % 12
  return `${hour}:${String(minute).padStart(2, '0')} ${suffix}`
}

export function greeting() {
  const hour = new Date().getHours()
  if (hour < 5) return 'Still up'
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  if (hour < 21) return 'Good evening'
  return 'Winding down'
}

export function relativeFromNow(iso: string) {
  const diff = Math.round((toDate(iso).getTime() - new Date(todayISO()).getTime()) / 86400000)
  if (diff === 0) return 'today'
  if (diff === 1) return 'tomorrow'
  if (diff === -1) return 'yesterday'
  if (diff > 1) return `in ${diff} days`
  return `${Math.abs(diff)} days ago`
}

/* ------------------------------------------------------------------ */
/*  Formatting                                                         */
/* ------------------------------------------------------------------ */

export function formatBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB'
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function initials(name: string) {
  return String(name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

export function firstName(name: string) {
  return String(name || '').trim().split(/\s+/)[0] || 'there'
}

/* ------------------------------------------------------------------ */
/*  Tones                                                              */
/* ------------------------------------------------------------------ */

export interface ToneStyle {
  name: string
  dot: string
  soft: string
  softText: string
  text: string
  border: string
  bar: string
  swatch: string
  cell: string
  solid: string
}

export const TONES: Record<Tone, ToneStyle> = {
  red: {
    name: 'Coral',
    dot: 'bg-coral-500',
    soft: 'bg-coral-50',
    softText: 'text-coral-700',
    text: 'text-coral-600',
    border: 'border-coral-200',
    bar: 'bg-coral-500',
    swatch: 'bg-coral-500',
    cell: 'bg-coral-50 border-coral-200 shadow-[0_0_0_3px_rgba(232,86,75,0.12)]',
    solid: 'bg-coral-500 text-white',
  },
  violet: {
    name: 'Violet',
    dot: 'bg-violet-500',
    soft: 'bg-violet-50',
    softText: 'text-violet-700',
    text: 'text-violet-600',
    border: 'border-violet-200',
    bar: 'bg-violet-500',
    swatch: 'bg-violet-500',
    cell: 'bg-violet-50 border-violet-200 shadow-[0_0_0_3px_rgba(124,108,232,0.10)]',
    solid: 'bg-violet-500 text-white',
  },
  green: {
    name: 'Green',
    dot: 'bg-emerald-500',
    soft: 'bg-emerald-50',
    softText: 'text-emerald-700',
    text: 'text-emerald-600',
    border: 'border-emerald-200',
    bar: 'bg-emerald-500',
    swatch: 'bg-emerald-500',
    cell: 'bg-emerald-50 border-emerald-200 shadow-[0_0_0_3px_rgba(16,185,129,0.10)]',
    solid: 'bg-emerald-500 text-white',
  },
  amber: {
    name: 'Amber',
    dot: 'bg-amber-500',
    soft: 'bg-amber-50',
    softText: 'text-amber-700',
    text: 'text-amber-600',
    border: 'border-amber-200',
    bar: 'bg-amber-500',
    swatch: 'bg-amber-500',
    cell: 'bg-amber-50 border-amber-200 shadow-[0_0_0_3px_rgba(245,158,11,0.12)]',
    solid: 'bg-amber-500 text-white',
  },
  blue: {
    name: 'Sky',
    dot: 'bg-sky-500',
    soft: 'bg-sky-50',
    softText: 'text-sky-700',
    text: 'text-sky-600',
    border: 'border-sky-200',
    bar: 'bg-sky-500',
    swatch: 'bg-sky-500',
    cell: 'bg-sky-50 border-sky-200 shadow-[0_0_0_3px_rgba(14,165,233,0.10)]',
    solid: 'bg-sky-500 text-white',
  },
  slate: {
    name: 'Slate',
    dot: 'bg-slate-400',
    soft: 'bg-slate-50',
    softText: 'text-slate-600',
    text: 'text-slate-500',
    border: 'border-slate-200',
    bar: 'bg-slate-400',
    swatch: 'bg-slate-400',
    cell: 'bg-slate-50 border-slate-200',
    solid: 'bg-slate-600 text-white',
  },
}

export const TONE_LIST: Tone[] = ['red', 'violet', 'amber', 'green', 'blue', 'slate']

export const HIGHLIGHT_TONES: Tone[] = ['red', 'violet', 'green', 'amber', 'blue']

export const STATUS_STYLES: Record<EventStatus, { label: string; className: string }> = {
  applied: { label: 'Applied', className: 'bg-violet-50 text-violet-700 ring-violet-200' },
  shortlisted: { label: 'Shortlisted', className: 'bg-amber-50 text-amber-700 ring-amber-200' },
  interview: { label: 'Interview', className: 'bg-sky-50 text-sky-700 ring-sky-200' },
  upcoming: { label: 'Upcoming', className: 'bg-coral-50 text-coral-700 ring-coral-200' },
  won: { label: 'Won', className: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  rejected: { label: 'Rejected', className: 'bg-rose-50 text-rose-700 ring-rose-200' },
}

export const EVENT_STATUSES = Object.keys(STATUS_STYLES) as EventStatus[]

export function passwordStrength(password: string) {
  let score = 0
  if (password.length >= 8) score += 1
  if (password.length >= 14) score += 1
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1
  if (/\d/.test(password)) score += 1
  if (/[^A-Za-z0-9]/.test(password)) score += 1
  score = Math.min(4, Math.max(0, score - 1))
  const labels = ['Very weak', 'Weak', 'Okay', 'Strong', 'Excellent']
  const colors = ['bg-rose-400', 'bg-orange-400', 'bg-amber-400', 'bg-emerald-400', 'bg-emerald-500']
  return { score, label: labels[score], color: colors[score] }
}

export function generatePassword(length = 20) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*-_=+'
  const values = new Uint32Array(length)
  crypto.getRandomValues(values)
  return Array.from(values, (value) => alphabet[value % alphabet.length]).join('')
}

export function sortTasks<T extends { date: string; time: string | null }>(tasks: T[]) {
  return [...tasks].sort(
    (a, b) => a.date.localeCompare(b.date) || (a.time ?? '99:99').localeCompare(b.time ?? '99:99'),
  )
}

export function isStandalone() {
  if (typeof window === 'undefined') return false
  return window.matchMedia('(display-mode: standalone)').matches || Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone)
}

export function isIOS() {
  if (typeof navigator === 'undefined') return false
  return /iphone|ipad|ipod/i.test(navigator.userAgent)
}
