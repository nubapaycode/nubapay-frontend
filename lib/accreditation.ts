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
  /** Campo fijo (nombre, apellido, organización, email, celular). */
  builtin?: boolean
  /** Solo `choice`. */
  options?: string[]
  /** Solo `choice`: varias opciones (checkboxes) o una (radio). */
  multiple?: boolean
}

/** Nombre, apellido y email siempre se piden: el QR llega al email. */
export const LOCKED_FIELD_KEYS = ['first_name', 'last_name', 'email'] as const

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
  email: string
  phone: string | null
  answers: Record<string, string | number | boolean | string[]>
  whatsapp: boolean
  checked_in: boolean
  checked_in_at: string | null
  cancelled: boolean
  created_at: string | null
}

export type AttendeesPage = {
  attendees: Attendee[]
  counts: AccreditationCounts
  fields: FormField[]
  pagination: { page: number; page_size: number; total: number; total_pages?: number }
}

export type Result<T> = { ok: true; data: T } | { ok: false; error: string; field?: string; code?: string }

const CONNECTION_ERROR = 'No se pudo conectar con el servidor. Revisá tu conexión.'

async function request<T>(url: string, init: RequestInit, fallbackError: string): Promise<Result<T>> {
  try {
    const res = await browserFetch(url, init)
    const body = (await res.json().catch(() => ({}))) as {
      error?: string
      field?: string
      code?: string
    } & Record<string, unknown>
    if (!res.ok) return { ok: false, error: body.error ?? fallbackError, field: body.field, code: body.code }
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
  counts: { registered: number; checked_in: number; cancelled: number; whatsapp: number }
  capacity: number | null
  /** Registros (por fecha de registro) e ingresos (por fecha de ingreso) de cada día. */
  by_day: { day: string; registered: number; checked_in: number }[]
  /** Ingresos por hora (0 a 23) de `day`: hoy si hubo, si no el último día con ingresos. */
  hours: { day: string | null; counts: number[] }
  organizations: { name: string; registered: number; checked_in: number }[]
  organizations_total: number
  recent: { name: string; organization: string | null; at: string }[]
}

export async function fetchAccreditationSummary(id: string): Promise<Result<AccreditationSummary>> {
  return request(accreditationPaths.summary(id), { headers: authHeadersJson() }, 'No se pudo cargar el resumen')
}

export async function fetchAttendees(id: string, query: URLSearchParams): Promise<Result<AttendeesPage>> {
  return request(accreditationPaths.attendees(id, query.toString()), { headers: authHeadersJson() }, 'No se pudo cargar la lista')
}

export async function resendAttendeeQr(id: string, registrationId: string): Promise<Result<{ ok: true }>> {
  return request(accreditationPaths.resend(id, registrationId), { method: 'POST', headers: authHeadersJson() }, 'No se pudo reenviar el QR')
}

export async function deleteAttendee(id: string, registrationId: string): Promise<Result<{ ok: true }>> {
  return request(accreditationPaths.attendee(id, registrationId), { method: 'DELETE', headers: authHeadersJson() }, 'No se pudo dar de baja')
}

/** Descarga el CSV con los filtros actuales (el endpoint pide el token, por eso no es un link directo). */
export async function downloadAttendeesCsv(id: string, query: URLSearchParams, filename: string): Promise<Result<true>> {
  try {
    const res = await browserFetch(accreditationPaths.attendeesExport(id, query.toString()), {
      headers: { Authorization: `Bearer ${getAuthToken() ?? ''}` },
    })
    if (!res.ok) return { ok: false, error: 'No se pudo exportar la lista' }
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
  accepting: boolean
  full: boolean
  whatsapp_available: boolean
}

export type RegistrationResult = {
  ok: true
  registration: { id: string; order_id: string; first_name: string; email: string; whatsapp: boolean } | null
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
  const pdf = await courtesyPdf({
    qr: data.orderId,
    kicker: 'ACREDITACIÓN',
    eventName: data.eventName,
    item: data.personName,
    label: data.organization || null,
    dateLine: [when, data.venue].filter(Boolean).join(' · ') || null,
    note: 'Presentá este QR en la entrada. Es personal.',
    footer: `#${data.orderId.slice(0, 8).toUpperCase()}`,
  })
  downloadBlob(
    new Blob([pdf], { type: 'application/pdf' }),
    `${safeFileName(`acreditacion ${data.personName}`)}.pdf`,
  )
}
