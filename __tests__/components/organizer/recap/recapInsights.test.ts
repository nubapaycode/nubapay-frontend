import {
  RECAP_DEMO,
  RECAP_DEMO_ACCREDITATION,
  RECAP_DEMO_FESTIVAL,
  RECAP_DEMO_FEW,
  RECAP_DEMO_FIRST,
  RECAP_DEMO_FULL,
  RECAP_DEMO_PARKING,
  RECAP_DEMO_PRESALE,
  RECAP_DEMO_TICKETS,
} from '@/components/organizer/recap/recapDemo'
import {
  endOf,
  hourRange,
  hoursBeaten,
  isMultiDay,
  isRecapEligible,
  nextTimeTips,
  nightPersona,
  peakIndex,
  peakShiftHours,
  presaleShare,
  readableAccent,
  recapChapters,
  revenueDelta,
  secondsPerOrderAtPeak,
  showComparison,
  showDelivered,
} from '@/components/organizer/recap/recapInsights'
import type { EventRecapData, EventRecapHour } from '@/components/organizer/recap/types'

const night = (hours: EventRecapHour[], extra: Partial<EventRecapData> = {}): EventRecapData => ({
  event: { name: 'Prueba', startsAt: '2026-12-20T21:00:00-03:00' },
  totalRevenue: hours.reduce((a, h) => a + h.revenue, 0),
  orderCount: hours.reduce((a, h) => a + h.orders, 0),
  deliveredOrders: hours.reduce((a, h) => a + h.orders, 0),
  hours,
  topProducts: [],
  comparison: null,
  tickets: null,
  ...extra,
})

const h = (start: string, revenue: number, orders = 50, prevRevenue?: number): EventRecapHour => ({ start, revenue, orders, prevRevenue })

