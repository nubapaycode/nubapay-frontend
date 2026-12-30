import { platformAdminPaths } from '@/lib/api'
import { authHeadersJson } from '@/lib/authSession'
import { browserFetch } from '@/lib/browserFetch'

export type PlatformPagination = {
  page: number
  page_size: number
  total: number
}

export type PlatformAdminUser = {
  id: string
  name: string
  email: string
  role: string
  partner: boolean
  tenant_id: string
  tenant_subdomain: string | null
  created_at: string | null
  onboarding_completed: boolean
  /** Módulos habilitados (catalogo, tickets, parking). Ausente en respuestas viejas = los de por defecto. */
  modules?: string[]
  /** WhatsApp Business de Nubapay habilitado para este organizador. */
  whatsapp_enabled?: boolean
  /** WhatsApp del organizador (solo dígitos, internacional) para el resumen de ventas. */
  whatsapp_phone?: string | null
  /** El checkout pide sexo y fecha de nacimiento (obligatorios) al comprar entradas de este organizador. */
  buyer_profile_enabled?: boolean
}

export type PlatformAdminEvent = {
  id: string
  name: string
  slug: string
  status: string
  is_active: boolean
  starts_at: string | null
  ends_at: string | null
  is_accreditation?: boolean
  tenant_subdomain: string | null
  organizer: { id: string; name: string; email: string } | null
  stats: {
    order_count: number
    total_revenue: number
    commission_amount: number
    service_fee_amount: number
  }
}

export type PlatformAdminOrder = {
  id: string
  order_number: number | null
  event_id: string
  event_name: string | null
  tenant_subdomain: string | null
  customer_name: string | null
  customer_email: string | null
  status: string
  /** Estado real en la DB (`status` lo colapsa a los estados de la UI del organizador). */
  status_raw: string
  payment_status: string
  total_amount: number
  currency: string
  is_test: boolean
  created_at: string | null
}

export type PlatformRevenueByEvent = {
  event_id: string
  event_name: string
  starts_at: string | null
  tenant_subdomain: string | null
  order_count: number
  total_revenue: number
  commission_amount: number
  service_fee_amount: number
}

export type PlatformAdminSummary = {
  total_users: number
  total_events: number
  total_orders: number
  total_revenue: number
  total_commission: number
  total_service_fee: number
}

export type PlatformAdminOverview = {
  summary: PlatformAdminSummary
}

type Result<T> = { ok: true; data: T } | { ok: false; error: string }

type PaginatedResult<T> = Result<T & { pagination: PlatformPagination }>

const DEFAULT_PAGE_SIZE = 20

async function parseJson<T>(res: Response): Promise<Result<T>> {
  let body: unknown
  try {
    body = await res.json()
  } catch {
    return { ok: false, error: 'Respuesta inválida del servidor' }
  }
  if (!res.ok) {
    const err =
      typeof body === 'object' && body !== null && 'error' in body
        ? String((body as { error: unknown }).error)
        : `Error ${res.status}`
    return { ok: false, error: err }
  }
  return { ok: true, data: body as T }
}

export async function fetchPlatformOverview(): Promise<Result<PlatformAdminOverview>> {
  try {
    const res = await browserFetch(platformAdminPaths.overview(), {
      headers: authHeadersJson(),
    })
    return parseJson<PlatformAdminOverview>(res)
  } catch {
    return { ok: false, error: 'No se pudo conectar con el servidor' }
  }
}

export type PlatformSettings = {
  payments_enabled: boolean
  effective?: boolean
}

export type { Result as PlatformResult }

export async function fetchPlatformSettings(): Promise<Result<PlatformSettings>> {
  try {
    const res = await browserFetch(platformAdminPaths.settings(), {
      headers: authHeadersJson(),
    })
    return parseJson<PlatformSettings>(res)
  } catch {
    return { ok: false, error: 'No se pudo conectar con el servidor' }
  }
}

export async function updatePlatformSettings(
  paymentsEnabled: boolean,
): Promise<Result<PlatformSettings>> {
  try {
    const res = await browserFetch(platformAdminPaths.settings(), {
      method: 'PATCH',
      headers: authHeadersJson(),
      body: JSON.stringify({ payments_enabled: paymentsEnabled }),
    })
    return parseJson<PlatformSettings>(res)
  } catch {
    return { ok: false, error: 'No se pudo conectar con el servidor' }
  }
}

