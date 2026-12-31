import { accreditationPaths, accreditationPublicPaths } from '@/lib/api'
import { authHeadersJson, getAuthToken, type OrganizerStaffTools } from '@/lib/authSession'
import { browserFetch } from '@/lib/browserFetch'

/** Campo del formulario de acreditación (backend: services/accreditation.py). */
export type FieldType = 'text' | 'textarea' | 'number' | 'date' | 'choice' | 'checkbox'

export type FormField = {
  key: string
  type: FieldType
  label: string
  required: boolean
  help?: string
  hidden?: boolean
  /** Columna creada al importar un Excel: se ve en las listas, no se pregunta en el formulario. */
  list_only?: boolean
  /** Campo fijo (nombre, apellido, DNI, organización, email, celular). */
  builtin?: boolean
  /** Solo `choice`. */
  options?: string[]
  /** Solo `choice`: varias opciones (checkboxes) o una (radio). */
  multiple?: boolean
}

/** Nombre y email siempre se piden (ahí llega el mail). El apellido puede ser opcional: a veces es una empresa. */
export const LOCKED_FIELD_KEYS = ['first_name', 'email']

export const SOCIAL_NETWORKS = [
  { key: 'website', label: 'Sitio web', placeholder: 'https://tusitio.com' },
  { key: 'instagram', label: 'Instagram', placeholder: '@usuario' },
  { key: 'x', label: 'X (Twitter)', placeholder: '@usuario' },
  { key: 'facebook', label: 'Facebook', placeholder: 'facebook.com/pagina' },
  { key: 'tiktok', label: 'TikTok', placeholder: '@usuario' },
  { key: 'linkedin', label: 'LinkedIn', placeholder: 'linkedin.com/company/…' },
  { key: 'youtube', label: 'YouTube', placeholder: 'youtube.com/@canal' },
  { key: 'whatsapp', label: 'WhatsApp', placeholder: '+54 9 11 1234 5678' },
] as const

export type SocialKey = (typeof SOCIAL_NETWORKS)[number]['key']
export type Socials = Partial<Record<SocialKey, string>>

export type AccreditationConfig = {
  accepting: boolean
  no_qr: boolean
  fields: FormField[]
  venue: string | null
  address: string | null
  maps_url: string | null
  socials: Socials
  success_message: string | null
  /** Días de cada etapa para el control de acceso (AAAA-MM-DD). */
}

export type AccreditationCounts = { registered: number; checked_in: number }

export type AccreditationEvent = {
  id: string
  name: string
  slug: string
  description: string | null
  cover_image_url: string | null
  starts_at: string | null
  ends_at: string | null
  status: 'draft' | 'active' | 'paused' | 'finished' | 'cancelled'
  is_active: boolean
  accepting: boolean
  /** Sin QR: el mail solo confirma el registro y en la puerta se busca por nombre o DNI en la lista de asistencia. */
  no_qr: boolean
  venue: string | null
  counts: AccreditationCounts
  created_at: string | null
  /** Solo en el detalle. */
  config?: AccreditationConfig
  capacity?: number | null
  whatsapp_enabled?: boolean
  /** Solo en el detalle: quién mira. El staff trae sus permisos (`tools`). */
  membership?: 'owner' | 'staff'
  tools?: OrganizerStaffTools | null
}

export type Attendee = {
  id: string
  order_id: string
  order_number: number | null
  first_name: string
  last_name: string
  organization: string | null
  dni: string | null
  /** Puede faltar en quien se importó de un Excel. */
  email: string | null
  phone: string | null
  answers: Record<string, string | number | boolean | string[]>
  whatsapp: boolean
  checked_in: boolean
  checked_in_at: string | null
  /** Vino con invitados y qué representantes entraron en su lugar (se marcan en la lista de asistencia). */
  with_guests?: boolean
  entered_by?: string[]
  cancelled: boolean
  created_at: string | null
}

export type AttendeesPage = {
  attendees: Attendee[]
  counts: AccreditationCounts
  fields: FormField[]
  /** Campos con algún dato en todo el evento: las columnas vacías no se muestran. */
  filled_fields?: string[]
  pagination: { page: number; page_size: number; total: number; total_pages?: number }
}

