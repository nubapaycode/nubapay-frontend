import { formatEventDateLong } from '@/lib/eventDate'
import { formatPrice } from '@/lib/utils'

const TIME_ZONE = 'America/Argentina/Buenos_Aires'

export const fmtInt = (n: number) => new Intl.NumberFormat('es-AR').format(Math.round(n))
export const fmtMoney = (n: number) => formatPrice(Math.round(n))
export const pct = (n: number) => `${Math.round(n * 100)}%`

/** "Domingo 20 de diciembre de 2026" en la zona del evento. */
export function weekdayDate(iso: string) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const wd = new Intl.DateTimeFormat('es-AR', { timeZone: TIME_ZONE, weekday: 'long' }).format(d)
  return `${wd.charAt(0).toUpperCase()}${wd.slice(1)} ${formatEventDateLong(iso)}`
}

/** "jueves 18" para una fecha de calendario "2026-12-18". */
export function dayLabel(date: string, style: 'long' | 'short' = 'long') {
  const d = new Date(`${date}T12:00:00Z`)
  if (Number.isNaN(d.getTime())) return date
  const wd = new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', weekday: style }).format(d).replace('.', '')
  return `${wd} ${d.getUTCDate()}`
}

/** "Del viernes 19 al domingo 21 de diciembre de 2026", para eventos de varias jornadas. */
export function dayRange(first: string, last: string) {
  const a = new Date(`${first}T12:00:00Z`)
  const b = new Date(`${last}T12:00:00Z`)
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return ''
  const month = (d: Date) => new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', month: 'long' }).format(d)
  const head = a.getUTCMonth() === b.getUTCMonth() ? dayLabel(first) : `${dayLabel(first)} de ${month(a)}`
  return `Del ${head} al ${dayLabel(last)} de ${month(b)} de ${b.getUTCFullYear()}`
}

export const capitalize = (s: string) => (s ? `${s[0].toUpperCase()}${s.slice(1)}` : s)

export function slug(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'evento'
}
