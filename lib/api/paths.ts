/**
 * Rutas HTTP del backend Flask, alineadas con `nubapay-backend/routes/`
 * (`system`, `auth`, `events`, `event_workspace`).
 */
import { apiUrl } from '../api'

export const systemPaths = {
  health: () => apiUrl('/health'),
}

export const authPaths = {
  login: () => apiUrl('/auth/login'),
  register: () => apiUrl('/auth/register'),
  me: () => apiUrl('/auth/me'),
  forgotPassword: () => apiUrl('/auth/forgot-password'),
  resetPassword: () => apiUrl('/auth/reset-password'),
  completeOnboarding: () => apiUrl('/auth/complete-onboarding'),
}

export const catalogPaths = {
  bySlug: (slug: string) => {
    const s = encodeURIComponent(slug)
    return apiUrl(`/catalog/by-slug/${s}`)
  },
  /** Catálogo comprador (productos + combos) por slug público. */
  storefrontBySlug: (slug: string) => {
    const s = encodeURIComponent(slug)
    return apiUrl(`/catalog/storefront/${s}`)
  },
  /** Crea una orden pública (sin auth). POST con { customer_name, payment_method, items }. */
  createOrder: (slug: string) => {
    const s = encodeURIComponent(slug)
    return apiUrl(`/catalog/storefront/${s}/orders`)
  },
  /** Consulta pública del estado de una orden por ID. */
  orderStatus: (orderId: string) => {
    return apiUrl(`/catalog/orders/${encodeURIComponent(orderId)}`)
  },
  /** Adjunta nombre/email a una orden creada sin datos (checkout en dos pasos). */
  updateOrderCustomer: (orderId: string) => {
    return apiUrl(`/catalog/orders/${encodeURIComponent(orderId)}/customer`)
  },
  /** Mobbex Wallet: pide el código de verificación al email del comprador. */
  mobbexWalletCode: () => apiUrl('/catalog/mobbex-wallet/otp'),
  /** Mobbex Wallet: canjea el código por un token de sesión corto. */
  mobbexWalletVerify: () => apiUrl('/catalog/mobbex-wallet/verify'),
  /** Mobbex Wallet: crea el checkout del pedido y devuelve las tarjetas guardadas (requiere sesión). */
  mobbexWalletCheckout: (orderId: string, slug?: string) => {
    const query = slug ? `?slug=${encodeURIComponent(slug)}` : ''
    return apiUrl(`/catalog/orders/${encodeURIComponent(orderId)}/mobbex-wallet/checkout${query}`)
  },
  /** Mobbex Wallet: concilia el estado del pago leyéndolo de Mobbex. */
  mobbexWalletSync: (orderId: string) => {
    return apiUrl(`/catalog/orders/${encodeURIComponent(orderId)}/mobbex-wallet/sync`)
  },
  /** Botón de arrepentimiento: POST multipart con los datos del comprador y el screenshot de la compra. */
  createRegret: (slug: string) => {
    const s = encodeURIComponent(slug)
    return apiUrl(`/catalog/storefront/${s}/regrets`)
  },
  /** Cobra una orden con el token del Card Payment Brick. No manda el PAN. */
  chargeOrderCard: (orderId: string) => {
    return apiUrl(`/catalog/orders/${encodeURIComponent(orderId)}/card-payment`)
  },
}

export const partnerTenantPaths = {
  tenant: () => apiUrl('/me/tenant'),
  provision: () => apiUrl('/me/tenant/provision'),
  /** Vuelve a usar solo nubapay.app (inverso de `provision`). */
  deprovision: () => apiUrl('/me/tenant/deprovision'),
  domains: () => apiUrl('/me/tenant/domains'),
  domain: (domainId: string) => apiUrl(`/me/tenant/domains/${encodeURIComponent(domainId)}`),
  domainVerify: (domainId: string) =>
    apiUrl(`/me/tenant/domains/${encodeURIComponent(domainId)}/verify`),
}

export const publicPaths = {
  tenantByHost: () => apiUrl('/public/tenant-by-host'),
}

