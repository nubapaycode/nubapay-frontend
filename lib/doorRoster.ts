import { type DoorAttendee, type DoorMarkResult, type FormField, fetchDoorRoster, saveDoorMark } from '@/lib/accreditation'
import { getAuthToken } from '@/lib/authSession'

/** Minúsculas y sin tildes, para buscar y ordenar. */
const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

export type DoorStatus = '' | 'pending' | 'checked_in'

/** Una persona con sus textos de búsqueda ya calculados: nombre y DNI, y sus otros datos (organización, representante…). */
export type DoorPerson = DoorAttendee & { search: string; more: string }

export type MarkKind = 'check-in' | 'guests' | 'representatives'
export type MarkValue = boolean | string[]

/** Cambio que el servidor no registró (ingreso, invitados o representantes): la pantalla ya volvió atrás y se puede reintentar. */
export type FailedMark = {
  id: string
  kind: MarkKind
  /** Lo que se quiso marcar. */
  value: MarkValue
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

/** `want`: lo último que se tocó. */
type Job = { want: MarkValue; done: Promise<void> }

type Saved = Pick<DoorMarkResult, 'checked_in' | 'checked_in_at' | 'with_guests' | 'entered_by'>

/** Qué dato cambia cada botón, cómo se manda y cómo se lee. */
const MARKS: Record<MarkKind, { fields: (a: Saved) => Partial<Saved>; body: (v: MarkValue) => Parameters<typeof saveDoorMark>[2]; value: (a: Partial<Saved>) => MarkValue | undefined }> = {
  'check-in': {
    fields: a => ({ checked_in: a.checked_in, checked_in_at: a.checked_in_at }),
    body: v => ({ entered: v as boolean }),
    value: a => a.checked_in,
  },
  guests: { fields: a => ({ with_guests: a.with_guests }), body: v => ({ with_guests: v as boolean }), value: a => a.with_guests },
  representatives: { fields: a => ({ entered_by: a.entered_by ?? [] }), body: v => ({ entered_by: v as string[] }), value: a => a.entered_by },
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

const collator = new Intl.Collator('es', { sensitivity: 'base' })
/** Por apellido; quien no tiene (una empresa), por su nombre. */
const byName = (a: DoorPerson, b: DoorPerson) =>
  collator.compare(a.last_name || a.first_name, b.last_name || b.first_name) || collator.compare(a.first_name, b.first_name) || (a.id < b.id ? -1 : 1)

const toPerson = (a: DoorAttendee): DoorPerson => ({
  ...a,
  search: fold(`${a.first_name} ${a.last_name} ${a.dni ?? ''}`),
  more: fold([a.organization ?? '', ...Object.values(a.answers).flat().filter(v => typeof v === 'string')].join(' ')),
})

/** Busca por DNI (cualquier parte, con o sin puntos), por nombre y apellido o por otro dato de la persona, como su
 * representante o su organización (cada palabra por separado, sin tildes ni orden). Primero quienes coinciden por nombre.
 * `keep`: recién acreditados acá, que siguen en "Faltan" para poder marcar invitados o representantes. */
export function searchPeople(people: DoorPerson[], q: string, status: DoorStatus, keep?: ReadonlySet<string>): DoorPerson[] {
  const text = q.trim()
  const words = fold(text).split(/[\s,]+/).filter(Boolean)
  const matchesWords = (p: DoorPerson) => words.every(w => p.search.includes(w))
  if (/\d/.test(text)) {
    const doc = fold(text).toUpperCase().replace(/[^A-Z0-9]/g, '')
    // Primero el DNI exacto, después los que empiezan así.
    const rank = (p: DoorPerson) => (p.dni === doc ? 0 : p.dni?.startsWith(doc) ? 1 : 2)
    return people.filter(p => p.dni?.includes(doc) || matchesWords(p)).sort((a, b) => rank(a) - rank(b))
  }
  if (text) {
    const byName = people.filter(matchesWords)
    const byMore = people.filter(p => !matchesWords(p) && words.every(w => p.search.includes(w) || p.more.includes(w)))
    return [...byName, ...byMore]
  }
  if (status === 'pending') return people.filter(p => !p.checked_in || keep?.has(p.id))
  if (status === 'checked_in') {
    return people.filter(p => p.checked_in).sort((a, b) => ((a.checked_in_at ?? '') < (b.checked_in_at ?? '') ? 1 : -1))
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
  /** Guardados en curso, por persona y dato. */
  private jobs = new Map<string, Job>()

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

  private failedWithout(id: string, kind: MarkKind): FailedMark[] {
    return this.state.failed.filter(f => f.id !== id || f.kind !== kind)
  }

  /** Registra el ingreso (o lo deshace): se ve al instante y se guarda atrás. */
  mark = (id: string, entered: boolean): Promise<void> => this.change(id, 'check-in', entered)

  /** Marca si viene con invitados (solo informativo). Igual que el ingreso. */
  setGuests = (id: string, withGuests: boolean): Promise<void> => this.change(id, 'guests', withGuests)

  /** Qué representantes entraron en su lugar (solo informativo). Igual que el ingreso. */
  setRepresentatives = (id: string, names: string[]): Promise<void> => this.change(id, 'representatives', names)

  /** Vuelve a mandar un cambio que falló. */
  retry = (f: FailedMark): Promise<void> => this.change(f.id, f.kind, f.value)

  /**
   * Muestra el cambio ya y lo guarda atrás. No hay que esperar para volver a tocar: si algo se está guardando, queda
   * anotado lo último que se quiso y se manda al terminar. Cada dato se guarda por separado.
   */
  private change(id: string, kind: MarkKind, value: MarkValue): Promise<void> {
    const person = this.state.people.find(p => p.id === id)
    if (!person) return Promise.resolve()
    const key = `${id}:${kind}`
    const running = this.jobs.get(key)
    const retry = this.state.failed.some(f => f.id === id && f.kind === kind)
    const before = MARKS[kind].fields(person)
    const now =
      kind === 'check-in'
        ? { checked_in: value as boolean, checked_in_at: value ? new Date().toISOString() : null }
        : kind === 'guests'
          ? { with_guests: value as boolean }
          : { entered_by: value as string[] }
    const job = running ?? { want: value, done: Promise.resolve() }
    job.want = value
    this.jobs.set(key, job)
    this.set({ people: this.replace(id, now), saving: this.savingIds(), failed: this.failedWithout(id, kind) })
    if (!running) job.done = this.save(id, kind, job, before, retry)
    return job.done
  }

  /** `saved`: cómo está en el servidor, para volver atrás si falla. */
  private async save(id: string, kind: MarkKind, job: Job, saved: Partial<DoorAttendee>, retry: boolean): Promise<void> {
    for (;;) {
      const value = job.want
      const r = await saveDoorMark(this.eventId, id, MARKS[kind].body(value))
      const already = !r.ok && r.code === 'already'
      const answer = r.ok ? r.data.attendee : already ? r.attendee : undefined
      if (answer) saved = MARKS[kind].fields(answer)
      // Mientras se guardaba se volvió a tocar: se manda lo último (si hace falta) y recién ahí se termina.
      if (!same(job.want, value) && !same(job.want, MARKS[kind].value(saved))) continue
      this.jobs.delete(`${id}:${kind}`)
      const ok = r.ok || !same(job.want, value)
      // Al reintentar, "ya había ingresado" casi siempre es el primer intento, que sí había llegado.
      const notice = ok || (already && retry) ? [] : [{ id, kind, value, error: r.error, already }]
      this.set({ people: this.replace(id, saved), saving: this.savingIds(), failed: [...this.state.failed, ...notice] })
      return
    }
  }

  private savingIds(): Set<string> {
    return new Set([...this.jobs.keys()].map(k => k.slice(0, k.indexOf(':'))))
  }

  dismiss = (id: string, kind: MarkKind) => this.set({ failed: this.failedWithout(id, kind) })
}

/** La última lista abierta queda en memoria: al volver a la pantalla aparece al instante. */
let current: { key: string; roster: DoorRoster } | null = null

export function doorRosterFor(eventId: string): DoorRoster {
  const key = `${eventId}:${getAuthToken() ?? ''}`
  if (current?.key !== key) current = { key, roster: new DoorRoster(eventId) }
  return current.roster
}