describe('recapInsights', () => {
  it('encuentra la hora pico y su cierre, también pasando la medianoche', () => {
    expect(peakIndex(RECAP_DEMO)).toBe(4)
    expect(endOf('23:00')).toBe('00:00')
    expect(endOf('01:30')).toBe('02:30')
  })

  it('no arma cierre con pocos pedidos', () => {
    expect(isRecapEligible(RECAP_DEMO)).toBe(true)
    expect(isRecapEligible(RECAP_DEMO_FEW)).toBe(false)
  })

  it('saca los capítulos sin datos', () => {
    expect(recapChapters(RECAP_DEMO)).toEqual(['intro', 'revenue', 'orders', 'peak', 'products', 'tickets', 'tips', 'final'])
    expect(recapChapters(RECAP_DEMO_FIRST)).not.toContain('tickets')
    expect(recapChapters(night([h('21:00', 100), h('22:00', 200)]))).not.toContain('products')
  })

  it('muestra la comparación solo si salió a favor', () => {
    const better = night([h('21:00', 120, 50, 100)], { comparison: { eventName: 'Antes', totalRevenue: 100, orderCount: 40 } })
    const worse = night([h('21:00', 80, 50, 100)], { comparison: { eventName: 'Antes', totalRevenue: 100, orderCount: 40 } })
    expect(revenueDelta(better)).toBeCloseTo(0.2)
    expect(showComparison(better)).toBe(true)
    expect(showComparison(worse)).toBe(false)
    expect(showComparison(RECAP_DEMO_FIRST)).toBe(false)
  })

  it('destaca los entregados solo desde el 90%', () => {
    expect(showDelivered(night([h('21:00', 100, 100)], { deliveredOrders: 95 }))).toBe(true)
    expect(showDelivered(night([h('21:00', 100, 100)], { deliveredOrders: 80 }))).toBe(false)
  })

  it('le pone personalidad a la noche según la forma de la curva', () => {
    expect(nightPersona(RECAP_DEMO)?.title).toBe('Noche de manual')
    expect(nightPersona(RECAP_DEMO_FIRST)?.title).toBe('Arranque a fondo')
    expect(nightPersona(night([h('21:00', 100), h('22:00', 110), h('23:00', 105)]))?.title).toBe('Noche pareja')
    expect(nightPersona(night([h('21:00', 50), h('22:00', 100), h('23:00', 400)]))?.title).toBe('De menor a mayor')
    expect(nightPersona(night([h('21:00', 50), h('22:00', 100)]))).toBeNull()
  })

  it('calcula los datos que sorprenden', () => {
    expect(hoursBeaten(RECAP_DEMO)).toEqual({ won: 7, of: 8 })
    expect(secondsPerOrderAtPeak(RECAP_DEMO)).toBe(9)
    expect(secondsPerOrderAtPeak(night([h('21:00', 100, 10)]))).toBeNull()
    expect(peakShiftHours(RECAP_DEMO)).toBe(0)
    expect(peakShiftHours(RECAP_DEMO_FIRST)).toBeNull()
  })

  it('arma hasta tres recomendaciones atadas a números de la noche', () => {
    const tips = nextTimeTips(RECAP_DEMO)
    expect(tips).toHaveLength(3)
    expect(tips[0]).toBe('Reforzá la barra desde las 00:00: a las 01:00 se vendió un 10% más que la hora anterior.')
    expect(tips[1]).toContain('Entre las 03:00 y las 04:00 se vendió un 6% menos que en Noche de Primavera')
    expect(tips[2]).toContain('Asegurá stock de Fernet con cola: fue el 23% de lo recaudado.')
  })

  it('recomienda abrir listo cuando el pico fue la primera hora', () => {
    expect(nextTimeTips(RECAP_DEMO_FIRST)[0]).toContain('Reforzá la barra desde las 20:00')
    const early = night([h('21:00', 500), h('22:00', 100), h('23:00', 50)])
    expect(nextTimeTips(early)[0]).toBe('Tené todo listo desde la apertura: la primera hora fue la que más vendió.')
  })

  it('aclara los colores de marca muy oscuros y usa el lima si no hay color', () => {
    expect(readableAccent(null)).toBe('#c6ff00')
    expect(readableAccent('nope')).toBe('#c6ff00')
    expect(readableAccent('#c6ff00')).toBe('#c6ff00')
    const navy = readableAccent('#0a1f5c')
    expect(navy).not.toBe('#0a1f5c')
    expect(navy).toMatch(/^#[0-9a-f]{6}$/)
  })
})

describe('preventa y eventos de varios días', () => {
  it('la preventa tiene capítulo propio y no cambia la forma de la noche', () => {
    expect(recapChapters(RECAP_DEMO_PRESALE)).toContain('presale')
    expect(recapChapters(RECAP_DEMO)).not.toContain('presale')
    expect(nightPersona(RECAP_DEMO_PRESALE)).toEqual(nightPersona(RECAP_DEMO))
    expect(presaleShare(RECAP_DEMO_PRESALE)).toBeCloseTo(5_008_300 / (18_462_300 + 5_008_300))
  })

  it('una preventa que no pesa no tiene capítulo', () => {
    const tiny = { ...RECAP_DEMO, presale: { revenue: 100_000, orders: 10, days: [{ date: '2026-12-19', revenue: 100_000, orders: 10 }] } }
    expect(recapChapters(tiny)).not.toContain('presale')
  })

  it('en varias jornadas las horas llevan el día y no se compara el corrimiento del pico', () => {
    const d = RECAP_DEMO_FESTIVAL
    expect(isMultiDay(d)).toBe(true)
    expect(isMultiDay(RECAP_DEMO)).toBe(false)
    const peak = d.hours[peakIndex(d)]
    expect(hourRange(d, peak)).toMatch(/^\d\d:00 a \d\d:00 del (viernes|sábado|domingo)$/)
    expect(peakShiftHours(d)).toBeNull()
    expect(nightPersona(d)?.title).toBe('Sábado a pleno')
  })

  it('las recomendaciones nombran el día y suman la de la preventa', () => {
    const tips = nextTimeTips(RECAP_DEMO_FESTIVAL)
    expect(tips.some(t => t.includes('La preventa trajo el'))).toBe(true)
    expect(tips.join(' ')).not.toMatch(/las \d\d:00:/)
  })
})

describe('según qué ofrece el evento', () => {
  it('solo consumiciones: sin entradas no hay capítulo de entradas', () => {
    expect(recapChapters(RECAP_DEMO_FIRST)).not.toContain('tickets')
    expect(recapChapters(RECAP_DEMO_FIRST)).not.toContain('parking')
  })

  it('solo entradas: la noche son los ingresos y la venta va antes', () => {
    const d = RECAP_DEMO_TICKETS
    expect(recapChapters(d)).toEqual(['intro', 'presale', 'orders', 'peak', 'products', 'tips', 'final'])
    expect(nightPersona(d)?.title).toBe('Llegaron temprano')
    expect(showComparison({ ...d, comparison: { eventName: 'X', totalRevenue: 1, orderCount: 1 } })).toBe(false)
    const tips = nextTimeTips(d)
    expect(tips.some(t => /No vino el 7% de quienes tenían entrada/.test(t))).toBe(true)
    expect(tips.join(' ')).not.toMatch(/barra|stock/)
  })

  it('parking: habla de vehículos y reservas', () => {
    const d = RECAP_DEMO_PARKING
    expect(recapChapters(d)).toContain('orders')
    expect(nightPersona(d)?.description).toMatch(/vehículos/i)
    expect(nextTimeTips(d).join(' ')).toMatch(/reservas no llegó/)
  })

  it('acreditaciones: sin plata se arma igual, con registros y asistencia', () => {
    const d = RECAP_DEMO_ACCREDITATION
    expect(isRecapEligible(d)).toBe(true)
    expect(recapChapters(d)).not.toContain('revenue')
    expect(recapChapters(d)).toContain('presale')
    expect(presaleShare(d)).toBeCloseTo(1148 / 1240)
    const tips = nextTimeTips(d)
    expect(tips.some(t => /No vino el 18% de los registrados/.test(t))).toBe(true)
    expect(tips.join(' ')).not.toMatch(/\$/)
  })

  it('consumiciones con parking: el parking es un capítulo y un aro más', () => {
    expect(recapChapters(RECAP_DEMO_FULL)).toEqual(expect.arrayContaining(['tickets', 'parking']))
  })
})