export const platformAdminPaths = {
  overview: () => apiUrl('/platform/overview'),
  settings: () => apiUrl('/platform/settings'),
  users: (opts?: { page?: number; page_size?: number; q?: string }) => {
    const base = apiUrl('/platform/users')
    const q = new URLSearchParams()
    if (opts?.page !== undefined) q.set('page', String(opts.page))
    if (opts?.page_size !== undefined) q.set('page_size', String(opts.page_size))
    if (opts?.q) q.set('q', opts.q)
    const s = q.toString()
    return s ? `${base}?${s}` : base
  },
  events: (opts?: { page?: number; page_size?: number }) => {
    const base = apiUrl('/platform/events')
    const q = new URLSearchParams()
    if (opts?.page !== undefined) q.set('page', String(opts.page))
    if (opts?.page_size !== undefined) q.set('page_size', String(opts.page_size))
    const s = q.toString()
    return s ? `${base}?${s}` : base
  },
  orders: (opts?: { page?: number; page_size?: number }) => {
    const base = apiUrl('/platform/orders')
    const q = new URLSearchParams()
    if (opts?.page !== undefined) q.set('page', String(opts.page))
    if (opts?.page_size !== undefined) q.set('page_size', String(opts.page_size))
    const s = q.toString()
    return s ? `${base}?${s}` : base
  },
  revenueByEvent: (opts?: { page?: number; page_size?: number }) => {
    const base = apiUrl('/platform/revenue-by-event')
    const q = new URLSearchParams()
    if (opts?.page !== undefined) q.set('page', String(opts.page))
    if (opts?.page_size !== undefined) q.set('page_size', String(opts.page_size))
    const s = q.toString()
    return s ? `${base}?${s}` : base
  },
  upcomingEvents: (opts?: { page?: number; page_size?: number }) => {
    const base = apiUrl('/platform/events/upcoming')
    const q = new URLSearchParams()
    if (opts?.page !== undefined) q.set('page', String(opts.page))
    if (opts?.page_size !== undefined) q.set('page_size', String(opts.page_size))
    const s = q.toString()
    return s ? `${base}?${s}` : base
  },
  eventProducts: (eventId: string) => apiUrl(`/platform/events/${encodeURIComponent(eventId)}/products`),
  /** Ruta genérica bajo `/api/platform/…` con query opcional (omite valores vacíos). */
  path: (
    suffix: string,
    params?: Record<string, string | number | boolean | null | undefined>,
  ) => {
    const base = apiUrl(`/platform${suffix.startsWith('/') ? suffix : `/${suffix}`}`)
    const q = new URLSearchParams()
    for (const [k, v] of Object.entries(params ?? {})) {
      if (v === undefined || v === null || v === '' || v === false) continue
      q.set(k, v === true ? '1' : String(v))
    }
    const s = q.toString()
    return s ? `${base}?${s}` : base
  },
  loadTests: (opts?: { page?: number; page_size?: number }) => {
    const base = apiUrl('/platform/load-tests')
    const q = new URLSearchParams()
    if (opts?.page !== undefined) q.set('page', String(opts.page))
    if (opts?.page_size !== undefined) q.set('page_size', String(opts.page_size))
    const s = q.toString()
    return s ? `${base}?${s}` : base
  },
  loadTest: (runId: string) => apiUrl(`/platform/load-tests/${encodeURIComponent(runId)}`),
  loadTestLog: (runId: string) => apiUrl(`/platform/load-tests/${encodeURIComponent(runId)}/log`),
  loadTestPurge: (runId: string) => apiUrl(`/platform/load-tests/${encodeURIComponent(runId)}/purge`),
}

/** Panel global del dueño de estacionamiento (`/api/parking-owner/…`, requiere el módulo `parking_owner`). */
export const parkingOwnerPaths = {
  account: () => apiUrl('/parking-owner/account'),
  events: (opts: { tab: 'pending' | 'approved' | 'rejected'; page?: number; page_size?: number }) => {
    const q = new URLSearchParams({ tab: opts.tab })
    if (opts.page !== undefined) q.set('page', String(opts.page))
    if (opts.page_size !== undefined) q.set('page_size', String(opts.page_size))
    return apiUrl(`/parking-owner/events?${q.toString()}`)
  },
  approve: (submissionId: string) => apiUrl(`/parking-owner/submissions/${encodeURIComponent(submissionId)}/approve`),
  reject: (submissionId: string) => apiUrl(`/parking-owner/submissions/${encodeURIComponent(submissionId)}/reject`),
}

/** Panel de acreditaciones (`/api/accreditation/…`, requiere el módulo `accreditation`). */
export const accreditationPaths = {
  events: () => apiUrl('/accreditation/events'),
  event: (id: string) => apiUrl(`/accreditation/events/${encodeURIComponent(id)}`),
  smsReport: (id: string) => apiUrl(`/accreditation/events/${encodeURIComponent(id)}/sms-report`),
  summary: (id: string) => apiUrl(`/accreditation/events/${encodeURIComponent(id)}/summary`),
  attendees: (id: string, query?: string) =>
    apiUrl(`/accreditation/events/${encodeURIComponent(id)}/attendees${query ? `?${query}` : ''}`),
  attendeesExport: (id: string, query?: string) =>
    apiUrl(`/accreditation/events/${encodeURIComponent(id)}/attendees/export${query ? `?${query}` : ''}`),
  attendee: (id: string, registrationId: string) =>
    apiUrl(`/accreditation/events/${encodeURIComponent(id)}/attendees/${encodeURIComponent(registrationId)}`),
  resend: (id: string, registrationId: string) =>
    apiUrl(`/accreditation/events/${encodeURIComponent(id)}/attendees/${encodeURIComponent(registrationId)}/resend`),
  importTemplate: (id: string) => apiUrl(`/accreditation/events/${encodeURIComponent(id)}/attendees/import/template`),
  importAttendees: (id: string) => apiUrl(`/accreditation/events/${encodeURIComponent(id)}/attendees/import`),
  /** Lista de asistencia de la puerta (eventos sin QR). */
  doorRoster: (id: string, query?: string) =>
    apiUrl(`/accreditation/events/${encodeURIComponent(id)}/door/roster${query ? `?${query}` : ''}`),
  /** Una sola URL por evento (el id va en el cuerpo): así el navegador no repite el permiso de CORS en cada toque. */
  doorMarks: (id: string) => apiUrl(`/accreditation/events/${encodeURIComponent(id)}/door/marks`),
}

