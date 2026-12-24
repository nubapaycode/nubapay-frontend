import type { EventRecapData, EventRecapHour, EventRecapPresale } from './types'

/** Fotos de producto de prueba: las mismas que usa el mock del proyecto (mocks/data.ts). La limonada queda sin foto a propósito. */
const PHOTO = 'https://images.unsplash.com/'

/** Noche de prueba para ver el cierre sin backend (página /cierre-del-evento, solo en desarrollo, y modo mock). */
const HOURS: EventRecapHour[] = [
  { start: '21:00', revenue: 618_400, orders: 74, prevRevenue: 540_200 },
  { start: '22:00', revenue: 1_482_900, orders: 176, prevRevenue: 1_301_000 },
  { start: '23:00', revenue: 2_861_300, orders: 331, prevRevenue: 2_598_500 },
  { start: '00:00', revenue: 3_540_700, orders: 402, prevRevenue: 3_352_800 },
  { start: '01:00', revenue: 3_912_000, orders: 418, prevRevenue: 3_604_100 },
  { start: '02:00', revenue: 2_968_600, orders: 352, prevRevenue: 2_801_900 },
  { start: '03:00', revenue: 1_838_200, orders: 236, prevRevenue: 1_948_300 },
  { start: '04:00', revenue: 1_240_200, orders: 151, prevRevenue: 948_700 },
]

const sum = (pick: (h: EventRecapHour) => number) => HOURS.reduce((acc, h) => acc + pick(h), 0)

export const RECAP_DEMO: EventRecapData = {
  event: {
    name: 'Fiesta Solsticio',
    venue: 'Galpón Norte',
    startsAt: '2026-12-20T21:00:00-03:00',
    coverUrl: '/images/landia2.jpeg',
  },
  totalRevenue: sum(h => h.revenue),
  orderCount: sum(h => h.orders),
  deliveredOrders: sum(h => h.orders) - 44,
  hours: HOURS,
  topProducts: [
    { name: 'Fernet con cola', quantity: 1204, revenue: 4_214_000, imageUrl: `${PHOTO}photo-1536935338788-846bb9981813?w=400&q=80` },
    { name: 'Cerveza tirada', quantity: 986, revenue: 2_760_800, imageUrl: `${PHOTO}photo-1535958636474-b021ee887b13?w=400&q=80` },
    { name: 'Agua sin gas', quantity: 612, revenue: 918_000, imageUrl: `${PHOTO}photo-1548839140-29a749e1cf4d?w=400&q=80` },
  ],
  comparison: { eventName: 'Noche de Primavera', totalRevenue: sum(h => h.prevRevenue ?? 0), orderCount: 1968 },
  tickets: { sold: 1932, capacity: 2000, checkedIn: 1874 },
}

/** Primer evento del organizador: sin comparación ni entradas, con el pico temprano. */
const FIRST_HOURS: EventRecapHour[] = [
  { start: '20:00', revenue: 1_910_000, orders: 236 },
  { start: '21:00', revenue: 2_480_500, orders: 301 },
  { start: '22:00', revenue: 1_650_300, orders: 198 },
  { start: '23:00', revenue: 1_120_800, orders: 141 },
  { start: '00:00', revenue: 690_400, orders: 88 },
]

export const RECAP_DEMO_FIRST: EventRecapData = {
  event: { name: 'Feria del Patio', venue: 'Plaza Central', startsAt: '2026-12-13T20:00:00-03:00' },
  totalRevenue: FIRST_HOURS.reduce((a, h) => a + h.revenue, 0),
  orderCount: FIRST_HOURS.reduce((a, h) => a + h.orders, 0),
  deliveredOrders: FIRST_HOURS.reduce((a, h) => a + h.orders, 0) - 61,
  hours: FIRST_HOURS,
  topProducts: [
    { name: 'Choripán', quantity: 512, revenue: 2_048_000, imageUrl: `${PHOTO}photo-1558618666-fcd25c85cd64?w=400&q=80` },
    { name: 'Limonada', quantity: 401, revenue: 1_002_500 },
  ],
  comparison: null,
  tickets: null,
}

/** Evento con pocos pedidos: no alcanza para armar el cierre. */
export const RECAP_DEMO_FEW: EventRecapData = {
  ...RECAP_DEMO_FIRST,
  event: { name: 'Prueba de barra', startsAt: '2026-12-02T19:00:00-03:00' },
  totalRevenue: 84_000,
  orderCount: 12,
  deliveredOrders: 12,
  hours: [{ start: '19:00', revenue: 84_000, orders: 12 }],
  topProducts: [{ name: 'Gaseosa', quantity: 12, revenue: 84_000 }],
}

/** La misma noche con preventa desde dos días antes: entra en su capítulo y no en las columnas. */
const PRESALE: EventRecapPresale = {
  revenue: 1_284_600 + 2_105_500 + 1_618_200,
  orders: 148 + 236 + 187,
  days: [
    { date: '2026-12-18', revenue: 1_284_600, orders: 148 },
    { date: '2026-12-19', revenue: 2_105_500, orders: 236 },
    { date: '2026-12-20', revenue: 1_618_200, orders: 187 },
  ],
}

