import type { Approval, Contractor, DocumentReading, PersonData } from '@/lib/accreditationRoster'
import { getJson, sendJson } from '@/lib/platformAdmin'

/**
 * Admin de acreditaciones (backend: routes/platform_admin_accreditation.py): los eventos de todas las cuentas y
 * la aprobación de lo que se cargó leyendo un documento con AI.
 */

export type LoadStatus = 'pending' | 'approved' | 'rejected'

export type AdminLoad = {
  id: string
  status: LoadStatus
  event_id: string
  event_name: string
  contractor_id: string
  contractor: string
  file_name: string | null
  document_type: DocumentReading['document_type']
  insurer: string | null
  people: number
  vehicles: number
  created_by: string | null
  created_at: string | null
  reviewed_by: string | null
  reviewed_at: string | null
  review_note: string | null
}

export type AdminLoadRow = Partial<PersonData> & {
  id: string
  full_name: string
  dni: string
  role: string | null
  approval: Approval
  /** Nombre que leyó la AI para ese DNI. */
  read_name: string | null
  /** false: ese DNI no es ninguno de los que leyó la AI (lo escribió quien cargó). */
  read: boolean
}

export type AdminLoadVehicle = {
  id: string
  plate: string
  brand_model: string | null
  color: string | null
  approval: Approval
  /** false: esa patente no es ninguna de las que leyó la AI. */
  read: boolean
}

export type AdminLoadDetail = AdminLoad & {
  content_type: string | null
  doc_key: string | null
  reading: Omit<DocumentReading, 'people' | 'vehicles' | 'load_id'>
  read_count: number
  rows: AdminLoadRow[]
  vehicle_rows: AdminLoadVehicle[]
}

export type AdminAccreditationEvent = {
  id: string
  name: string
  status: string
  starts_at: string | null
  owner: { name: string; email: string } | null
  counts: { contractors: number; people: number; vehicles: number; attendees: number; pending_loads: number }
}

export type AdminContractor = Contractor & { pending_approvals: number }

export type ReviewInput = {
  decision: 'approve' | 'reject'
  approve: { id: string; full_name: string; dni: string }[]
  approve_vehicles: { id: string; plate: string; brand_model: string }[]
  valid_to: string | null
  note: string
}

const enc = encodeURIComponent
type SignedFile = { url: string; file_name: string | null }

export const platformAccreditation = {
  loads: (status: 'pending' | 'reviewed') => getJson<{ loads: AdminLoad[]; pending: number }>('/accreditation/loads', { status }),
  load: (id: string) => getJson<{ load: AdminLoadDetail }>(`/accreditation/loads/${enc(id)}`),
  loadFile: (id: string) => getJson<SignedFile>(`/accreditation/loads/${enc(id)}/file`),
  review: (id: string, input: ReviewInput) =>
    sendJson<{ load: AdminLoadDetail }>(`/accreditation/loads/${enc(id)}/review`, 'POST', input),
  events: (q?: string) => getJson<{ events: AdminAccreditationEvent[] }>('/accreditation/events', { q: q || undefined }),
  event: (id: string) =>
    getJson<{ event: AdminAccreditationEvent; contractors: AdminContractor[]; loads: AdminLoad[] }>(`/accreditation/events/${enc(id)}`),
  contractor: (eventId: string, cid: string) =>
    getJson<{ event: { id: string; name: string }; contractor: Contractor }>(
      `/accreditation/events/${enc(eventId)}/contractors/${enc(cid)}`,
    ),
  /** `doc` (con `person`, el individual), `vehicle` (su seguro) o `attachment`. */
  contractorFile: (eventId: string, cid: string, file: { doc?: string; person?: string; vehicle?: string; attachment?: string }) =>
    getJson<SignedFile>(`/accreditation/events/${enc(eventId)}/contractors/${enc(cid)}/file`, file),
}
