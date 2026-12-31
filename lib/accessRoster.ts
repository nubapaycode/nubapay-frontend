import {
  type Attachment,
  type CheckResult,
  type CheckRoster,
  type CheckRosterContractor,
  type CheckRosterRow,
  type LastAccess,
  rosterApi,
} from '@/lib/accreditationRoster'
import { getAuthToken } from '@/lib/authSession'

/** Minúsculas y sin tildes, para buscar. */
const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
const plain = (s: string) => fold(s).toUpperCase().replace(/[^A-Z0-9]/g, '')
/** Lo mínimo para buscar. */
export const MIN_QUERY = 3

/** Una persona o vehículo con sus textos de búsqueda ya calculados. */
export type AccessEntry = {
  id: string
  row: CheckRosterRow
  contractor: CheckRosterContractor
  /** DNI o patente. */
  code: string
  /** Nombre, o marca y modelo. */
  name: string
  /** Nombre y empresa, sin tildes. */
  search: string
  company: string
}

export type AccessRosterState = {
  entries: AccessEntry[]
  lastAccess: Record<string, LastAccess>
  today: string
  /** La nómina está entera y es la de hoy: recién ahí se puede decir que alguien "no está". */
  ready: boolean
  error: string
}

const collator = new Intl.Collator('es', { sensitivity: 'base' })
const idOf = (r: CheckRosterRow) => (r.type === 'person' ? r.person.id : r.vehicle.id)
const contractorOf = (r: CheckRosterRow) => (r.type === 'person' ? r.person.contractor_id : r.vehicle.contractor_id)

function toEntry(row: CheckRosterRow, contractor: CheckRosterContractor): AccessEntry {
  const name = row.type === 'person' ? row.person.full_name : [row.vehicle.brand_model, row.vehicle.color].filter(Boolean).join(' ')
  return {
    id: idOf(row),
    row,
    contractor,
    code: row.type === 'person' ? row.person.dni : row.vehicle.plate,
    name,
    search: fold(name),
    company: fold(contractor.business_name),
  }
}

/**
 * Por cualquier parte del DNI o la patente (con o sin puntos y espacios), por el nombre en cualquier orden y sin
 * tildes, o por la empresa. Si algo coincide exacto con un DNI o una patente, va solo eso.
 */
export function searchAccess(entries: AccessEntry[], q: string): AccessEntry[] {
  const code = plain(q)
  if (code.length < MIN_QUERY) return []
  const exact = entries.filter(e => e.code === code)
  if (exact.length) return exact
  const words = fold(q).split(/[\s,]+/).filter(Boolean)
  const rank = (e: AccessEntry): number => {
    if (e.code.startsWith(code)) return 0
    if (e.code.includes(code)) return 1
    if (words.every(w => e.search.includes(w))) return 2
    return words.every(w => e.search.includes(w) || e.company.includes(w) || e.code.includes(plain(w) || ' ')) ? 3 : -1
  }
  const found: AccessEntry[][] = [[], [], [], []]
  for (const e of entries) {
    const r = rank(e)
    if (r >= 0) found[r].push(e)
  }
  return found.flat()
}

/** Lo que muestra la tarjeta: los documentos de la persona son los suyos y, donde no tiene, los de la empresa. */
export function toResult({ row, contractor }: AccessEntry, lastAccess: Record<string, LastAccess>): CheckResult {
  const common = {
    exact: true,
    verdict: row.verdict,
    issues: row.issues,
    contractor,
    last_access: lastAccess[idOf(row)] ?? null,
    files: row.files,
    contractor_files: contractor.files as Attachment[],
  }
  if (row.type === 'vehicle') return { ...common, type: 'vehicle', vehicle: row.vehicle }
  const own = new Map(row.person.documents.map(d => [d.key, d]))
  const documents = contractor.documents.flatMap(d => own.get(d.key) ?? (d.has_file ? { ...d, source: 'contractor' as const } : []))
  return { ...common, type: 'person', person: { ...row.person, documents } }
}

/** El día en Argentina, según el reloj del dispositivo. */
const deviceDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date())

/**
 * Nómina del control de acceso en memoria. Se baja entera una vez y después solo viajan los cambios: buscar no usa
 * la red. El veredicto lo calcula el servidor para el día de hoy; si cambia el día se baja de nuevo.
 */