export type Result<T> = { ok: true; data: T } | { ok: false; error: string; field?: string; code?: string; status?: number; attendee?: DoorMarkResult }

const CONNECTION_ERROR = 'No se pudo conectar con el servidor. Revisá tu conexión.'

async function request<T>(url: string, init: RequestInit, fallbackError: string): Promise<Result<T>> {
  try {
    const res = await browserFetch(url, init)
    const body = (await res.json().catch(() => ({}))) as {
      error?: string
      field?: string
      code?: string
      attendee?: DoorMarkResult
    } & Record<string, unknown>
    if (!res.ok) return { ok: false, error: body.error ?? fallbackError, field: body.field, code: body.code, attendee: body.attendee }
    return { ok: true, data: body as T }
  } catch {
    return { ok: false, error: CONNECTION_ERROR }
  }
}

export async function fetchAccreditationEvents(): Promise<Result<AccreditationEvent[]>> {
  const r = await request<{ events: AccreditationEvent[] }>(
    `${accreditationPaths.events()}?page_size=100`,
    { headers: authHeadersJson() },
    'No se pudieron cargar tus eventos',
  )
  return r.ok ? { ok: true, data: r.data.events } : r
}

export async function createAccreditationEvent(input: {
  name: string
  starts_at?: string | null
  no_qr?: boolean
}): Promise<Result<AccreditationEvent>> {
  const r = await request<{ event: AccreditationEvent }>(
    accreditationPaths.events(),
    { method: 'POST', headers: authHeadersJson(), body: JSON.stringify(input) },
    'No se pudo crear el evento',
  )
  return r.ok ? { ok: true, data: r.data.event } : r
}

export async function fetchAccreditationEvent(id: string): Promise<Result<AccreditationEvent>> {
  const r = await request<{ event: AccreditationEvent }>(
    accreditationPaths.event(id),
    { headers: authHeadersJson() },
    'No se pudo cargar el evento',
  )
  return r.ok ? { ok: true, data: r.data.event } : r
}

export type AccreditationPatch = Partial<
  Pick<AccreditationEvent, 'name' | 'description' | 'cover_image_url' | 'starts_at' | 'ends_at' | 'status' | 'slug'>
> &
  Partial<Omit<AccreditationConfig, 'fields'>> & { fields?: FormField[]; capacity?: number | null }

export async function patchAccreditationEvent(id: string, patch: AccreditationPatch): Promise<Result<AccreditationEvent>> {
  const r = await request<{ event: AccreditationEvent }>(
    accreditationPaths.event(id),
    { method: 'PATCH', headers: authHeadersJson(), body: JSON.stringify(patch) },
    'No se pudieron guardar los cambios',
  )
  return r.ok ? { ok: true, data: r.data.event } : r
}

export async function deleteAccreditationEvent(id: string): Promise<Result<{ ok: true }>> {
  return request(accreditationPaths.event(id), { method: 'DELETE', headers: authHeadersJson() }, 'No se pudo eliminar el evento')
}

/** Métricas del Resumen. Las fechas y horas vienen en hora de Argentina. */
export type AccreditationSummary = {
  today: string
  counts: { registered: number; checked_in: number; cancelled: number }
  capacity: number | null
  /** Registros (por fecha de registro) e ingresos (por fecha de ingreso) de cada día. */
  by_day: { day: string; registered: number; checked_in: number }[]
  /** Ingresos por hora (0 a 23) de `day`: hoy si hubo, si no el último día con ingresos. */
  hours: { day: string | null; counts: number[] }
  recent: { name: string; organization: string | null; at: string }[]
}

export async function fetchAccreditationSummary(id: string): Promise<Result<AccreditationSummary>> {
  return request(accreditationPaths.summary(id), { headers: authHeadersJson() }, 'No se pudo cargar el resumen')
}

export async function fetchAttendees(id: string, query: URLSearchParams): Promise<Result<AttendeesPage>> {
  return request(accreditationPaths.attendees(id, query.toString()), { headers: authHeadersJson() }, 'No se pudo cargar la lista')
}

