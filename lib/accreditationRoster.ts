import { accreditationRosterPaths } from '@/lib/api'
import { authHeadersJson, getAuthToken } from '@/lib/authSession'
import { browserFetch } from '@/lib/browserFetch'
import type { Result } from '@/lib/accreditation'
import type { AttendanceRow } from '@/lib/accreditationAttendance'

/**
 * Nómina de acreditación (backend: routes/accreditation_roster.py): empresas con su documentación,
 * su personal y sus vehículos, y el control de acceso por DNI o patente.
 */

/** `2026-12-15` → `lun 15 dic`. */
export function formatDay(iso: string): string {
  return new Intl.DateTimeFormat('es-AR', { weekday: 'short', day: 'numeric', month: 'short' })
    .format(new Date(`${iso}T12:00:00`))
    .replace(/\./g, '')
    .replace(',', '')
}

export type Phase = 'setup' | 'event' | 'teardown'
export const PHASES: Phase[] = ['setup', 'event', 'teardown']
export const PHASE_LABEL: Record<Phase, string> = { setup: 'Armado', event: 'Evento', teardown: 'Desarme' }
/** Fechas (AAAA-MM-DD) en que vale la entrada, con sus etapas. Vacío = todos los días. */
export type DayPhases = Record<string, Phase[]>

export type ContractorKind = 'employee' | 'autonomous'
export const KIND_LABEL: Record<ContractorKind, string> = {
  employee: 'Relación de dependencia',
  autonomous: 'Autónomo / monotributista',
}

/** Subido o vencido. `missing` (sin archivo) no se muestra: puede estar como global o como individual. */
export type DocState = 'missing' | 'loaded' | 'expired'
export const DOC_STATE_LABEL: Record<Exclude<DocState, 'missing'>, string> = {
  loaded: 'Subido',
  expired: 'Vencido',
}
export const DOC_GROUP_LABEL: Record<string, string> = {
  employee: 'Personal en relación de dependencia',
  autonomous: 'Autónomos, monotributistas o directores',
  risk: 'Trabajos de riesgo',
  gastronomic: 'Gastronomía',
}

export type DocInfo = {
  state: DocState
  file_name: string | null
  has_file: boolean
  note: string | null
  expires_on: string | null
}

export type ContractorDoc = DocInfo & { key: string; label: string; group: string }
/** `source`: si vale el archivo individual (`person`) o el global de la empresa (null si falta). */
export type PersonDoc = ContractorDoc & { source: 'person' | 'contractor' | null }

/** Archivo adjunto opcional (para revisar; no cambia si está habilitado). */
export type Attachment = {
  id: string
  subject_type: 'contractor' | 'person' | 'vehicle'
  subject_id: string
  label: string | null
  file_name: string | null
  content_type: string | null
  size_bytes: number | null
  created_at: string | null
}

/** Formatos que acepta un adjunto. */
export const ATTACHMENT_ACCEPT =
  'application/pdf,image/jpeg,image/png,image/webp,image/heic,.xlsx,.xls,.csv,.doc,.docx'

/** Cuántos archivos se subieron: de la empresa y de cada persona. */
export type DocsSummary = { global: number; individual: number }

export type Expiration = { name: string; expires_on: string; expired: boolean }
/** Se registran solo si hay datos (los trae el documento o se cargan en la ficha). */
export type PersonData = {
  birth_date: string | null
  /** La que tiene el primer día de trabajo, o la que dice el documento. */
  age: number | null
  minor: boolean
  /** De su DNI, carnet, libreta sanitaria, etc. */
  expirations: Expiration[]
}

export type Person = Partial<PersonData> & {
  id: string
  contractor_id: string
  full_name: string
  dni: string
  role: string | null
  insurance_type: 'ART' | 'AP' | null
  insurer: string | null
  day_phases: DayPhases
  documents: PersonDoc[]
  blocked: boolean
  notes: string | null
  approval: Approval
  /** Solo en el detalle de la empresa y en el control. */
  files?: Attachment[]
}