export async function fetchPlatformUsers(
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
): Promise<PaginatedResult<{ users: PlatformAdminUser[] }>> {
  const res = await browserFetch(platformAdminPaths.users({ page, page_size: pageSize }), {
    headers: authHeadersJson(),
  })
  return parseJson(res)
}

export async function fetchPlatformEvents(
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
): Promise<PaginatedResult<{ events: PlatformAdminEvent[] }>> {
  const res = await browserFetch(platformAdminPaths.events({ page, page_size: pageSize }), {
    headers: authHeadersJson(),
  })
  return parseJson(res)
}

export async function fetchPlatformOrders(
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
): Promise<PaginatedResult<{ orders: PlatformAdminOrder[] }>> {
  const res = await browserFetch(platformAdminPaths.orders({ page, page_size: pageSize }), {
    headers: authHeadersJson(),
  })
  return parseJson(res)
}

export async function fetchPlatformRevenueByEvent(
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
): Promise<PaginatedResult<{ revenue_by_event: PlatformRevenueByEvent[] }>> {
  const res = await browserFetch(platformAdminPaths.revenueByEvent({ page, page_size: pageSize }), {
    headers: authHeadersJson(),
  })
  return parseJson(res)
}

export async function fetchPlatformUpcomingEvents(
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
): Promise<PaginatedResult<{ events: PlatformAdminEvent[] }>> {
  const res = await browserFetch(platformAdminPaths.upcomingEvents({ page, page_size: pageSize }), {
    headers: authHeadersJson(),
  })
  return parseJson(res)
}

export { DEFAULT_PAGE_SIZE as PLATFORM_ADMIN_PAGE_SIZE }

// ---------------------------------------------------------------------------
// Load testing
// ---------------------------------------------------------------------------

export const LOAD_TEST_TARGETS = [100, 500, 1000, 2000] as const
export type LoadTestTarget = (typeof LOAD_TEST_TARGETS)[number]
export type LoadTestPaymentMethod = 'mp' | 'cash' | 'transfer'

export type LoadTestProduct = {
  id: string
  name: string
  price: number
  currency: string
  type: string
}

export type LoadTestStat = {
  avg: number | null
  p50: number | null
  p95: number | null
  p99: number | null
  max: number | null
  count: number
}

export type LoadTestSummary = {
  target: number
  created: number
  checkout_ok: number
  errors: number
  create_error_rate: number | null
  checkout_error_rate: number | null
  duration_s: number
  throughput_per_s: number | null
  create_ms: LoadTestStat
  checkout_ms: LoadTestStat
  total_ms: LoadTestStat
}

export type LoadTestRun = {
  id: string
  event_id: string | null
  event_name: string | null
  event_slug: string
  product_name: string | null
  branded_host: string
  payment_method: LoadTestPaymentMethod
  target_count: number
  status: 'running' | 'completed' | 'failed'
  created_count: number
  checkout_count: number
  error_count: number
  started_at: string | null
  finished_at: string | null
  summary: LoadTestSummary | null
  created_by_name: string | null
  purged_at: string | null
  purged_count: number | null
}

export async function fetchEventProducts(eventId: string): Promise<Result<{ products: LoadTestProduct[] }>> {
  const res = await browserFetch(platformAdminPaths.eventProducts(eventId), {
    headers: authHeadersJson(),
  })
  return parseJson(res)
}

export async function fetchLoadTests(
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
): Promise<PaginatedResult<{ runs: LoadTestRun[] }>> {
  const res = await browserFetch(platformAdminPaths.loadTests({ page, page_size: pageSize }), {
    headers: authHeadersJson(),
  })
  return parseJson(res)
}

export async function fetchLoadTest(runId: string): Promise<Result<LoadTestRun>> {
  const res = await browserFetch(platformAdminPaths.loadTest(runId), {
    headers: authHeadersJson(),
  })
  return parseJson(res)
}

export async function startLoadTest(input: {
  event_id: string
  product_id: string
  target_count: LoadTestTarget
  payment_method: LoadTestPaymentMethod
}): Promise<Result<{ run_id: string; status: string }>> {
  const res = await browserFetch(platformAdminPaths.loadTests(), {
    method: 'POST',
    headers: authHeadersJson(),
    body: JSON.stringify(input),
  })
  return parseJson(res)
}

export async function purgeLoadTest(runId: string): Promise<Result<{ ok: boolean; deleted: number }>> {
  const res = await browserFetch(platformAdminPaths.loadTestPurge(runId), {
    method: 'POST',
    headers: authHeadersJson(),
  })
  return parseJson(res)
}

