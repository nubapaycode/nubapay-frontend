import { authHeadersJson } from '@/lib/authSession'
import { eventsPaths } from '@/lib/api'
import { browserFetch } from '@/lib/browserFetch'
import type { PaginationMeta } from '@/lib/organizerWorkspace'

export type CourtesyKind = 'parking' | 'ticket' | 'product'

/** Cómo se nombra cada tipo en las listas y en el PDF. */
export const COURTESY_KIND_LABEL: Record<CourtesyKind, string> = { parking: 'Parking', ticket: 'Entrada', product: 'Producto' }

export type Courtesy = {
  id: string
  order_number: number | null
  event_id: string
  event_name: string | null
  /** Playa del estacionamiento (solo parking en eventos de un estacionamiento). */
  parking_lot_id: string | null
  parking_lot_name: string | null
  customer_name: string | null
  customer_email: string | null
  vehicle_plate: string | null
  /** Si el QR también salió por WhatsApp. */
  whatsapp: boolean
  item: string | null
  quantity: number
  /** Todo lo que incluye (una cortesía de productos puede llevar varios). */
  items?: { name: string; quantity: number }[]
  status: string
  created_at: string | null
}

/** Producto o combo que se puede regalar en el evento (los suyos y los heredados del estacionamiento). */
export type CourtesyProduct = {
  id: string
  name: string
  type: 'single' | 'combo'
  category_name: string | null
  image_url: string | null
  is_active: boolean
  /** Unidades que quedan por el tope de venta; null = sin tope. */
  remaining: number | null
}

/** "2 × Hamburguesa, Cerveza": qué incluye una cortesía a nombre. */
export function courtesyContents(c: Pick<Courtesy, 'item' | 'quantity' | 'items'>): string {
  const items = c.items?.length ? c.items : c.item ? [{ name: c.item, quantity: c.quantity }] : []
  return items.map(i => (i.quantity > 1 ? `${i.quantity} × ${i.name}` : i.name)).join(', ')
}

export type CourtesyPayload = {
  kind: CourtesyKind
  /** Tipo de entrada o de vehículo (parking y entradas). */
  ticket_id?: string
  /** Productos del catálogo con su cantidad (solo `product`). */
  items?: { product_id: string; quantity: number }[]
  customer_name: string
  customer_email: string
  customer_phone?: string
  vehicle_plate?: string
  customer_dni?: string
  quantity?: number
  /** Playa; sin elegir, el backend usa la principal. */
  parking_lot_id?: string
}

type Result<T> = { ok: true; data: T } | { ok: false; error: string; field?: string }

export type CourtesyListOptions = { page?: number; pageSize?: number }

/** Query de paginación; sin opciones el backend devuelve la primera página de 50. */
function pageQuery(opts?: CourtesyListOptions): string {
  if (!opts || (opts.page == null && opts.pageSize == null)) return ''
  const q = new URLSearchParams()
  if (opts.page != null) q.set('page', String(opts.page))
  if (opts.pageSize != null) q.set('page_size', String(opts.pageSize))
  return `?${q.toString()}`
}

function readPagination(p: Partial<PaginationMeta> | undefined, itemCount: number): PaginationMeta {
  if (p && typeof p.page === 'number' && typeof p.page_size === 'number' && typeof p.total === 'number') {
    return { page: p.page, page_size: p.page_size, total: p.total }
  }
  return { page: 1, page_size: Math.max(itemCount, 1), total: itemCount }
}

/** Productos y combos que se pueden regalar en el evento. Alcanza con el permiso de Cortesías. */
export async function fetchCourtesyProducts(eventId: string): Promise<Result<CourtesyProduct[]>> {
  try {
    const res = await browserFetch(eventsPaths.workspace(eventId, 'courtesies/products'), { headers: authHeadersJson() })
    const body = (await res.json().catch(() => ({}))) as { products?: CourtesyProduct[]; error?: string }
    if (!res.ok) return { ok: false, error: body.error ?? 'No se pudieron cargar los productos' }
    return { ok: true, data: body.products ?? [] }
  } catch {
    return { ok: false, error: OFFLINE }
  }
}

/** Genera una cortesía: pedido pagado a $0 a nombre de esa persona, con el QR por mail. */
export async function createCourtesy(eventId: string, payload: CourtesyPayload): Promise<Result<Courtesy>> {
  try {
    const res = await browserFetch(eventsPaths.workspace(eventId, 'courtesies'), {
      method: 'POST',
      headers: authHeadersJson(),
      body: JSON.stringify(payload),
    })
    const body = (await res.json().catch(() => ({}))) as { courtesy?: Courtesy; error?: string; field?: string }
    if (!res.ok || !body.courtesy) return { ok: false, error: body.error ?? 'No se pudo generar la cortesía', field: body.field }
    return { ok: true, data: body.courtesy }
  } catch {
    return { ok: false, error: 'No se pudo conectar con el servidor. Revisá tu conexión.' }
  }
}

export type CourtesyList = { courtesies: Courtesy[]; whatsappEnabled: boolean; pagination: PaginationMeta }