/** Nómina de acreditación (empresas, personal, vehículos) y control de acceso por DNI / patente. */
export const accreditationRosterPaths = (eventId: string) => {
  const base = `/accreditation/events/${encodeURIComponent(eventId)}`
  const e = encodeURIComponent
  return {
    contractors: (q?: string) => apiUrl(`${base}/contractors${q ? `?q=${e(q)}` : ''}`),
    contractor: (cid: string) => apiUrl(`${base}/contractors/${e(cid)}`),
    bulk: (cid: string) => apiUrl(`${base}/contractors/${e(cid)}/bulk`),
    document: (cid: string, key: string) => apiUrl(`${base}/contractors/${e(cid)}/documents/${e(key)}`),
    documentFile: (cid: string, key: string) => apiUrl(`${base}/contractors/${e(cid)}/documents/${e(key)}/file`),
    people: (cid: string) => apiUrl(`${base}/contractors/${e(cid)}/people`),
    readPeople: (cid: string) => apiUrl(`${base}/contractors/${e(cid)}/read-people`),
    aiReading: (lid: string) => apiUrl(`${base}/ai-loads/${e(lid)}`),
    confirmLoad: (lid: string) => apiUrl(`${base}/ai-loads/${e(lid)}/confirm`),
    person: (pid: string) => apiUrl(`${base}/people/${e(pid)}`),
    personDocument: (pid: string, key: string) => apiUrl(`${base}/people/${e(pid)}/documents/${e(key)}`),
    personDocumentFile: (pid: string, key: string) => apiUrl(`${base}/people/${e(pid)}/documents/${e(key)}/file`),
    vehicles: (cid: string) => apiUrl(`${base}/contractors/${e(cid)}/vehicles`),
    vehicle: (vid: string) => apiUrl(`${base}/vehicles/${e(vid)}`),
    vehicleInsuranceFile: (vid: string) => apiUrl(`${base}/vehicles/${e(vid)}/insurance/file`),
    files: () => apiUrl(`${base}/files`),
    file: (fid: string) => apiUrl(`${base}/files/${e(fid)}`),
    attendance: () => apiUrl(`${base}/attendance`),
    checkRoster: (q: { since?: string; after?: string }) => apiUrl(`${base}/check/roster?${new URLSearchParams(q)}`),
    checkLog: () => apiUrl(`${base}/check/log`),
    checkRecent: () => apiUrl(`${base}/check/recent`),
  }
}

/** Página pública de una acreditación (sin auth). */
export const accreditationPublicPaths = {
  event: (slug: string) => apiUrl(`/public/accreditation/${encodeURIComponent(slug)}`),
  register: (slug: string) => apiUrl(`/public/accreditation/${encodeURIComponent(slug)}/register`),
}

/** Formulario público con el que un organizador pide un evento a un estacionamiento (sin auth). */
export const eventRequestPaths = {
  form: (slug: string) => apiUrl(`/public/parking/${encodeURIComponent(slug)}/event-request`),
}

export const eventsPaths = {
  /**
   * `hidden: true` lista solo los eventos que el usuario ocultó de "Mis eventos".
   * `past`: true = solo los finalizados, false = sin ellos, ausente = todos.
   */
  list: (opts?: { page?: number; page_size?: number; hidden?: boolean; past?: boolean }) => {
    const base = apiUrl('/events')
    if (opts?.page === undefined && opts?.page_size === undefined && !opts?.hidden && opts?.past === undefined) return base
    const q = new URLSearchParams()
    if (opts.page !== undefined) q.set('page', String(opts.page))
    if (opts.page_size !== undefined) q.set('page_size', String(opts.page_size))
    if (opts.hidden) q.set('hidden', '1')
    if (opts.past !== undefined) q.set('past', opts.past ? '1' : '0')
    const s = q.toString()
    return s ? `${base}?${s}` : base
  },
  detail: (eventId: string) => apiUrl(`/events/${eventId}`),
  /** PUT oculta el evento de la lista del usuario, DELETE lo vuelve a mostrar. */
  hidden: (eventId: string) => apiUrl(`/events/${eventId}/hidden`),
  /** Subrecursos bajo `/api/events/:id/…` (panel organizador), ej. `orders`, `cover`. */
  workspace: (eventId: string, segment: string) => {
    const s = segment.startsWith('/') ? segment.slice(1) : segment
    return apiUrl(`/events/${eventId}/${s}`)
  },
}
