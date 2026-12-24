import { fetchEventRecap, mapEventRecap, type EventRecapResponse } from '@/lib/eventRecap'
import { browserFetch } from '@/lib/browserFetch'

jest.mock('@/lib/browserFetch', () => ({ browserFetch: jest.fn() }))

const api: EventRecapResponse = {
  kind: 'tickets',
  event: { name: 'Noche', venue: null, starts_at: '2026-12-20T01:00:00+00:00', cover_url: null },
  total_revenue: 1000,
  order_count: 30,
  delivered_orders: 28,
  presale: { revenue: 900, orders: 25, days: [{ date: '2026-12-18', revenue: 900, orders: 25 }] },
  hours: [
    { day: '2026-12-19', start: '22:00', revenue: 100, orders: 2, check_ins: 12, prev_revenue: 50 },
    { day: '2026-12-19', start: '23:00', revenue: 0, orders: 0, check_ins: 16 },
  ],
  top_products: [{ name: 'General', quantity: 30, revenue: 1000, image_url: null }],
  comparison: { event_name: 'Anterior', total_revenue: 800, order_count: 20 },
  tickets: { sold: 30, capacity: 40, checked_in: 28 },
  parking: null,
  accreditation: null,
}

describe('mapEventRecap', () => {
  it('pasa la respuesta del backend al formato del cierre', () => {
    const d = mapEventRecap(api)
    expect(d.kind).toBe('tickets')
    expect(d.event).toEqual({ name: 'Noche', venue: null, startsAt: '2026-12-20T01:00:00+00:00', coverUrl: null })
    expect(d.hours[0]).toEqual({ start: '22:00', day: '2026-12-19', revenue: 100, orders: 2, checkIns: 12, prevRevenue: 50 })
    expect(d.hours[1]).not.toHaveProperty('prevRevenue')
    expect(d.topProducts[0]).toEqual({ name: 'General', quantity: 30, revenue: 1000, imageUrl: null })
    expect(d.comparison).toEqual({ eventName: 'Anterior', totalRevenue: 800, orderCount: 20 })
    expect(d.tickets).toEqual({ sold: 30, capacity: 40, checkedIn: 28 })
    expect(d.parking).toBeNull()
  })

  it('sin fecha de inicio usa la primera hora con movimiento', () => {
    const d = mapEventRecap({ ...api, event: { ...api.event, starts_at: null } })
    expect(d.event.startsAt).toBe('2026-12-19T22:00:00-03:00')
  })
})

describe('fetchEventRecap', () => {
  it('devuelve el error del backend', async () => {
    ;(browserFetch as jest.Mock).mockResolvedValue({ ok: false, json: async () => ({ error: 'No tenés permiso para esta acción' }) })
    expect(await fetchEventRecap('e1')).toEqual({ ok: false, error: 'No tenés permiso para esta acción' })
  })

  it('pide /recap del evento y mapea la respuesta', async () => {
    ;(browserFetch as jest.Mock).mockResolvedValue({ ok: true, json: async () => api })
    const r = await fetchEventRecap('e1')
    expect((browserFetch as jest.Mock).mock.calls[0][0]).toMatch(/\/events\/e1\/recap$/)
    expect(r.ok && r.data.totalRevenue).toBe(1000)
  })
})
