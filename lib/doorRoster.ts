import { type DoorAttendee, type FormField, fetchDoorRoster, setDoorCheckIn, setDoorGuests } from '@/lib/accreditation'
import { getAuthToken } from '@/lib/authSession'

/** Minúsculas y sin tildes, para buscar y ordenar. */
const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

export type DoorStatus = '' | 'pending' | 'checked_in'

/** Una persona con su texto de búsqueda ya calculado. */
export type DoorPerson = DoorAttendee & { search: string }

/** Cambio que el servidor no registró (ingreso o invitados): la pantalla ya volvió atrás y se puede reintentar. */
export type FailedMark = {
  id: string
  kind: 'check-in' | 'guests'
  /** Lo que se quiso marcar. */
  value: boolean
  error: string
  /** Otra puerta se adelantó: no hay nada para reintentar. */
  already: boolean
}

export type DoorRosterState = {
  people: DoorPerson[]
  fields: FormField[]
  /** La lista está entera: recién ahí se puede decir que alguien "no está". */
  ready: boolean
  error: string
  /** Personas con un cambio ya mostrado en pantalla que todavía se está guardando. */
  saving: ReadonlySet<string>
  failed: FailedMark[]
}

const collator = new Intl.Collator('es', { sensitivity: 'base' })
/** Por apellido; quien no tiene (una empresa), por su nombre. */
const byName = (a: DoorPerson, b: DoorPerson) =>
  collator.compare(a.last_name || a.first_name, b.last_name || b.first_name) || collator.compare(a.first_name, b.first_name) || (a.id < b.id ? -1 : 1)

const toPerson = (a: DoorAttendee): DoorPerson => ({ ...a, search: fold(`${a.first_name} ${a.last_name} ${a.dni ?? ''}`) })

/** Busca por DNI (cualquier parte, con o sin puntos) o por nombre y apellido (cada palabra por separado, sin tildes ni orden). */
export function searchPeople(people: DoorPerson[], q: string, status: DoorStatus): DoorPerson[] {
  const text = q.trim()
  const words = fold(text).split(/[\s,]+/).filter(Boolean)
  const matchesWords = (p: DoorPerson) => words.every(w => p.search.includes(w))
  if (/\d/.test(text)) {
    const doc = fold(text).toUpperCase().replace(/[^A-Z0-9]/g, '')
    // Primero el DNI exacto, después los que empiezan así.
    const rank = (p: DoorPerson) => (p.dni === doc ? 0 : p.dni?.startsWith(doc) ? 1 : 2)
    return people.filter(p => p.dni?.includes(doc) || matchesWords(p)).sort((a, b) => rank(a) - rank(b))
  }
  if (text) return people.filter(matchesWords)
  if (status === 'pending') return people.filter(p => !p.checked_in)
  if (status === 'checked_in') {
    return people.filter(p => p.checked_in).sort((a, b) => (b.checked_in_at ?? '').localeCompare(a.checked_in_at ?? ''))
  }
  return people
}

/**
 * Lista de asistencia en memoria. Se baja entera una vez y después solo viajan los cambios: buscar no usa la red
 * y el ingreso se ve al instante (se guarda atrás; si falla, vuelve atrás y queda el aviso en `failed`).
 */
export class DoorRoster {
  private state: DoorRosterState = { people: [], fields: [], ready: false, error: '', saving: new Set(), failed: [] }
  private listeners = new Set<() => void>()
  private cursor: string | null = null
  private syncing: Promise<void> | null = null
  /** Reloj interno: una respuesta pedida antes de tocar a alguien no pisa lo que se marcó después. */
  private clock = 0
  private touched = new Map<string, number>()

  constructor(private eventId: string) {}