/** Agrega una persona a mano. `extra` son datos que el evento no tenía. `code: 'same_name'` pide repetir con `confirm`. */
export async function createAttendee(
  id: string,
  body: { answers: Record<string, AnswerValue>; extra: { label: string; value: string }[]; send_email: boolean; confirm: boolean },
): Promise<Result<Attendee>> {
  const r = await request<{ attendee: Attendee }>(
    accreditationPaths.attendees(id),
    { method: 'POST', headers: authHeadersJson(), body: JSON.stringify(body) },
    'No se pudo agregar a la persona',
  )
  return r.ok ? { ok: true, data: r.data.attendee } : r
}

export async function resendAttendeeQr(id: string, registrationId: string): Promise<Result<{ ok: true }>> {
  return request(accreditationPaths.resend(id, registrationId), { method: 'POST', headers: authHeadersJson() }, 'No se pudo reenviar el email')
}

export async function deleteAttendee(id: string, registrationId: string): Promise<Result<{ ok: true }>> {
  return request(accreditationPaths.attendee(id, registrationId), { method: 'DELETE', headers: authHeadersJson() }, 'No se pudo dar de baja')
}

/** Descarga el CSV con los filtros actuales. */
export function downloadAttendeesCsv(id: string, query: URLSearchParams, filename: string): Promise<Result<true>> {
  return downloadFile(accreditationPaths.attendeesExport(id, query.toString()), filename, 'No se pudo exportar la lista')
}

/** Modelo de Excel para importar, con las columnas del formulario del evento. */
export function downloadImportTemplate(id: string, filename: string): Promise<Result<true>> {
  return downloadFile(accreditationPaths.importTemplate(id), filename, 'No se pudo descargar el modelo')
}

export type ImportResult = {
  imported: number
  totals: { rows: number; new: number; duplicates: number; errors: number; warnings: number }
  /** `errors` y `duplicates` no se importan; `warnings` se importan sin el dato que falla. */
  issues: { level: 'errors' | 'duplicates' | 'warnings'; row: number; name: string; message: string }[]
  /** Columnas que no existían: se crean y se ven en la lista de asistencia. */
  new_columns: string[]
  ignored_columns: string[]
}

/** Sube la lista de asistentes. Con `dryRun` no guarda nada: devuelve qué pasaría. */
export async function importAttendees(id: string, file: File, dryRun: boolean): Promise<Result<ImportResult>> {
  const fd = new FormData()
  fd.append('file', file)
  if (dryRun) fd.append('dry_run', '1')
  return request(
    accreditationPaths.importAttendees(id),
    { method: 'POST', headers: { Authorization: `Bearer ${getAuthToken() ?? ''}` }, body: fd },
    'No se pudo importar la lista',
  )
}

/** Persona en la lista de asistencia de la puerta, con todos los datos que cargó. */
export type DoorAttendee = {
  id: string
  first_name: string
  last_name: string
  dni: string | null
  organization: string | null
  email: string | null
  phone: string | null
  answers: Attendee['answers']
  checked_in: boolean
  checked_in_at: string | null
  /** Solo informativo: no cuenta en el cupo ni en el porcentaje. */
  with_guests: boolean
  /** Representantes que entraron en su lugar. Solo informativo. */
  entered_by: string[]
}

export type DoorRosterPage = {
  attendees: DoorAttendee[]
  fields: FormField[]
  /** Se manda en `since` para pedir solo lo que cambió. */
  cursor: string
  /** Se manda en `after` para la tanda siguiente; null si no hay más. */
  next: string | null
  /** Solo con `since`: cuántas personas hay en total. */
  total?: number
}

/** La lista de asistencia entera (por tandas) o, con `since`, solo lo que cambió. */
export async function fetchDoorRoster(id: string, query: { after?: string; since?: string }): Promise<Result<DoorRosterPage>> {
  return request(
    accreditationPaths.doorRoster(id, new URLSearchParams(query).toString()),
    { headers: authHeadersJson(), signal: timeoutSignal(30_000) },
    'No se pudo cargar la lista',
  )
}

