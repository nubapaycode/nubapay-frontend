import { type Attendee, type AttendeesPage, fetchAttendees, type FormField } from '@/lib/accreditation'
import { getAuthToken } from '@/lib/authSession'

/** Primer pedido: alcanza para la mayoría de los eventos y llega rápido. */
const FIRST_LOAD = 500
/** Hasta acá se baja la lista entera para buscar en el dispositivo; con más gente, busca el servidor. */
const MAX_LOCAL = 10_000

export type AttendeeListState = {
  /** Lo último que llegó, del registro más nuevo al más viejo (puede no estar completo). */
  page: AttendeesPage | null
  /** Está toda la lista: se puede buscar, filtrar y paginar sin ir al servidor. */
  complete: boolean
  error: string
}

const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/** Nombre y organización listos para buscar; se calculan una vez por persona. */
const texts = new WeakMap<Attendee, { name: string; organization: string }>()
function textsOf(a: Attendee) {
  let t = texts.get(a)
  if (!t) texts.set(a, (t = { name: fold(`${a.first_name} ${a.last_name}`), organization: fold(a.organization ?? '') }))
  return t
}

/** Igual que `clean_dni` del backend: sin puntos ni guiones; null si no parece un documento. */
function cleanDni(q: string): string | null {
  const s = q.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^DNI/, '')
  return s.length >= 5 && s.length <= 20 && /\d/.test(s) ? s : null
}

export type AttendeeFilters = { q: string; status: '' | 'checked_in' | 'pending'; answers: Record<string, string> }

/** Mismos criterios que `_attendee_filters` del backend (el CSV se exporta con esos). */
export function filterAttendees(people: Attendee[], fields: FormField[], { q, status, answers }: AttendeeFilters): Attendee[] {
  const text = q.trim()
  const plain = text.toLowerCase()
  const folded = fold(text)
  const words = fold(text.replace(/,/g, ' ')).split(/\s+/).filter(Boolean).slice(0, 6)
  const dni = cleanDni(text)
  const matchesText = (a: Attendee) => {
    const { name, organization } = textsOf(a)
    return (
      (words.length > 0 && words.every(w => name.includes(w))) ||
      Boolean(dni && a.dni?.includes(dni)) ||
      Boolean(a.email?.toLowerCase().includes(plain)) ||
      organization.includes(folded) ||
      Boolean(a.phone?.toLowerCase().includes(plain)) ||
      String(a.order_number ?? '').includes(plain)
    )
  }
  const byAnswer = fields.filter(f => answers[f.key] && (f.type === 'checkbox' || f.type === 'choice'))
  const matchesAnswer = (a: Attendee, f: FormField) => {
    const value = a.answers[f.key]
    if (f.type === 'checkbox') return (value === true) === (answers[f.key] === '1')
    return Array.isArray(value) ? value.includes(answers[f.key]) : value === answers[f.key]
  }
  return people.filter(
    a =>
      (!status || a.checked_in === (status === 'checked_in')) &&
      byAnswer.every(f => matchesAnswer(a, f)) &&
      (!text || matchesText(a)),
  )
}

/** Asistentes de un evento en memoria: se muestran al instante al volver y se actualizan atrás. */
export class AttendeeList {
  private state: AttendeeListState = { page: null, complete: false, error: '' }
  private listeners = new Set<() => void>()
  private loading: Promise<void> | null = null
  private loadedAt = 0

  constructor(private eventId: string) {}

  getState = () => this.state

  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }

  private set(patch: Partial<AttendeeListState>) {
    this.state = { ...this.state, ...patch }
    this.listeners.forEach(fn => fn())
  }

  /** Actualiza si lo que hay tiene más de `maxAge` ms. Si ya se está bajando, espera esa. */
  refresh = (maxAge = 0): Promise<void> => {
    if (this.loading) return this.loading
    if (this.state.page && Date.now() - this.loadedAt < maxAge) return Promise.resolve()
    return this.start()
  }

  /** Después de agregar o borrar a alguien: lo que ya venía en camino puede ser de antes, se pide de nuevo. */
  reload = async (): Promise<void> => {
    await this.loading
    await this.refresh()
  }

  /** Saca a una persona de la lista ya, sin esperar al servidor. */
  remove = (id: string) => {
    const page = this.state.page
    const gone = page?.attendees.find(a => a.id === id)
    if (!page || !gone) return
    this.set({
      page: {
        ...page,
        attendees: page.attendees.filter(a => a.id !== id),
        counts: {
          ...page.counts,
          registered: Math.max(0, page.counts.registered - 1),
          checked_in: Math.max(0, page.counts.checked_in - (gone.checked_in ? 1 : 0)),
        },
        pagination: { ...page.pagination, total: Math.max(0, page.pagination.total - 1) },
      },
    })
  }

  private start(): Promise<void> {
    this.loading = this.load().finally(() => {
      this.loading = null
    })
    return this.loading
  }

  private async load(): Promise<void> {
    // Ya se sabe que no entra en el primer pedido: se va directo a la lista entera.
    const known = this.state.complete ? (this.state.page?.pagination.total ?? 0) : 0
    const first = await this.fetch(known > FIRST_LOAD ? MAX_LOCAL : FIRST_LOAD)
    if (first && !this.state.complete && first.pagination.total <= MAX_LOCAL && first.pagination.page_size >= FIRST_LOAD) {
      await this.fetch(MAX_LOCAL)
    }
  }

  private async fetch(pageSize: number): Promise<AttendeesPage | null> {
    const r = await fetchAttendees(this.eventId, new URLSearchParams({ page: '1', page_size: String(pageSize) }))
    if (!r.ok) {
      this.set({ error: r.error })
      return null
    }
    this.loadedAt = Date.now()
    this.set({ page: r.data, complete: r.data.attendees.length >= r.data.pagination.total, error: '' })
    return r.data
  }
}

let current: { key: string; list: AttendeeList } | null = null

/** La lista del último evento abierto (por sesión) queda en memoria. */
export function attendeeListFor(eventId: string): AttendeeList {
  const key = `${eventId}:${getAuthToken() ?? ''}`
  if (current?.key !== key) current = { key, list: new AttendeeList(eventId) }
  return current.list
}

/** Solo para tests. */
export function resetAttendeeLists() {
  current = null
}