export class AccessRoster {
  private state: AccessRosterState = { entries: [], lastAccess: {}, today: '', ready: false, error: '' }
  private listeners = new Set<() => void>()
  private cursor: string | null = null
  private loadedOn = ''
  private syncing: Promise<void> | null = null
  private api: ReturnType<typeof rosterApi>

  constructor(eventId: string) {
    this.api = rosterApi(eventId)
  }

  getState = () => this.state

  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }

  private set(patch: Partial<AccessRosterState>) {
    this.state = { ...this.state, ...patch }
    this.listeners.forEach(fn => fn())
  }

  /** Trae lo que cambió (o todo, la primera vez o si cambió el día). Si ya hay una en curso, espera esa. */
  sync = (): Promise<void> => {
    // Los veredictos de ayer no sirven, ni siquiera sin conexión.
    if (this.cursor && this.loadedOn !== deviceDay()) {
      this.cursor = null
      this.set({ ready: false, entries: [] })
    }
    this.syncing ??= (this.cursor ? this.loadChanges(this.cursor) : this.loadAll()).finally(() => {
      this.syncing = null
    })
    return this.syncing
  }

  private async loadAll(): Promise<void> {
    const day = deviceDay()
    const contractors = new Map<string, CheckRosterContractor>()
    const entries = new Map<string, AccessEntry>()
    let first: CheckRoster | null = null
    let after: string | null = null
    do {
      const r = await this.api.checkRoster(after ? { after } : {})
      if (!r.ok) return this.set({ error: r.error })
      first ??= r.data
      // Pasó la medianoche entre dos tandas: la próxima vez se empieza de nuevo.
      if (r.data.today !== first.today) return
      add(r.data, contractors, entries)
      after = r.data.next
      const lastAccess = { ...first.last_access }
      // La primera vez ya se puede buscar en lo que va llegando.
      if (!this.state.ready || !after) this.set({ entries: sorted(entries), lastAccess, today: first.today, ready: !after, error: '' })
    } while (after)
    this.loadedOn = day
    this.cursor = first.cursor
  }

  private async loadChanges(since: string): Promise<void> {
    const r = await this.api.checkRoster({ since })
    if (!r.ok) return this.set({ error: r.error })
    const contractors = new Map(this.state.entries.map(e => [e.contractor.id, e.contractor]))
    const entries = new Map(this.state.entries.map(e => [e.id, e]))
    const complete = add(r.data, contractors, entries)
    // Alguien se borró, o cambió el día: se baja todo de nuevo.
    const sum = [...entries.keys()].reduce((n, id) => n + parseInt(id.slice(0, 8), 16), 0)
    if (!complete || r.data.today !== this.state.today || r.data.total !== entries.size || r.data.ids_sum !== sum) return this.loadAll()
    this.cursor = r.data.cursor
    const logged = Object.keys(r.data.last_access).length > 0
    if (!r.data.rows.length && !r.data.contractors.length && !logged && !this.state.error) return
    this.set({
      entries: r.data.rows.length || r.data.contractors.length ? sorted(entries) : this.state.entries,
      lastAccess: logged ? { ...this.state.lastAccess, ...r.data.last_access } : this.state.lastAccess,
      error: '',
    })
  }

  /** Lo que respondió el servidor al registrar un ingreso o un rechazo. */
  logged = (id: string, last: LastAccess) => this.set({ lastAccess: { ...this.state.lastAccess, [id]: last } })
}

/** Suma lo que llegó; false si falta la empresa de alguien. */
function add(data: CheckRoster, contractors: Map<string, CheckRosterContractor>, entries: Map<string, AccessEntry>): boolean {
  for (const c of data.contractors) contractors.set(c.id, c)
  for (const row of data.rows) {
    const c = contractors.get(contractorOf(row))
    if (!c) return false
    entries.set(idOf(row), toEntry(row, c))
  }
  return true
}

const sorted = (entries: Map<string, AccessEntry>) =>
  [...entries.values()].sort((a, b) => collator.compare(a.name, b.name) || collator.compare(a.code, b.code))

/** La última nómina abierta queda en memoria: al volver a la pantalla aparece al instante. */
let current: { key: string; roster: AccessRoster } | null = null

export function accessRosterFor(eventId: string): AccessRoster {
  const key = `${eventId}:${getAuthToken() ?? ''}`
  if (current?.key !== key) current = { key, roster: new AccessRoster(eventId) }
  return current.roster
}