/** Descarga el log de una corrida como archivo .txt (dispara el diálogo "guardar como"). */
export async function downloadLoadTestLog(runId: string): Promise<Result<true>> {
  const res = await browserFetch(platformAdminPaths.loadTestLog(runId), {
    headers: authHeadersJson(),
  })
  if (!res.ok) {
    return { ok: false, error: `Error ${res.status}` }
  }
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `load_test_${runId}.txt`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
  return { ok: true, data: true }
}


// ---------------------------------------------------------------------------
// Métricas, salud, búsqueda, órdenes, eventos y liquidación
// ---------------------------------------------------------------------------

type Params = Record<string, string | number | boolean | null | undefined>

export async function getJson<T>(suffix: string, params?: Params): Promise<Result<T>> {
  try {
    const res = await browserFetch(platformAdminPaths.path(suffix, params), {
      headers: authHeadersJson(),
    })
    return parseJson<T>(res)
  } catch {
    return { ok: false, error: 'No se pudo conectar con el servidor' }
  }
}

export async function sendJson<T>(
  suffix: string,
  method: 'POST' | 'PATCH',
  body?: unknown,
): Promise<Result<T>> {
  try {
    const res = await browserFetch(platformAdminPaths.path(suffix), {
      method,
      headers: authHeadersJson(),
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    return parseJson<T>(res)
  } catch {
    return { ok: false, error: 'No se pudo conectar con el servidor' }
  }
}

export type DateRangeParams = { days?: number; from?: string; to?: string }

export type TimeseriesPoint = {
  date: string
  created: number
  paid_orders: number
  revenue: number
  commission: number
  service_fee: number
}

export type PeriodTotals = {
  created: number
  paid_orders: number
  revenue: number
  commission: number
  service_fee: number
  platform_income: number
  avg_ticket: number
  conversion: number
}

export type PlatformStats = {
  range: { from: string; to: string; days: number; tz: string }
  series: TimeseriesPoint[]
  totals: PeriodTotals & { units: number }
  previous: PeriodTotals
  /** Variación % contra el período anterior (conversion en puntos). null = sin base. */
  deltas: Record<'revenue' | 'commission' | 'service_fee' | 'paid_orders' | 'avg_ticket' | 'conversion', number | null>
  funnel: {
    created: number
    paid: number
    redeemed: number
    cancelled: number
    failed: number
    abandoned: number
  }
  payment_methods: { provider: string; orders: number; revenue: number }[]
  top_events: { event_id: string; name: string; tenant_subdomain: string | null; paid_orders: number; revenue: number }[]
}

export function fetchPlatformStats(range: DateRangeParams, includeTest: boolean) {
  return getJson<PlatformStats>('/stats/timeseries', { ...range, include_test: includeTest })
}

export type HealthProblem = PlatformAdminOrder & { reason: string; age_minutes: number | null }

export type PlatformHealth = {
  checked_at: string
  db: { ok: boolean; latency_ms: number }
  redis: { ok: boolean; latency_ms: number | null; error: string | null }
  queues: { name: string; queued: number; started: number; failed: number }[]
  workers: { name: string; state: string; queues: string[]; last_heartbeat: string | null; alive: boolean }[]
  payments: { saved: boolean; effective: boolean; updated_at: string | null; updated_by: string | null }
  problems: HealthProblem[]
  abandoned_carts: number
  alerts: { level: 'critical' | 'warning'; message: string }[]
}

export function fetchPlatformHealth() {
  return getJson<PlatformHealth>('/health')
}

export type SearchResults = {
  orders: PlatformAdminOrder[]
  events: { id: string; name: string; slug: string; status: string; is_active: boolean; tenant_subdomain: string | null }[]
  users: { id: string; name: string; email: string; role: string }[]
}

export function searchPlatform(q: string) {
  return getJson<SearchResults>('/search', { q })
}

export type OrderFilters = {
  q?: string
  status?: string
  /** Grupo de estado del panel de evento: paid | pending | redeemed | cancelled | failed. */
  group?: string
  days?: number
  payment_status?: string
  event_id?: string
  from?: string
  to?: string
  sort?: string
  include_test?: boolean
}

export function fetchPlatformOrdersFiltered(page: number, pageSize: number, f: OrderFilters) {
  return getJson<{ orders: PlatformAdminOrder[]; pagination: PlatformPagination }>('/orders', {
    ...f,
    page,
    page_size: pageSize,
  })
}

export function fetchPlatformEventsFiltered(
  page: number,
  pageSize: number,
  f: { q?: string; status?: string; active?: '0' | '1' | '' },
) {
  return getJson<{ events: PlatformAdminEvent[]; pagination: PlatformPagination }>('/events', {
    ...f,
    page,
    page_size: pageSize,
  })
}

export function fetchPlatformUsersFiltered(page: number, pageSize: number, q: string) {
  return getJson<{ users: PlatformAdminUser[]; pagination: PlatformPagination }>('/users', {
    q,
    page,
    page_size: pageSize,
  })
}

async function downloadCsv(suffix: string, params: Params, filename: string): Promise<Result<true>> {
  try {
    const res = await browserFetch(platformAdminPaths.path(suffix, params), {
      headers: authHeadersJson(),
    })
    if (!res.ok) return { ok: false, error: `Error ${res.status}` }
    const url = URL.createObjectURL(await res.blob())
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
    return { ok: true, data: true }
  } catch {
    return { ok: false, error: 'No se pudo descargar el archivo' }
  }
}

export function downloadOrdersCsv(f: OrderFilters) {
  return downloadCsv('/orders/export', f, `ordenes-${new Date().toISOString().slice(0, 10)}.csv`)
}

export type AdminOrderDetail = PlatformAdminOrder & {
  customer_phone: string | null
  notes: string | null
  qr_used_at: string | null
  delivered_at: string | null
  cancelled_at: string | null
  updated_at: string | null
  items: { name: string; unit_price: number; quantity: number; subtotal: number; redeemed_quantity: number }[]
  payments: {
    provider: string
    status: string
    amount: number
    provider_payment_id: string | null
    paid_at: string | null
    created_at: string | null
  }[]
  history: {
    from_status: string | null
    to_status: string
    note: string | null
    by: string | null
    created_at: string | null
  }[]
  qr_logs: { result: string; message: string | null; created_at: string | null }[]
}

export function fetchPlatformOrderDetail(orderId: string) {
  return getJson<{ order: AdminOrderDetail }>(`/orders/${encodeURIComponent(orderId)}`)
}

export function resendOrderConfirmation(orderId: string) {
  return sendJson<{ ok: true; sent_to: string }>(
    `/orders/${encodeURIComponent(orderId)}/resend-confirmation`,
    'POST',
  )
}

export function cancelOrderAsAdmin(orderId: string, reason: string) {
  return sendJson<{ ok: true; status: string }>(`/orders/${encodeURIComponent(orderId)}/cancel`, 'POST', {
    reason,
  })
}

export function markOrderPaidAsAdmin(orderId: string, reason: string) {
  return sendJson<{ ok: true; status: string; payment_status: string }>(
    `/orders/${encodeURIComponent(orderId)}/mark-paid`,
    'POST',
    { reason },
  )
}

export type AdminEventDetail = {
  event: {
    id: string
    name: string
    slug: string
    status: string
    is_active: boolean
    starts_at: string | null
    ends_at: string | null
    is_accreditation?: boolean
    tenant_subdomain: string | null
    organizer: { id: string; name: string; email: string } | null
    has_mp: boolean
    has_sipago: boolean
    has_mobbex: boolean
    cash_enabled: boolean
    service_fee_enabled: boolean
    /** Comisión de la plataforma como fracción (0.01 = 1%). Solo aplica sin costo de servicio. */
    commission_rate: number
  }
  stats: {
    orders_created: number
    paid_orders: number
    revenue: number
    commission: number
    service_fee: number
    avg_ticket: number
    units_sold: number
    units_redeemed: number
    redemption_rate: number
    staff_count: number
    product_count: number
  }
  status_counts: Record<string, number>
  top_products: { name: string; quantity: number; revenue: number }[]
  series: { date: string; revenue: number; commission: number; service_fee: number; paid_orders: number }[]
  payment_methods: { provider: string; orders: number; revenue: number }[]
  /** null = todo el historial. */
  range: { from: string; to: string } | null
  /** Comisión que el organizador le debe a la plataforma (generada, no descuenta lo ya cobrado). */
  commission: {
    rate: number
    /** Modo de cobro actual del evento. */
    mode: 'commission' | 'service_fee'
    in_range: number
    all_time: number
    service_fee_in_range: number
    service_fee_all_time: number
    platform_income_in_range: number
    platform_income_all_time: number
    all_time_revenue: number
    all_time_paid_orders: number
  }
  groups: Record<'all' | OrderGroup, { count: number; amount: number }>
}

export type OrderGroup = 'paid' | 'pending' | 'redeemed' | 'cancelled' | 'failed'

export function fetchPlatformEventDetail(eventId: string, range: DateRangeParams = {}) {
  return getJson<AdminEventDetail>(`/events/${encodeURIComponent(eventId)}/detail`, range)
}

/**
 * Activa o desactiva WhatsApp para un organizador y/o cambia su número (el del resumen de ventas).
 * El servidor normaliza el número (`+54 9 11 5555-1234` → `5491155551234`); vacío lo borra.
 */
export function setUserWhatsApp(userId: string, change: { enabled?: boolean; phone?: string | null }) {
  return sendJson<{ ok: true; whatsapp_enabled: boolean; whatsapp_phone: string | null }>(
    `/users/${encodeURIComponent(userId)}/whatsapp`,
    'PATCH',
    change,
  )
}

/** Pide (o deja de pedir) sexo y fecha de nacimiento al comprar entradas de este organizador. */
export function setUserBuyerProfile(userId: string, enabled: boolean) {
  return sendJson<{ ok: true; buyer_profile_enabled: boolean }>(
    `/users/${encodeURIComponent(userId)}/buyer-profile`,
    'PATCH',
    { enabled },
  )
}

/** Cambia qué módulos puede usar un usuario. Sus eventos ofrecen esos módulos (el staff trabaja con lo del dueño). */
export function setUserModules(userId: string, modules: string[]) {
  return sendJson<{ ok: true; modules: string[] }>(`/users/${encodeURIComponent(userId)}/modules`, 'PATCH', { modules })
}

export function setEventSalesActive(eventId: string, isActive: boolean) {
  return sendJson<{ ok: true; is_active: boolean; service_fee_enabled: boolean }>(
    `/events/${encodeURIComponent(eventId)}/controls`,
    'PATCH',
    { is_active: isActive },
  )
}

/** Cambia la comisión de la plataforma de un evento. `rate` es una fracción: 0.10 = 10% (el servidor admite 0 a 0.5). */
export function setEventCommissionRate(eventId: string, rate: number) {
  return sendJson<{ ok: true; is_active: boolean; service_fee_enabled: boolean; commission_rate: number }>(
    `/events/${encodeURIComponent(eventId)}/controls`,
    'PATCH',
    { commission_rate: rate },
  )
}

/** Switch de modo de cobro: true = costo de servicio al comprador, false = comisión del evento. */
export function setEventServiceFeeEnabled(eventId: string, enabled: boolean) {
  return sendJson<{ ok: true; is_active: boolean; service_fee_enabled: boolean }>(
    `/events/${encodeURIComponent(eventId)}/controls`,
    'PATCH',
    { service_fee_enabled: enabled },
  )
}

export type SettlementRow = {
  event_id: string
  event_name: string
  organizer_name: string
  organizer_email: string
  paid_orders: number
  revenue: number
  commission: number
  service_fee: number
  service_fee_enabled: boolean
  /** Comisión actual del evento (fracción). Las órdenes ya vendidas conservan la tasa que tenían al comprarse. */
  commission_rate: number
  /** Monto que le corresponde a la plataforma en esta sección (comisión o costo de servicio). */
  amount: number
}

export type SettlementSection = {
  events: SettlementRow[]
  organizers: {
    organizer_name: string
    organizer_email: string
    events: number
    paid_orders: number
    revenue: number
    amount: number
  }[]
  totals: { revenue: number; amount: number; paid_orders: number }
}

export type Settlement = {
  range: { from: string; to: string }
  /** Eventos con comisión sobre lo facturado por el organizador (cada evento tiene su tasa). */
  commission: SettlementSection
  /** Eventos con costo de servicio cobrado al comprador. */
  service_fee: SettlementSection
  totals: { commission: number; service_fee: number; platform_income: number }
}

export function fetchSettlement(range: DateRangeParams) {
  return getJson<Settlement>('/settlement', range)
}

export function downloadSettlementCsv(range: DateRangeParams) {
  return downloadCsv(
    '/settlement',
    { ...range, format: 'csv' },
    `liquidacion-${new Date().toISOString().slice(0, 10)}.csv`,
  )
}

export type AdminActivity = {
  order_id: string
  order_number: number | null
  event_name: string
  by: string
  from_status: string | null
  to_status: string
  note: string | null
  admin_action: boolean
  created_at: string | null
}

export function fetchAdminActivity() {
  return getJson<{ activity: AdminActivity[] }>('/activity')
}