export const RECAP_DEMO_PRESALE: EventRecapData = {
  ...RECAP_DEMO,
  totalRevenue: RECAP_DEMO.totalRevenue + PRESALE.revenue,
  orderCount: RECAP_DEMO.orderCount + PRESALE.orders,
  deliveredOrders: RECAP_DEMO.deliveredOrders + PRESALE.orders - 9,
  presale: PRESALE,
}

/** Festival de tres jornadas, con las horas de cada día y una semana de preventa. */
const FESTIVAL_DAYS: { day: string; from: number; hours: number; scale: number }[] = [
  { day: '2026-12-18', from: 18, hours: 7, scale: 0.7 },
  { day: '2026-12-19', from: 16, hours: 10, scale: 1 },
  { day: '2026-12-20', from: 16, hours: 8, scale: 0.82 },
]

const FESTIVAL_HOURS: EventRecapHour[] = FESTIVAL_DAYS.flatMap(({ day, from, hours, scale }) =>
  Array.from({ length: hours }, (_, i) => {
    /* Curva de cada jornada: sube hasta los dos tercios y cae; el ruido es fijo para que la demo no cambie */
    const t = i / Math.max(1, hours - 1)
    const shape = Math.sin(Math.PI * Math.min(1, t * 0.75 + 0.12)) ** 1.6
    const wobble = 1 + 0.08 * Math.sin(i * 2.3 + from)
    const revenue = Math.round((380_000 + 1_900_000 * shape) * scale * wobble / 100) * 100
    return { day, start: `${String((from + i) % 24).padStart(2, '0')}:00`, revenue, orders: Math.round(revenue / 7_400) }
  }),
)

const FESTIVAL_PRESALE: EventRecapPresale = (() => {
  const days = [
    { date: '2026-12-12', revenue: 3_640_000, orders: 436 },
    { date: '2026-12-13', revenue: 1_215_300, orders: 148 },
    { date: '2026-12-14', revenue: 860_400, orders: 103 },
    { date: '2026-12-15', revenue: 1_102_800, orders: 131 },
    { date: '2026-12-16', revenue: 1_560_200, orders: 187 },
    { date: '2026-12-17', revenue: 3_480_900, orders: 409 },
  ]
  return { days, revenue: days.reduce((a, d) => a + d.revenue, 0), orders: days.reduce((a, d) => a + d.orders, 0) }
})()

const festivalRevenue = FESTIVAL_HOURS.reduce((a, h) => a + h.revenue, 0) + FESTIVAL_PRESALE.revenue
const festivalOrders = FESTIVAL_HOURS.reduce((a, h) => a + h.orders, 0) + FESTIVAL_PRESALE.orders

export const RECAP_DEMO_FESTIVAL: EventRecapData = {
  event: { name: 'Festival Río Abierto', venue: 'Costanera Sur', startsAt: '2026-12-18T18:00:00-03:00', coverUrl: '/images/landia1.jpeg' },
  totalRevenue: festivalRevenue,
  orderCount: festivalOrders,
  deliveredOrders: festivalOrders - 140,
  presale: FESTIVAL_PRESALE,
  hours: FESTIVAL_HOURS,
  topProducts: [
    { name: 'Cerveza tirada', quantity: 3820, revenue: 10_696_000, imageUrl: `${PHOTO}photo-1535958636474-b021ee887b13?w=400&q=80` },
    { name: 'Hamburguesa clásica', quantity: 1640, revenue: 9_840_000, imageUrl: `${PHOTO}photo-1568901346375-23c9450c58cd?w=400&q=80` },
    { name: 'Agua sin gas', quantity: 2210, revenue: 3_315_000, imageUrl: `${PHOTO}photo-1548839140-29a749e1cf4d?w=400&q=80` },
  ],
  comparison: null,
  tickets: { sold: 9_420, capacity: 10_000, checkedIn: 8_960 },
}

/** Arma horas de ingreso con una curva fija (la demo no cambia entre recargas). */
function arrivalHours(from: number, count: number, total: number, peakAt: number, door = 0, day?: string): EventRecapHour[] {
  const weights = Array.from({ length: count }, (_, i) => {
    const t = i / Math.max(1, count - 1)
    return Math.exp(-((t - peakAt) ** 2) / 0.045) + 0.06 + 0.03 * Math.sin(i * 1.7 + from)
  })
  const sum = weights.reduce((a, b) => a + b, 0)
  return weights.map((w, i) => {
    const checkIns = Math.round((w / sum) * total)
    return {
      ...(day ? { day } : {}),
      start: `${String((from + i) % 24).padStart(2, '0')}:00`,
      checkIns,
      orders: 0,
      /* Venta en puerta: sigue al ingreso */
      revenue: Math.round((door * w) / sum / 100) * 100,
    }
  })
}

