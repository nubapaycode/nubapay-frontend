import { eventsPaths } from '@/lib/api'
import { authHeadersJson } from '@/lib/authSession'
import { browserFetch } from '@/lib/browserFetch'
import type { EventRecapData, RecapAttendance, RecapKind } from '@/components/organizer/recap/types'

/** Respuesta de `GET /api/events/<id>/recap` (backend: routes/event_recap.py). */
type ApiAttendance = { sold: number; capacity: number | null; checked_in: number } | null

export type EventRecapResponse = {
  kind: RecapKind
  event: { name: string; venue: string | null; starts_at: string | null; cover_url: string | null }
  total_revenue: number
  order_count: number
  delivered_orders: number
  presale: { revenue: number; orders: number; days: { date: string; revenue: number; orders: number }[] } | null
  hours: { day: string; start: string; revenue: number; orders: number; check_ins: number; prev_revenue?: number }[]
  top_products: { name: string; quantity: number; revenue: number; image_url: string | null }[]
  comparison: { event_name: string; total_revenue: number; order_count: number } | null
  tickets: ApiAttendance
  parking: ApiAttendance
  accreditation: ApiAttendance
}

const attendance = (a: ApiAttendance | undefined): RecapAttendance | null =>
  a ? { sold: a.sold, capacity: a.capacity, checkedIn: a.checked_in } : null

/** Pasa la respuesta del backend al formato del cierre (`EventRecapData`). */
export function mapEventRecap(r: EventRecapResponse): EventRecapData {
  return {
    kind: r.kind,
    event: {
      name: r.event.name,
      venue: r.event.venue,
      /* Sin fecha de inicio el cierre igual se arma: la fecha sale de la primera hora con movimiento */
      startsAt: r.event.starts_at ?? (r.hours[0] ? `${r.hours[0].day}T${r.hours[0].start}:00-03:00` : ''),
      coverUrl: r.event.cover_url,
    },
    totalRevenue: r.total_revenue,
    orderCount: r.order_count,
    deliveredOrders: r.delivered_orders,
    presale: r.presale,
    hours: r.hours.map(h => ({
      start: h.start,
      day: h.day,
      revenue: h.revenue,
      orders: h.orders,
      checkIns: h.check_ins,
      ...(h.prev_revenue != null ? { prevRevenue: h.prev_revenue } : {}),
    })),
    topProducts: r.top_products.map(p => ({ name: p.name, quantity: p.quantity, revenue: p.revenue, imageUrl: p.image_url })),
    comparison: r.comparison
      ? { eventName: r.comparison.event_name, totalRevenue: r.comparison.total_revenue, orderCount: r.comparison.order_count }
      : null,
    tickets: attendance(r.tickets),
    parking: attendance(r.parking),
    accreditation: attendance(r.accreditation),
  }
}

export async function fetchEventRecap(eventId: string): Promise<{ ok: true; data: EventRecapData } | { ok: false; error: string }> {
  try {
    const res = await browserFetch(eventsPaths.workspace(eventId, 'recap'), { headers: authHeadersJson() })
    const body = (await res.json().catch(() => ({}))) as Partial<EventRecapResponse> & { error?: string }
    if (!res.ok) return { ok: false, error: body.error ?? 'No se pudo cargar el cierre' }
    return { ok: true, data: mapEventRecap(body as EventRecapResponse) }
  } catch {
    return { ok: false, error: 'No se pudo conectar con el servidor. Revisá tu conexión.' }
  }
}