/** Corta un pedido colgado (con mala señal puede no responder nunca). */
function timeoutSignal(ms: number): AbortSignal | undefined {
  return typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(ms) : undefined
}

/** Lo que puede cambiar en la puerta; es todo lo que responde el servidor al marcar. */
export type DoorMarkResult = Pick<DoorAttendee, 'id' | 'checked_in' | 'checked_in_at' | 'with_guests' | 'entered_by'>

/** Registra el ingreso o lo deshace (`entered`), si viene con invitados o qué representantes
 * entraron en su lugar (los dos, solo informativos). `code: 'already'` si el
 * ingreso ya estaba así (`attendee` trae cómo quedó). Con `keepalive` se termina de guardar aunque se cierre la pestaña. */
export async function saveDoorMark(
  id: string,
  registrationId: string,
  mark: { entered: boolean } | { with_guests: boolean } | { entered_by: string[] },
): Promise<Result<{ attendee: DoorMarkResult }>> {
  return request(
    accreditationPaths.doorMarks(id),
    {
      method: 'POST',
      headers: authHeadersJson(),
      body: JSON.stringify({ id: registrationId, ...mark }),
      keepalive: true,
      priority: 'high',
      signal: timeoutSignal(15_000),
    },
    'No se pudo guardar',
  )
}

/** El endpoint pide el token, por eso no es un link directo. */
async function downloadFile(href: string, filename: string, fallbackError: string): Promise<Result<true>> {
  try {
    const res = await browserFetch(href, { headers: { Authorization: `Bearer ${getAuthToken() ?? ''}` } })
    if (!res.ok) return { ok: false, error: fallbackError }
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
    return { ok: true, data: true }
  } catch {
    return { ok: false, error: CONNECTION_ERROR }
  }
}

// ── Público ────────────────────────────────────────────────────────────────────

export type PublicAccreditation = {
  event: {
    name: string
    slug: string
    description: string | null
    cover_image_url: string | null
    starts_at: string | null
    ends_at: string | null
    status: string
    venue: string | null
    address: string | null
    maps_url: string | null
    socials: Socials
    success_message: string | null
  }
  fields: FormField[]
  /** Sin QR: al registrarse solo se confirma; en la entrada se busca por nombre o DNI. */
  no_qr?: boolean
  accepting: boolean
  full: boolean
  whatsapp_available: boolean
}

export type RegistrationResult = {
  ok: true
  registration: { id: string; /** null en eventos sin QR. */ order_id: string | null; first_name: string; email: string; whatsapp: boolean } | null
}

export type AnswerValue = string | boolean | string[]

export async function submitAccreditation(
  slug: string,
  body: { answers: Record<string, AnswerValue>; whatsapp_opt_in: boolean; website: string },
): Promise<Result<RegistrationResult>> {
  return request(
    accreditationPublicPaths.register(slug),
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
    'No se pudo completar el registro',
  )
}

/** Imagen del QR (mismo servicio que el mail): contiene solo el id del pedido, que es lo que lee el escáner. */
export function qrImageUrl(orderId: string, size = 240): string {
  return `https://api.qrserver.com/v1/create-qr-code/?data=${encodeURIComponent(orderId)}&size=${size}x${size}&margin=4&color=111111&bgcolor=ffffff`
}