export type Vehicle = {
  id: string
  contractor_id: string
  brand_model: string | null
  plate: string
  color: string | null
  insurer: string | null
  insurance_doc: DocInfo
  day_phases: DayPhases
  blocked: boolean
  notes: string | null
  approval: Approval
  files?: Attachment[]
}

export type Contractor = {
  id: string
  business_name: string
  cuit: string | null
  task: string | null
  kind: ContractorKind
  risk_work: boolean
  gastronomic: boolean
  manager_name: string | null
  manager_phone: string | null
  manager_email: string | null
  notes: string | null
  /** Se copian a cada persona/vehículo nuevo. */
  day_phases: DayPhases
  /** Archivos globales: valen para todo el personal. */
  documents: ContractorDoc[]
  docs_summary: DocsSummary
  counts: { people: number; vehicles: number }
  created_at: string | null
  /** Solo en el detalle. */
  people?: Person[]
  vehicles?: Vehicle[]
  files?: Attachment[]
  ai_loads?: AiLoad[]
}

export type ContractorInput = Partial<
  Pick<
    Contractor,
    | 'business_name'
    | 'cuit'
    | 'task'
    | 'kind'
    | 'risk_work'
    | 'gastronomic'
    | 'manager_name'
    | 'manager_phone'
    | 'manager_email'
    | 'notes'
    | 'day_phases'
  >
>
export type PersonInput = Partial<Omit<Person, 'id' | 'contractor_id' | 'files' | 'documents' | 'approval' | 'minor' | 'expirations'>> & {
  expirations?: Pick<Expiration, 'name' | 'expires_on'>[]
}
export type VehicleInput = Partial<Omit<Vehicle, 'id' | 'contractor_id' | 'insurance_doc' | 'files' | 'approval'>> & {
  insurance_doc?: DocPatch
}
export type DocPatch = { note?: string | null; expires_on?: string | null; remove_file?: boolean }

export type RosterTotals = { contractors: number; people: number; vehicles: number }

export type BulkResult = { added: { people: number; vehicles: number }; skipped: string[] }

/** Lo cargado con AI lo aprueba Nubapay; null = cargado a mano, no lo necesita. */
export type Approval = 'pending' | 'approved' | 'rejected' | null
export type AiLoad = {
  id: string
  status: 'pending' | 'approved' | 'rejected'
  file_name: string | null
  review_note: string | null
  pending_people: number
  rejected_people: number
  pending_vehicles: number
  rejected_vehicles: number
}

/** Lo que la AI leyó de un documento o planilla, para revisar antes de agregar nada. */
/** Lo que se le completó a una persona con un archivo de su ficha. `match: false`: el archivo es de otra. */
export type PersonFilled = {
  match: boolean
  birth_date?: string
  age?: number
  expirations?: Pick<Expiration, 'name' | 'expires_on'>[]
  /** Vencimiento del documento que se subió. */
  doc_expires_on?: string
}

export type DocumentReading = {
  filled?: PersonFilled | null
  /** Borrador en el servidor: se confirma con `confirmLoad`. */
  load_id: string
  document_type: 'art' | 'ap' | 'life_insurance' | 'vehicle_insurance' | 'other'
  insurer: string | null
  policy_number: string | null
  holder: string | null
  valid_from: string | null
  valid_to: string | null
  /** Cuántas personas dice cubrir el documento, si lo informa. */
  declared_count: number | null
  /** `existing_in`: empresa del evento donde ya está cargado ese DNI o patente. */
  people: (Partial<PersonData> & {
    full_name: string
    dni: string
    role: string | null
    insurance_type: 'ART' | 'AP' | null
    insurer: string | null
    existing_in: string | null
  })[]
  vehicles: { plate: string; brand_model: string | null; color: string | null; insurer: string | null; existing_in: string | null }[]
}

