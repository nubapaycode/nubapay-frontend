/*
 * Lo que cambia según qué ofrece el evento (consumiciones, entradas, parking o acreditaciones): qué miden las
 * columnas, qué aro va en el piso y cómo se nombra cada cosa. La escena es la misma para todos.
 */
import type { EventRecapData, EventRecapHour, RecapAttendance, RecapKind } from './types'

export function kindOf(data: EventRecapData): RecapKind {
  return data.kind ?? 'catalog'
}

/** Fuera de catalog lo que pasa en el evento es el ingreso: las columnas son escaneos, no ventas. */
export function measuresArrivals(data: EventRecapData): boolean {
  return kindOf(data) !== 'catalog'
}

/** Lo que mide la columna de cada hora. */
export function hourValue(data: EventRecapData, h: EventRecapHour): number {
  return measuresArrivals(data) ? (h.checkIns ?? 0) : h.revenue
}

/** Cuántos puntos van sobre cada hora: pedidos en catalog, personas o vehículos que entraron en el resto. */
export function hourCount(data: EventRecapData, h: EventRecapHour): number {
  return measuresArrivals(data) ? (h.checkIns ?? 0) : h.orders
}

/** El aro principal del piso: entradas, parking o acreditados según el tipo de evento. */
export function primaryAttendance(data: EventRecapData): RecapAttendance | null {
  const k = kindOf(data)
  const a = k === 'parking' ? data.parking : k === 'accreditation' ? data.accreditation : data.tickets
  return a && a.sold > 0 ? a : null
}

/** Segundo aro: el parking de un evento que además vende consumiciones o entradas. */
export function secondaryAttendance(data: EventRecapData): RecapAttendance | null {
  const k = kindOf(data)
  return (k === 'catalog' || k === 'tickets') && data.parking && data.parking.sold > 0 ? data.parking : null
}

/** Volumen para decidir si hay cierre: pedidos en catalog; vendidos o registrados en el resto. */
export function recapVolume(data: EventRecapData): number {
  return measuresArrivals(data) ? (primaryAttendance(data)?.sold ?? 0) : data.orderCount
}

type Vocab = {
  /** Plural de lo que es cada punto. */
  units: string
  unit: string
  /** Sujeto para frases: "La gente", "Los vehículos". */
  subject: string
  /** "lo vendido", "los ingresos": de qué es el porcentaje de una hora. */
  nightOf: string
  /** Lo que se vendió o registró: "entradas vendidas", "reservas", "registrados". */
  sold: string
  /** Título del capítulo del aro principal y de la tarjeta final. */
  arrived: string
  presaleLabel: string
  rankingLabel: string
  rankingEyebrow: string
  /** "vendidos", "reservas", "acreditados". */
  rankingQty: string
  peakLabel: string
}

const VOCAB: Record<RecapKind, Vocab> = {
  catalog: {
    units: 'pedidos', unit: 'pedido', subject: 'La gente', nightOf: 'la noche', sold: 'entradas vendidas', arrived: 'Entradas',
    presaleLabel: 'Preventa', rankingLabel: 'Productos', rankingEyebrow: 'Producto estrella', rankingQty: 'vendidos', peakLabel: 'Hora pico',
  },
  tickets: {
    units: 'personas', unit: 'persona', subject: 'La gente', nightOf: 'los ingresos', sold: 'entradas vendidas', arrived: 'Ingresaron',
    presaleLabel: 'Venta', rankingLabel: 'Entradas', rankingEyebrow: 'La entrada más vendida', rankingQty: 'vendidas', peakLabel: 'Hora de más ingresos',
  },
  parking: {
    units: 'vehículos', unit: 'vehículo', subject: 'Los vehículos', nightOf: 'los ingresos', sold: 'reservas', arrived: 'Llegaron',
    presaleLabel: 'Reservas', rankingLabel: 'Vehículos', rankingEyebrow: 'El vehículo que más vino', rankingQty: 'reservas', peakLabel: 'Hora de más ingresos',
  },
  accreditation: {
    units: 'personas', unit: 'persona', subject: 'La gente', nightOf: 'los ingresos', sold: 'registrados', arrived: 'Asistieron',
    presaleLabel: 'Registros', rankingLabel: 'Empresas', rankingEyebrow: 'La empresa con más acreditados', rankingQty: 'acreditados', peakLabel: 'Hora de más ingresos',
  },
}

export function vocab(data: EventRecapData): Vocab {
  return VOCAB[kindOf(data)]
}