/** Link de una red: acepta `@usuario`, una URL o un dominio sin protocolo. */
export function socialHref(key: SocialKey, raw: string): string {
  const v = raw.trim()
  if (/^https?:\/\//i.test(v)) return v
  const handle = v.replace(/^@/, '')
  switch (key) {
    case 'instagram':
      return v.includes('.') && v.includes('/') ? `https://${v}` : `https://instagram.com/${handle}`
    case 'x':
      return v.includes('/') ? `https://${v}` : `https://x.com/${handle}`
    case 'tiktok':
      return v.includes('/') ? `https://${v}` : `https://tiktok.com/@${handle}`
    case 'whatsapp':
      return `https://wa.me/${v.replace(/\D/g, '')}`
    default:
      return `https://${v.replace(/^\/+/, '')}`
  }
}

/** `30123456` → `30.123.456`; un pasaporte queda como está. */
export function formatDocument(dni: string | null): string {
  if (!dni) return ''
  return /^\d{7,8}$/.test(dni) ? dni.replace(/\B(?=(\d{3})+$)/g, '.') : dni
}

/** Respuesta de un campo como texto; `—` si no tiene. Las fechas van como `18/12/2026`. */
export function answerText(field: FormField, value: unknown): string {
  if (value === undefined || value === null || value === '') return '—'
  if (field.type === 'checkbox') return value ? 'Sí' : 'No'
  if (Array.isArray(value)) return value.length ? value.join(', ') : '—'
  const text = String(value)
  const date = (field.type === 'date' || field.list_only) && /^(\d{4})-(\d{2})-(\d{2})$/.exec(text)
  return date ? `${date[3]}/${date[2]}/${date[1]}` : text
}

export function fullName(a: { first_name: string; last_name: string }): string {
  return `${a.first_name} ${a.last_name}`.trim()
}

/** PDF A6 con el QR de una acreditación (mismo diseño que las cortesías), descargado en el navegador. */
export async function downloadAccreditationPdf(data: {
  orderId: string
  eventName: string
  personName: string
  organization?: string | null
  startsAt?: string | null
  venue?: string | null
}): Promise<void> {
  const { courtesyPdf, downloadBlob, safeFileName } = await import('@/lib/courtesyQrPdf')
  let when = ''
  if (data.startsAt) {
    const d = new Date(data.startsAt)
    if (!isNaN(d.getTime())) {
      const midnight = d.getHours() === 0 && d.getMinutes() === 0
      when = new Intl.DateTimeFormat('es-AR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        ...(midnight ? {} : { hour: '2-digit', minute: '2-digit' }),
      }).format(d)
    }
  }
  const pdf = await courtesyPdf([{
    qr: data.orderId,
    kicker: 'ACREDITACIÓN',
    eventName: data.eventName,
    item: data.personName,
    label: data.organization || null,
    dateLine: [when, data.venue].filter(Boolean).join(' · ') || null,
    note: 'Presentá este QR en la entrada. Es personal.',
    footer: `#${data.orderId.slice(0, 8).toUpperCase()}`,
  }])
  downloadBlob(
    new Blob([pdf], { type: 'application/pdf' }),
    `${safeFileName(`acreditacion ${data.personName}`)}.pdf`,
  )
}

// ------------------------------------------------------------------------------------------ avisos por SMS

export type SmsReport = {
  enabled: boolean
  interval_minutes: number
  phones: string[]
  /** Días ("AAAA-MM-DD") y horario ("HH:mm") en hora de Argentina. Si `hour_to` es menor, termina al día siguiente. */
  date_from: string | null
  date_to: string | null
  hour_from: string | null
  hour_to: string | null
  next_run_at: string | null
  last_run_at: string | null
  last_text: string | null
  last_results: { phone: string; status: 'sent' | 'failed' | 'mock'; error: string | null }[]
  sent_count: number
  /** false: el backend no tiene proveedor de SMS configurado y no manda nada. */
  live: boolean
  limits: { min_interval: number; max_phones: number; max_days: number }
}

export type SmsReportInput =
  | { enabled: false }
  | { enabled: true; phones: string[]; interval_minutes: number; date_from: string; date_to: string; hour_from: string; hour_to: string }

export async function fetchSmsReport(eventId: string): Promise<Result<SmsReport>> {
  const r = await request<{ report: SmsReport }>(
    accreditationPaths.smsReport(eventId),
    { headers: authHeadersJson() },
    'No se pudieron cargar los avisos por SMS',
  )
  return r.ok ? { ok: true, data: r.data.report } : r
}

export async function saveSmsReport(eventId: string, input: SmsReportInput): Promise<Result<SmsReport>> {
  const r = await request<{ report: SmsReport }>(
    accreditationPaths.smsReport(eventId),
    { method: 'PUT', headers: authHeadersJson(), body: JSON.stringify(input) },
    'No se pudieron guardar los avisos por SMS',
  )
  return r.ok ? { ok: true, data: r.data.report } : r
}