/** Un archivo que ya se subió como documento de la empresa o como adjunto. */
export type UploadedAs = { docKey: string } | { attachmentId: string }

export type Verdict = 'allowed' | 'warning' | 'denied'
export type Issue = { level: 'block' | 'warning'; text: string }
export type LastAccess = { decision: 'allowed' | 'denied'; at: string | null; entries: number } | null

type ContractorBrief = Pick<
  Contractor,
  'id' | 'business_name' | 'cuit' | 'task' | 'kind' | 'risk_work' | 'gastronomic' | 'manager_name' | 'manager_phone'
>

export type CheckResult = {
  exact: boolean
  verdict: Verdict
  issues: Issue[]
  contractor: ContractorBrief
  last_access: LastAccess
  files: Attachment[]
  contractor_files: Attachment[]
} & ({ type: 'person'; person: Person } | { type: 'vehicle'; vehicle: Vehicle })

/** `documents`: los archivos de la empresa, que valen para todo su personal. */
export type CheckRosterContractor = ContractorBrief & { documents: Omit<PersonDoc, 'source'>[]; files: Attachment[] }
/** Alguien de la nómina con su veredicto de hoy. En `person.documents` van solo los archivos propios. */
export type CheckRosterRow = { verdict: Verdict; issues: Issue[]; files: Attachment[] } & (
  | { type: 'person'; person: Person }
  | { type: 'vehicle'; vehicle: Vehicle }
)
export type CheckRoster = {
  today: string
  event_name: string
  cursor: string
  next: string | null
  contractors: CheckRosterContractor[]
  rows: CheckRosterRow[]
  last_access: Record<string, LastAccess>
  /** Solo al pedir los cambios: para darse cuenta de que alguien se borró. */
  total?: number
  ids_sum?: number
}

export type AccessLogRow = {
  id: string
  subject_type: 'person' | 'vehicle'
  subject_id: string
  label: string
  detail: string
  contractor: string | null
  decision: 'allowed' | 'denied'
  note: string | null
  by: string | null
  at: string | null
}

const CONNECTION_ERROR = 'No se pudo conectar con el servidor. Revisá tu conexión.'

async function request<T>(url: string, init: RequestInit, fallbackError: string): Promise<Result<T>> {
  try {
    const res = await browserFetch(url, init)
    const body = (await res.json().catch(() => ({}))) as { error?: string; field?: string; code?: string } & Record<string, unknown>
    if (!res.ok) return { ok: false, error: body.error ?? fallbackError, field: body.field, code: body.code, status: res.status }
    return { ok: true, data: body as T }
  } catch {
    return { ok: false, error: CONNECTION_ERROR }
  }
}

const json = (method: string, body?: unknown): RequestInit => ({
  method,
  headers: authHeadersJson(),
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
})

function upload(file: File, extra?: Record<string, string>): RequestInit {
  const fd = new FormData()
  fd.append('file', file)
  for (const [k, v] of Object.entries(extra ?? {})) fd.append(k, v)
  return { method: 'POST', headers: { Authorization: `Bearer ${getAuthToken() ?? ''}` }, body: fd }
}

const READ_ERROR = 'No se pudo leer el documento. Probá de nuevo'
const POLL_MS = 2000
/** Un poco más de lo que el servidor tarda en dar por perdida una lectura. */
const READ_LIMIT_MS = 9 * 60_000

type ReadingState = { state: 'reading' } | { state: 'error'; error: string } | ({ state: 'ready' } & DocumentReading)

/** El servidor lee en segundo plano: se consulta hasta que termina. Un corte de red corto no la interrumpe. */
async function waitForReading(url: string): Promise<Result<DocumentReading>> {
  const limit = Date.now() + READ_LIMIT_MS
  let failures = 0
  while (Date.now() < limit) {
    await new Promise(resolve => setTimeout(resolve, POLL_MS))
    const r = await request<ReadingState>(url, json('GET'), READ_ERROR)
    if (!r.ok) {
      if (++failures >= 5) return r
      continue
    }
    failures = 0
    if (r.data.state === 'error') return { ok: false, error: r.data.error }
    if (r.data.state === 'ready') return { ok: true, data: r.data }
  }
  return { ok: false, error: READ_ERROR }
}