  getState = () => this.state

  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }

  private set(patch: Partial<DoorRosterState>) {
    this.state = { ...this.state, ...patch }
    this.listeners.forEach(fn => fn())
  }

  /** Trae lo que cambió (o la lista entera, la primera vez). Si ya hay una en curso, espera esa. */
  sync = (): Promise<void> => {
    this.syncing ??= (this.cursor ? this.loadChanges(this.cursor) : this.loadAll()).finally(() => {
      this.syncing = null
    })
    return this.syncing
  }

  private async loadAll(): Promise<void> {
    const startedAt = ++this.clock
    const rows = new Map<string, DoorPerson>()
    let cursor: string | null = null
    let after: string | null = null
    do {
      const r = await fetchDoorRoster(this.eventId, after ? { after } : {})
      if (!r.ok) {
        this.set({ error: r.error })
        return
      }
      cursor ??= r.data.cursor
      after = r.data.next
      for (const a of r.data.attendees) rows.set(a.id, toPerson(a))
      // La primera vez se muestra lo que va llegando.
      if (!this.state.ready) this.set({ people: this.merge(rows, startedAt), fields: r.data.fields, ready: !after, error: '' })
      else if (!after) this.set({ people: this.merge(rows, startedAt), fields: r.data.fields, error: '' })
    } while (after)
    this.cursor = cursor
  }

  private async loadChanges(since: string): Promise<void> {
    const startedAt = ++this.clock
    const r = await fetchDoorRoster(this.eventId, { since })
    if (!r.ok) {
      this.set({ error: r.error })
      return
    }
    const rows = new Map(this.state.people.map(p => [p.id, p]))
    for (const a of r.data.attendees) rows.set(a.id, toPerson(a))
    // Alguien se borró, se canceló, o cambiaron los datos que se muestran: se baja todo de nuevo.
    if (r.data.total !== rows.size || JSON.stringify(r.data.fields) !== JSON.stringify(this.state.fields)) return this.loadAll()
    this.cursor = r.data.cursor
    if (r.data.attendees.length || this.state.error) this.set({ people: this.merge(rows, startedAt), error: '' })
  }

  /** Lista ordenada con `rows`, salvo quienes se marcaron acá mientras viajaba la respuesta. */
  private merge(rows: Map<string, DoorPerson>, startedAt: number): DoorPerson[] {
    for (const p of this.state.people) {
      if (rows.has(p.id) && (this.state.saving.has(p.id) || (this.touched.get(p.id) ?? 0) > startedAt)) rows.set(p.id, p)
    }
    return [...rows.values()].sort(byName)
  }

  private replace(id: string, patch: Partial<DoorAttendee>): DoorPerson[] {
    this.touched.set(id, ++this.clock)
    return this.state.people.map(p => (p.id === id ? { ...p, ...patch } : p))
  }

  private savingWith(id: string, on: boolean): Set<string> {
    const next = new Set(this.state.saving)
    if (on) next.add(id)
    else next.delete(id)
    return next
  }

  private failedWithout(id: string, kind: FailedMark['kind']): FailedMark[] {
    return this.state.failed.filter(f => f.id !== id || f.kind !== kind)
  }

  /** Registra el ingreso (o lo deshace): se ve al instante y se guarda atrás. */
  mark = async (id: string, entered: boolean): Promise<void> => {
    const before = this.state.people.find(p => p.id === id)
    if (!before || this.state.saving.has(id)) return
    const retry = this.state.failed.some(f => f.id === id && f.kind === 'check-in')
    this.set({
      people: this.replace(id, { checked_in: entered, checked_in_at: entered ? new Date().toISOString() : null }),
      saving: this.savingWith(id, true),
      failed: this.failedWithout(id, 'check-in'),
    })
    const r = await setDoorCheckIn(this.eventId, id, entered)
    const saving = this.savingWith(id, false)
    if (r.ok) {
      this.set({ people: this.replace(id, r.data.attendee), saving })
      return
    }
    const already = r.code === 'already'
    // Si ya estaba así, vale lo que dice el servidor (con la hora del primer ingreso).
    const people = this.replace(id, (already && r.attendee) || { checked_in: before.checked_in, checked_in_at: before.checked_in_at })
    // Al reintentar, "ya había ingresado" casi siempre es el primer intento, que sí había llegado.
    const failed = already && retry ? this.state.failed : [...this.state.failed, { id, kind: 'check-in' as const, value: entered, error: r.error, already }]
    this.set({ people, saving, failed })
  }

  /** Marca si viene con invitados (solo informativo). Como el ingreso: se ve al instante y se guarda atrás. */
  setGuests = async (id: string, withGuests: boolean): Promise<void> => {
    const before = this.state.people.find(p => p.id === id)
    if (!before || this.state.saving.has(id)) return
    this.set({
      people: this.replace(id, { with_guests: withGuests }),
      saving: this.savingWith(id, true),
      failed: this.failedWithout(id, 'guests'),
    })
    const r = await setDoorGuests(this.eventId, id, withGuests)
    const saving = this.savingWith(id, false)
    if (r.ok) {
      this.set({ people: this.replace(id, r.data.attendee), saving })
      return
    }
    this.set({
      people: this.replace(id, { with_guests: before.with_guests }),
      saving,
      failed: [...this.state.failed, { id, kind: 'guests', value: withGuests, error: r.error, already: false }],
    })
  }

  dismiss = (id: string, kind: FailedMark['kind']) => this.set({ failed: this.failedWithout(id, kind) })
}

/** La última lista abierta queda en memoria: al volver a la pantalla aparece al instante. */
let current: { key: string; roster: DoorRoster } | null = null

export function doorRosterFor(eventId: string): DoorRoster {
  const key = `${eventId}:${getAuthToken() ?? ''}`
  if (current?.key !== key) current = { key, roster: new DoorRoster(eventId) }
  return current.roster
}