/** Una página de cortesías (sobre el estacionamiento, las de todos sus eventos) y si el organizador tiene WhatsApp activo. */
export async function fetchCourtesies(eventId: string, opts?: CourtesyListOptions): Promise<Result<CourtesyList>> {
  try {
    const res = await browserFetch(eventsPaths.workspace(eventId, `courtesies${pageQuery(opts)}`), {
      headers: authHeadersJson(),
    })
    const body = (await res.json().catch(() => ({}))) as {
      courtesies?: Courtesy[]
      whatsapp_enabled?: boolean
      pagination?: Partial<PaginationMeta>
      error?: string
    }
    if (!res.ok) return { ok: false, error: body.error ?? 'No se pudieron cargar las cortesías' }
    const courtesies = body.courtesies ?? []
    return {
      ok: true,
      data: {
        courtesies,
        whatsappEnabled: Boolean(body.whatsapp_enabled),
        pagination: readPagination(body.pagination, courtesies.length),
      },
    }
  } catch {
    return { ok: false, error: 'No se pudo conectar con el servidor. Revisá tu conexión.' }
  }
}

/** Lote de cortesías sin nombre: N QR (un pedido cada uno) para un evento y una playa. */
export type CourtesyBatch = {
  id: string
  event_id: string
  event_name: string | null
  parking_lot_id: string | null
  parking_lot_name: string | null
  kind: CourtesyKind
  item: string
  quantity: number
  label: string | null
  /** QR ya escaneados. */
  used: number
  /** Vigencia de los QR (ISO con zona); null = sin límite de ese lado. Fuera de ella el escáner lo rechaza. */
  valid_from: string | null
  valid_until: string | null
  created_at: string | null
}

export type CourtesyBatchPayload = {
  kind: CourtesyKind
  ticket_id?: string
  /** Solo `product`: cada QR vale por una unidad. */
  product_id?: string
  quantity: number
  parking_lot_id?: string
  label?: string
  /** ISO con zona. Sin `valid_until` el lote no vence. */
  valid_from?: string
  valid_until?: string
}

export type CourtesyBatchCodes = {
  batch: CourtesyBatch
  eventStartsAt: string | null
  codes: { qr: string; order_number: number | null; status: string }[]
}

const OFFLINE = 'No se pudo conectar con el servidor. Revisá tu conexión.'

/** Genera N cortesías sin nombre. No se manda nada: después se descargan los QR. */
export async function createCourtesyBatch(eventId: string, payload: CourtesyBatchPayload): Promise<Result<CourtesyBatch>> {
  try {
    const res = await browserFetch(eventsPaths.workspace(eventId, 'courtesies/batches'), {
      method: 'POST',
      headers: authHeadersJson(),
      body: JSON.stringify(payload),
    })
    const body = (await res.json().catch(() => ({}))) as { batch?: CourtesyBatch; error?: string; field?: string }
    if (!res.ok || !body.batch) return { ok: false, error: body.error ?? 'No se pudieron generar las cortesías', field: body.field }
    return { ok: true, data: body.batch }
  } catch {
    return { ok: false, error: OFFLINE }
  }
}

export type CourtesyBatchList = { batches: CourtesyBatch[]; pagination: PaginationMeta }

/** Una página de lotes (sobre el estacionamiento, los de todos sus eventos). */
export async function fetchCourtesyBatches(eventId: string, opts?: CourtesyListOptions): Promise<Result<CourtesyBatchList>> {
  try {
    const res = await browserFetch(eventsPaths.workspace(eventId, `courtesies/batches${pageQuery(opts)}`), {
      headers: authHeadersJson(),
    })
    const body = (await res.json().catch(() => ({}))) as {
      batches?: CourtesyBatch[]
      pagination?: Partial<PaginationMeta>
      error?: string
    }
    if (!res.ok) return { ok: false, error: body.error ?? 'No se pudieron cargar los lotes' }
    const batches = body.batches ?? []
    return { ok: true, data: { batches, pagination: readPagination(body.pagination, batches.length) } }
  } catch {
    return { ok: false, error: OFFLINE }
  }
}

/** Un lote con el QR de cada cortesía (para armar los PDFs). */
export async function fetchCourtesyBatchCodes(eventId: string, batchId: string): Promise<Result<CourtesyBatchCodes>> {
  try {
    const res = await browserFetch(eventsPaths.workspace(eventId, `courtesies/batches/${batchId}`), {
      headers: authHeadersJson(),
    })
    const body = (await res.json().catch(() => ({}))) as {
      batch?: CourtesyBatch
      event_starts_at?: string | null
      codes?: CourtesyBatchCodes['codes']
      error?: string
    }
    if (!res.ok || !body.batch) return { ok: false, error: body.error ?? 'No se pudo cargar el lote' }
    return { ok: true, data: { batch: body.batch, eventStartsAt: body.event_starts_at ?? null, codes: body.codes ?? [] } }
  } catch {
    return { ok: false, error: OFFLINE }
  }
}