export function rosterApi(eventId: string) {
  const p = accreditationRosterPaths(eventId)
  const pickContractor = (r: Result<{ contractor: Contractor }>): Result<Contractor> =>
    r.ok ? { ok: true, data: r.data.contractor } : r
  return {
    list: (q?: string) =>
      request<{ contractors: Contractor[]; totals: RosterTotals }>(p.contractors(q), json('GET'), 'No se pudo cargar la nómina'),
    get: async (cid: string) => pickContractor(await request(p.contractor(cid), json('GET'), 'No se pudo cargar la empresa')),
    create: (input: ContractorInput & { people?: PersonInput[]; vehicles?: VehicleInput[] }) =>
      request<{ contractor: Contractor } & BulkResult>(p.contractors(), json('POST', input), 'No se pudo crear la empresa'),
    update: async (cid: string, input: ContractorInput) =>
      pickContractor(await request(p.contractor(cid), json('PATCH', input), 'No se pudieron guardar los cambios')),
    remove: (cid: string) => request<{ ok: true }>(p.contractor(cid), json('DELETE'), 'No se pudo eliminar la empresa'),
    bulk: (cid: string, input: { people?: PersonInput[]; vehicles?: VehicleInput[] }) =>
      request<{ contractor: Contractor } & BulkResult>(p.bulk(cid), json('POST', input), 'No se pudo importar'),
    patchDoc: async (cid: string, key: string, patch: DocPatch) =>
      pickContractor(await request(p.document(cid, key), json('PATCH', patch), 'No se pudo actualizar el documento')),
    uploadDoc: async (cid: string, key: string, file: File) =>
      pickContractor(await request(p.documentFile(cid, key), upload(file), 'No se pudo subir el archivo')),
    docUrl: (cid: string, key: string) =>
      request<{ url: string; file_name: string | null }>(p.documentFile(cid, key), json('GET'), 'No se pudo abrir el archivo'),
    /** Lee con AI el personal y los vehículos de un archivo; no agrega nada. `stored`: ya se subió ahí. `personId`: en la
     * ficha de esa persona, que se completa con lo que se lea (`filled`). */
    readPeople: async (cid: string, file: File, stored: UploadedAs | null, personId?: string): Promise<Result<DocumentReading>> => {
      const started = await request<{ load_id: string }>(
        p.readPeople(cid),
        upload(file, {
          ...(stored && ('docKey' in stored ? { doc_key: stored.docKey } : { attachment_id: stored.attachmentId })),
          ...(personId && { person_id: personId }),
        }),
        READ_ERROR,
      )
      if (!started.ok) return started
      return waitForReading(p.aiReading(started.data.load_id))
    },
    /** Agrega lo leído, pendiente de aprobación. Vacío: solo manda a aprobar el vencimiento. */
    confirmLoad: (lid: string, input: { people: PersonInput[]; vehicles: VehicleInput[] }) =>
      request<{ contractor: Contractor } & BulkResult>(p.confirmLoad(lid), json('POST', input), 'No se pudieron agregar los datos'),
    addPerson: (cid: string, input: PersonInput) =>
      request<{ person: Person }>(p.people(cid), json('POST', input), 'No se pudo agregar la persona'),
    updatePerson: (pid: string, input: PersonInput) =>
      request<{ person: Person }>(p.person(pid), json('PATCH', input), 'No se pudieron guardar los cambios'),
    removePerson: (pid: string) => request<{ ok: true }>(p.person(pid), json('DELETE'), 'No se pudo eliminar'),
    patchPersonDoc: (pid: string, key: string, patch: DocPatch) =>
      request<{ person: Person }>(p.personDocument(pid, key), json('PATCH', patch), 'No se pudo actualizar el documento'),
    uploadPersonDoc: (pid: string, key: string, file: File) =>
      request<{ person: Person }>(p.personDocumentFile(pid, key), upload(file), 'No se pudo subir el archivo'),
    personDocUrl: (pid: string, key: string) =>
      request<{ url: string; file_name: string | null }>(p.personDocumentFile(pid, key), json('GET'), 'No se pudo abrir el archivo'),
    addVehicle: (cid: string, input: VehicleInput) =>
      request<{ vehicle: Vehicle }>(p.vehicles(cid), json('POST', input), 'No se pudo agregar el vehículo'),
    updateVehicle: (vid: string, input: VehicleInput) =>
      request<{ vehicle: Vehicle }>(p.vehicle(vid), json('PATCH', input), 'No se pudieron guardar los cambios'),
    removeVehicle: (vid: string) => request<{ ok: true }>(p.vehicle(vid), json('DELETE'), 'No se pudo eliminar'),
    uploadVehicleInsurance: (vid: string, file: File) =>
      request<{ vehicle: Vehicle }>(p.vehicleInsuranceFile(vid), upload(file), 'No se pudo subir el archivo'),
    vehicleInsuranceUrl: (vid: string) =>
      request<{ url: string; file_name: string | null }>(p.vehicleInsuranceFile(vid), json('GET'), 'No se pudo abrir el archivo'),
    uploadFile: (subjectType: Attachment['subject_type'], subjectId: string, file: File, label?: string) =>
      request<{ file: Attachment }>(
        p.files(),
        upload(file, { subject_type: subjectType, subject_id: subjectId, label: label ?? '' }),
        'No se pudo subir el archivo',
      ),
    removeFile: (fid: string) => request<{ ok: true }>(p.file(fid), json('DELETE'), 'No se pudo quitar el archivo'),
    fileUrl: (fid: string) =>
      request<{ url: string; file_name: string | null }>(p.file(fid), json('GET'), 'No se pudo abrir el archivo'),
    attendance: () =>
      request<{ rows: AttendanceRow[]; today: string }>(p.attendance(), json('GET'), 'No se pudo cargar la asistencia'),
    /** La nómina para buscar en el dispositivo: por tandas (`after`) o solo lo que cambió (`since`). */
    checkRoster: (q: { since?: string; after?: string }) => request<CheckRoster>(p.checkRoster(q), json('GET'), 'No se pudo cargar la nómina'),
    /** `id` lo elige el dispositivo (mandarlo dos veces no duplica) y `ago_ms` es hace cuánto pasó. Ver `lib/accessQueue`. */
    log: async (
      input: { id: string; subject_type: 'person' | 'vehicle'; subject_id: string; decision: 'allowed' | 'denied'; ago_ms: number },
      timeoutMs: number,
    ) => {
      const abort = new AbortController()
      const timer = setTimeout(() => abort.abort(), timeoutMs)
      const r = await request<{ ok: true; last_access: LastAccess }>(p.checkLog(), { ...json('POST', input), signal: abort.signal }, 'No se pudo registrar')
      clearTimeout(timer)
      return r
    },
    recent: () => request<{ logs: AccessLogRow[] }>(p.checkRecent(), json('GET'), 'No se pudo cargar el registro'),
  }
}

export type RosterApi = ReturnType<typeof rosterApi>

/** `30123456` → `30.123.456`. */
export function formatDni(dni: string): string {
  return dni.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

/** Abre un archivo privado (URL firmada de 5 minutos) en otra pestaña. */
export async function openSignedFile(get: () => Promise<Result<{ url: string }>>): Promise<string | null> {
  // Se abre la pestaña antes del await para que el navegador no la bloquee como popup.
  const win = typeof window !== 'undefined' ? window.open('', '_blank') : null
  const r = await get()
  if (!r.ok) {
    win?.close()
    return r.error
  }
  if (win) win.location.href = r.data.url
  else window.location.href = r.data.url
  return null
}
