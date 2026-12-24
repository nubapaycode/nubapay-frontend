/**
 * Qué ofrece el evento, y por eso qué miden las columnas de la noche:
 *  - catalog: consumiciones; las columnas son lo vendido por hora.
 *  - tickets, parking, accreditation: la venta o el registro pasa antes; en el evento pasa el ingreso, así que
 *    las columnas son los ingresos por hora (personas o vehículos).
 */
export type RecapKind = 'catalog' | 'tickets' | 'parking' | 'accreditation'

/** Lo que se vende (o registra) con un QR que se escanea al entrar. */
export type RecapAttendance = {
  /** Vendidas, reservadas o registradas (sin bajas). */
  sold: number
  /** Cupo total; null si no tiene límite. */
  capacity: number | null
  checkedIn: number
}

/** Todo lo que muestra el cierre del evento. Sale del resumen del dashboard cuando el evento terminó. */
export type EventRecapData = {
  /** Sin dato, 'catalog'. Un evento con consumiciones y entradas es 'catalog': las columnas siguen siendo la venta. */
  kind?: RecapKind
  event: {
    name: string
    venue?: string | null
    /** ISO de la apertura. */
    startsAt: string
    /** Portada del evento: va chica junto al nombre en la pantalla y en las tarjetas para compartir. */
    coverUrl?: string | null
  }
  /** Todo lo recaudado, preventa incluida. */
  totalRevenue: number
  /** Todos los pedidos, preventa incluida. */
  orderCount: number
  deliveredOrders: number
  /**
   * Lo que se vendió antes de abrir las puertas (antes de `startsAt`), día por día. No entra en `hours`:
   * mezclado con la noche aplastaría las columnas y la hora pico dejaría de decir algo.
   */
  presale?: EventRecapPresale | null
  /** Una franja por hora con venta, de la apertura al cierre. En eventos de varios días, solo las horas abiertas. */
  hours: EventRecapHour[]
  /**
   * Ranking del podio, de más a menos: productos (catalog), tipos de entrada (tickets), tipos de vehículo
   * (parking) o empresas con más acreditados (accreditation). `revenue` en 0 si no hubo plata.
   */
  topProducts: { name: string; quantity: number; revenue: number; /** Foto del producto, si está cargada. */ imageUrl?: string | null }[]
  /** Evento anterior del organizador a la misma altura; null si es el primero. */
  comparison: { eventName: string; totalRevenue: number; orderCount: number } | null
  /** Solo si el evento vendió entradas. */
  tickets: RecapAttendance | null
  /** Solo si el evento vendió lugares de parking. */
  parking?: RecapAttendance | null
  /** Solo en acreditaciones: `sold` son los registrados. */
  accreditation?: RecapAttendance | null
}

export type EventRecapPresale = {
  revenue: number
  orders: number
  /** "2026-12-18", en orden. */
  days: { date: string; revenue: number; orders: number }[]
}

export type EventRecapHour = {
  /** "23:00" */
  start: string
  /**
   * Jornada a la que pertenece la hora, "2026-12-20". Solo hace falta en eventos de varios días; la venta
   * de la madrugada cuenta para la jornada que empezó la noche anterior.
   */
  day?: string
  revenue: number
  orders: number
  /** Lo que vendió el evento anterior en la misma hora de su noche. */
  prevRevenue?: number
  /** Escaneos de ingreso en esa hora (personas o vehículos). Es lo que miden las columnas fuera de catalog. */
  checkIns?: number
}

export type RecapChapterId = 'intro' | 'revenue' | 'presale' | 'orders' | 'peak' | 'products' | 'tickets' | 'parking' | 'tips' | 'final'