const sumDays = (days: { date: string; revenue: number; orders: number }[]): EventRecapPresale => ({
  days,
  revenue: days.reduce((a, d) => a + d.revenue, 0),
  orders: days.reduce((a, d) => a + d.orders, 0),
})

/** Solo entradas: la venta pasa los días anteriores; en la noche, el ingreso. */
const TICKET_HOURS = arrivalHours(22, 7, 1093, 0.3, 1_450_000)
const TICKET_PRESALE = sumDays([
  { date: '2026-12-11', revenue: 3_150_000, orders: 210 },
  { date: '2026-12-14', revenue: 1_890_000, orders: 126 },
  { date: '2026-12-16', revenue: 2_520_000, orders: 168 },
  { date: '2026-12-17', revenue: 3_780_000, orders: 252 },
  { date: '2026-12-18', revenue: 4_860_000, orders: 324 },
])

export const RECAP_DEMO_TICKETS: EventRecapData = {
  kind: 'tickets',
  event: { name: 'Noche Indie', venue: 'Club Sur', startsAt: '2026-12-19T22:00:00-03:00', coverUrl: '/images/landia2.jpeg' },
  totalRevenue: TICKET_PRESALE.revenue + TICKET_HOURS.reduce((a, h) => a + h.revenue, 0),
  orderCount: 1180,
  deliveredOrders: 1093,
  presale: TICKET_PRESALE,
  hours: TICKET_HOURS,
  topProducts: [
    { name: 'General', quantity: 840, revenue: 11_760_000 },
    { name: 'Anticipada', quantity: 260, revenue: 2_600_000 },
    { name: 'VIP', quantity: 80, revenue: 1_840_000 },
  ],
  comparison: null,
  tickets: { sold: 1180, capacity: 1200, checkedIn: 1093 },
}

/** Solo parking: reservas antes, vehículos que llegan en el día. */
const PARKING_HOURS = arrivalHours(15, 7, 431, 0.62, 640_000)
const PARKING_PRESALE = sumDays([
  { date: '2026-12-16', revenue: 1_100_000, orders: 88 },
  { date: '2026-12-17', revenue: 1_650_000, orders: 132 },
  { date: '2026-12-18', revenue: 1_412_500, orders: 113 },
  { date: '2026-12-19', revenue: 1_712_500, orders: 137 },
])

export const RECAP_DEMO_PARKING: EventRecapData = {
  kind: 'parking',
  event: { name: 'Final del torneo', venue: 'Estacionamiento Centenario', startsAt: '2026-12-20T15:00:00-03:00' },
  totalRevenue: PARKING_PRESALE.revenue + PARKING_HOURS.reduce((a, h) => a + h.revenue, 0),
  orderCount: 470,
  deliveredOrders: 431,
  presale: PARKING_PRESALE,
  hours: PARKING_HOURS,
  topProducts: [
    { name: 'Auto', quantity: 352, revenue: 4_400_000 },
    { name: 'Moto', quantity: 88, revenue: 616_000 },
    { name: 'Camioneta', quantity: 30, revenue: 525_000 },
  ],
  comparison: null,
  tickets: null,
  parking: { sold: 470, capacity: 520, checkedIn: 431 },
}

/** Acreditaciones: sin plata; registros antes y asistencia en dos jornadas. */
const ACC_HOURS = [
  ...arrivalHours(9, 9, 612, 0.08, 0, '2026-12-17'),
  ...arrivalHours(9, 9, 406, 0.1, 0, '2026-12-18'),
]
const ACC_PRESALE = sumDays(
  [
    ['2026-12-03', 96], ['2026-12-05', 64], ['2026-12-08', 120], ['2026-12-10', 88], ['2026-12-12', 140],
    ['2026-12-14', 210], ['2026-12-15', 176], ['2026-12-16', 254],
  ].map(([date, orders]) => ({ date: date as string, revenue: 0, orders: orders as number })),
)

export const RECAP_DEMO_ACCREDITATION: EventRecapData = {
  kind: 'accreditation',
  event: { name: 'Jornadas de Innovación', venue: 'Centro de Convenciones', startsAt: '2026-12-17T09:00:00-03:00' },
  totalRevenue: 0,
  orderCount: 1240,
  deliveredOrders: 1018,
  presale: ACC_PRESALE,
  hours: ACC_HOURS,
  topProducts: [
    { name: 'Grupo Andes', quantity: 64, revenue: 0 },
    { name: 'Cooperativa del Sur', quantity: 41, revenue: 0 },
    { name: 'Estudio Lumen', quantity: 33, revenue: 0 },
  ],
  comparison: null,
  tickets: null,
  accreditation: { sold: 1240, capacity: 1500, checkedIn: 1018 },
}

/** Consumiciones, entradas y parking juntos: las columnas siguen siendo la venta; el parking es el segundo aro. */
export const RECAP_DEMO_FULL: EventRecapData = {
  ...RECAP_DEMO,
  parking: { sold: 312, capacity: 340, checkedIn: 288 },
}
