/*
 * Todo lo que el cierre deduce de los datos, sin UI: qué capítulos mostrar, la personalidad de la noche,
 * los datos que sorprenden y las recomendaciones para la próxima. Reglas de copy (de la investigación):
 *  - solo números de los que el organizador se enorgullece: lo malo no se destaca, se convierte en consejo;
 *  - un capítulo sin datos no aparece;
 *  - cada recomendación sale de un número de esta noche, nunca es genérica.
 * Qué mide cada cosa según el tipo de evento está en `recapKind`.
 */
import {
  hourCount,
  hourValue,
  kindOf,
  measuresArrivals,
  primaryAttendance,
  recapVolume,
  secondaryAttendance,
  vocab,
} from './recapKind'
import type { EventRecapData, EventRecapHour, RecapChapterId } from './types'

/** Debajo de esto no se arma el cierre: con tan poco volumen (pedidos, vendidas o registrados) no dice nada. */
export const MIN_ORDERS_FOR_RECAP = 20
const DEFAULT_ACCENT = '#c6ff00'

export function peakIndex(data: EventRecapData): number {
  let best = 0
  data.hours.forEach((h, i) => { if (hourValue(data, h) > hourValue(data, data.hours[best])) best = i })
  return best
}

/** Suma de lo que miden las columnas (venta o ingresos con las puertas abiertas): base de "el X% de la noche". */
export function nightTotal(data: EventRecapData): number {
  return data.hours.reduce((acc, h) => acc + hourValue(data, h), 0)
}

/** Jornadas distintas del evento, en orden. Un evento de una noche tiene una sola. */
export function eventDays(data: EventRecapData): string[] {
  const out: string[] = []
  for (const h of data.hours) if (h.day && !out.includes(h.day)) out.push(h.day)
  return out
}

export function isMultiDay(data: EventRecapData): boolean {
  return eventDays(data).length > 1
}

/** "sábado" para "2026-12-19". Las fechas son de calendario, sin zona horaria. */
export function weekdayOf(date: string, style: 'long' | 'short' = 'long'): string {
  const w = new Intl.DateTimeFormat('es-AR', { weekday: style, timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`))
  return w.replace('.', '')
}

/** "01:00", o "01:00 del sábado" si el evento duró más de un día. */
export function hourAt(data: EventRecapData, h: EventRecapHour, end = false): string {
  const t = end ? endOf(h.start) : h.start
  return isMultiDay(data) && h.day ? `${t} del ${weekdayOf(h.day)}` : t
}

/** "01:00 a 02:00", con la jornada al final si el evento duró más de un día. */
export function hourRange(data: EventRecapData, h: EventRecapHour): string {
  const r = `${h.start} a ${endOf(h.start)}`
  return isMultiDay(data) && h.day ? `${r} del ${weekdayOf(h.day)}` : r
}

/** Parte de lo recaudado que llegó por preventa (0 a 1). */
export function presaleShare(data: EventRecapData): number {
  const p = data.presale
  if (!p) return 0
  /* Sin plata (acreditaciones) la parte es de los registros */
  if (data.totalRevenue > 0) return p.revenue / data.totalRevenue
  const total = recapVolume(data)
  return total > 0 ? p.orders / total : 0
}

/** La preventa tiene capítulo si pesó algo: con menos del 3% es ruido. */
export function showPresale(data: EventRecapData): boolean {
  return !!data.presale && data.presale.days.length > 0 && presaleShare(data) >= 0.03
}

export function endOf(start: string): string {
  const [h, m] = start.split(':').map(Number)
  return `${String((h + 1) % 24).padStart(2, '0')}:${String(m || 0).padStart(2, '0')}`
}

export function isRecapEligible(data: EventRecapData): boolean {
  return recapVolume(data) >= MIN_ORDERS_FOR_RECAP && data.hours.length > 0
}

/** Cambio de lo recaudado contra el evento anterior (0.12 = +12%), o null si no hay con qué comparar. */
export function revenueDelta(data: EventRecapData): number | null {
  const c = data.comparison
  return c && c.totalRevenue > 0 ? (data.totalRevenue - c.totalRevenue) / c.totalRevenue : null
}

/** La comparación con el evento anterior se muestra solo si salió a favor. */
export function showComparison(data: EventRecapData): boolean {
  /* La comparación es de venta por hora: fuera de catalog las columnas son ingresos y no se comparan */
  if (measuresArrivals(data)) return false
  const d = revenueDelta(data)
  return d != null && d >= 0
}

/** "Entregados" solo se destaca si es un número para mostrar. */
export function showDelivered(data: EventRecapData): boolean {
  return data.orderCount > 0 && data.deliveredOrders / data.orderCount >= 0.9
}

export function recapChapters(data: EventRecapData): RecapChapterId[] {
  const out: RecapChapterId[] = ['intro']
  const hasPeak = data.hours.length >= 2 && data.hours.some(h => hourValue(data, h) > 0)
  if (!measuresArrivals(data)) {
    if (data.totalRevenue > 0) out.push('revenue')
    if (showPresale(data)) out.push('presale')
    if (data.orderCount > 0) out.push('orders')
    if (hasPeak) out.push('peak')
    if (data.topProducts.length > 0) out.push('products')
    if (primaryAttendance(data)) out.push('tickets')
  } else {
    /* Entradas, parking y acreditaciones: la venta (o el registro) día por día, después el ingreso */
    if (showPresale(data)) out.push('presale')
    if (primaryAttendance(data)) out.push('orders')
    if (hasPeak) out.push('peak')
    if (data.topProducts.length > 0) out.push('products')
  }
  if (secondaryAttendance(data)) out.push('parking')
  if (nextTimeTips(data).length > 0) out.push('tips')
  out.push('final')
  return out
}

export type NightPersona = { title: string; description: string }

/** Un segundo motivo para compartir que no depende de haber vendido mucho: la forma de la noche. */
export function nightPersona(data: EventRecapData): NightPersona | null {
  const n = data.hours.length
  const night = nightTotal(data)
  if (n < 3 || night <= 0) return null
  if (isMultiDay(data)) return daysPersona(data, night)
  const peak = hourValue(data, data.hours[peakIndex(data)])
  const mean = night / n
  const at = peakIndex(data) / (n - 1)
  if (measuresArrivals(data)) return arrivalsPersona(data, peak <= mean * 1.3 ? 'even' : at < 0.34 ? 'early' : at > 0.66 ? 'late' : 'middle')
  if (peak <= mean * 1.3) {
    return { title: 'Noche pareja', description: 'Ninguna hora se llevó todo: se vendió parejo de principio a fin.' }
  }
  if (at < 0.34) {
    return { title: 'Arranque a fondo', description: 'La gente llegó con ganas: lo mejor pasó en la primera parte de la noche.' }
  }
  if (at > 0.66) {
    return { title: 'De menor a mayor', description: 'La noche fue creciendo y terminó en su mejor momento.' }
  }
  return { title: 'Noche de manual', description: 'Subió, explotó a la mitad y bajó de a poco: la curva de una gran noche.' }
}

/** Con ingresos, la forma de la noche dice cómo llegó la gente (o los vehículos). */
function arrivalsPersona(data: EventRecapData, shape: 'even' | 'early' | 'late' | 'middle'): NightPersona {
  const v = vocab(data)
  const s = v.subject.toLowerCase()
  switch (shape) {
    case 'even':
      return { title: 'Llegada pareja', description: `${v.subject} fue llegando de a poco: ninguna hora se llevó todo.` }
    case 'early':
      return { title: 'Llegaron temprano', description: `${v.subject} no esperó: la mayoría entró en la primera parte.` }
    case 'late':
      return { title: 'A último momento', description: `Lo más fuerte del ingreso fue sobre el final: ${s} llegó tarde.` }
    case 'middle':
      return { title: 'Llegada de manual', description: `El ingreso subió, explotó a la mitad y se calmó: ${s} llegó a tiempo.` }
  }
}

/** En un evento de varios días la forma que importa es la de las jornadas, no la de una curva de una noche. */
function daysPersona(data: EventRecapData, night: number): NightPersona {
  const days = eventDays(data)
  const byDay = days.map(d => data.hours.filter(h => h.day === d).reduce((a, h) => a + hourValue(data, h), 0))
  const best = byDay.indexOf(Math.max(...byDay))
  if (byDay[best] <= (night / days.length) * 1.2) {
    return { title: 'Jornadas parejas', description: 'Ningún día se llevó todo: el público respondió de punta a punta.' }
  }
  const name = weekdayOf(days[best])
  const of = measuresArrivals(data) ? `de los ingresos del evento` : 'de lo que se vendió con las puertas abiertas'
  return {
    title: `${name[0].toUpperCase()}${name.slice(1)} a pleno`,
    description: `El ${name} se llevó el ${pct(byDay[best] / night)} ${of}.`,
  }
}

/** Horas que le ganaron al evento anterior, sobre las que tienen con qué comparar. */
export function hoursBeaten(data: EventRecapData): { won: number; of: number } | null {
  const compared = data.hours.filter(h => h.prevRevenue != null && h.prevRevenue > 0)
  if (!data.comparison || compared.length === 0) return null
  return { won: compared.filter(h => h.revenue > (h.prevRevenue ?? 0)).length, of: compared.length }
}

/** Cada cuántos segundos entró un pedido en la hora pico; null si fueron muy pocos para impresionar. */
export function secondsPerOrderAtPeak(data: EventRecapData): number | null {
  const peak = data.hours[peakIndex(data)]
  const count = peak ? hourCount(data, peak) : 0
  if (count < 30) return null
  return Math.max(1, Math.round(3600 / count))
}

/** Cuántas horas se movió el pico respecto del evento anterior (positivo = más tarde). */
export function peakShiftHours(data: EventRecapData): number | null {
  const withPrev = data.hours.map(h => h.prevRevenue ?? -1)
  /* Entre eventos de varios días "una hora antes" no se lee: puede ser otro día */
  if (isMultiDay(data) || measuresArrivals(data)) return null
  if (!data.comparison || withPrev.every(v => v <= 0)) return null
  const prevPeak = withPrev.indexOf(Math.max(...withPrev))
  return peakIndex(data) - prevPeak
}

const fmtMoney = (n: number) =>
  new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n)
const pct = (n: number) => `${Math.round(n * 100)}%`

/** Hasta tres recomendaciones, cada una atada a un número de esta noche. */
export function nextTimeTips(data: EventRecapData): string[] {
  if (measuresArrivals(data)) return arrivalTips(data)
  const tips: string[] = []
  const hours = data.hours
  const pi = peakIndex(data)
  const peak: EventRecapHour | undefined = hours[pi]

  if (peak && hours.length >= 2 && peak.revenue > 0) {
    if (pi === 0) {
      tips.push(isMultiDay(data) ? 'Tené todo listo desde la apertura: la primera hora del evento fue la que más vendió.' : 'Tené todo listo desde la apertura: la primera hora fue la que más vendió.')
    } else {
      const before = hours[pi - 1]
      const jump = before.revenue > 0 ? (peak.revenue - before.revenue) / before.revenue : 0
      if (jump >= 0.1) {
        tips.push(`Reforzá la barra desde las ${hourAt(data, before)}: a las ${hourAt(data, peak)} se vendió un ${pct(jump)} más que la hora anterior.`)
      }
    }
  }

  if (data.comparison) {
    let worst: { h: EventRecapHour; drop: number } | null = null
    for (const h of hours) {
      if (!h.prevRevenue || h.prevRevenue <= 0) continue
      const drop = (h.prevRevenue - h.revenue) / h.prevRevenue
      if (drop >= 0.03 && (!worst || drop > worst.drop)) worst = { h, drop }
    }
    if (worst) {
      tips.push(
        `Entre las ${worst.h.start} y las ${hourAt(data, worst.h, true)} se vendió un ${pct(worst.drop)} menos que en ${data.comparison.eventName}: probá una promo a esa hora.`,
      )
    }
  }

  /* Preventa: mucha dice que conviene abrirla antes; poca, que hay que anunciarla mejor */
  const ps = presaleShare(data)
  if (data.presale && data.presale.revenue > 0) {
    if (ps >= 0.25) tips.push(`La preventa trajo el ${pct(ps)} de lo recaudado: abrila con más anticipación la próxima.`)
    else if (ps < 0.08) tips.push(`Solo el ${pct(ps)} se vendió en preventa: anunciala con tiempo y llegás a la noche con caja.`)
  }

  const star = data.topProducts[0]
  if (star && data.totalRevenue > 0 && star.revenue / data.totalRevenue >= 0.15) {
    tips.push(`Asegurá stock de ${star.name}: fue el ${pct(star.revenue / data.totalRevenue)} de lo recaudado.`)
  }

  const pending = data.orderCount - data.deliveredOrders
  if (data.orderCount > 0 && pending / data.orderCount >= 0.03) {
    tips.push(`Quedaron ${pending} pedidos sin retirar: anunciá el cierre de barra con tiempo.`)
  }

  const last = hours[hours.length - 1]
  if (peak && last && hours.length >= 3 && pi !== hours.length - 1 && last.revenue >= peak.revenue * 0.3) {
    tips.push(`La última hora${isMultiDay(data) ? ' del evento' : ''} todavía vendió ${fmtMoney(last.revenue)}: evaluá cerrar la barra más tarde.`)
  }

  return tips.slice(0, 3)
}

/** Recomendaciones para entradas, parking y acreditaciones: el ingreso, el cupo, quien no vino y la venta. */
function arrivalTips(data: EventRecapData): string[] {
  const tips: string[] = []
  const k = kindOf(data)
  const a = primaryAttendance(data)
  const night = nightTotal(data)
  const peak = data.hours[peakIndex(data)]

  /* Embudo en la puerta: una hora se llevó buena parte del ingreso */
  if (peak && night > 0 && data.hours.length >= 3) {
    const share = hourValue(data, peak) / night
    const fix = k === 'parking' ? 'sumá un carril de ingreso' : k === 'accreditation' ? 'sumá un puesto de acreditación' : 'sumá un acceso'
    if (share >= 0.18) {
      tips.push(`A las ${hourAt(data, peak)} entró el ${pct(share)} de ${k === 'parking' ? 'los vehículos' : 'la gente'}: ${fix} a esa hora.`)
    }
  }

  /* Quien tenía lugar y no vino: es un consejo, nunca un número para mostrar */
  if (a && a.sold > 0) {
    const noShow = 1 - a.checkedIn / a.sold
    if (noShow >= 0.05) {
      tips.push(
        k === 'parking'
          ? `El ${pct(noShow)} de las reservas no llegó: recordá la reserva el día anterior.`
          : k === 'accreditation'
            ? `No vino el ${pct(noShow)} de los registrados: mandá un recordatorio el día anterior.`
            : `No vino el ${pct(noShow)} de quienes tenían entrada: mandá un recordatorio el día anterior.`,
      )
    }
  }

  /* Venta en puerta (solo con plata): si fue mucha, la caja del ingreso es un cuello de botella */
  const door = data.hours.reduce((acc, h) => acc + h.revenue, 0)
  if (k !== 'accreditation' && data.totalRevenue > 0 && door / data.totalRevenue >= 0.15) {
    tips.push(`El ${pct(door / data.totalRevenue)} de lo recaudado se vendió en puerta: sumá una caja en el ingreso.`)
  }

  /* La venta (o el registro) se juntó en el último día */
  const p = data.presale
  if (p && p.days.length >= 2) {
    const total = data.totalRevenue > 0 ? p.revenue : p.orders
    const lastDay = p.days[p.days.length - 1]
    const share = total > 0 ? (data.totalRevenue > 0 ? lastDay.revenue : lastDay.orders) / total : 0
    if (share >= 0.35) {
      tips.push(
        k === 'accreditation'
          ? `El ${pct(share)} se registró el último día: abrí el registro con más anticipación.`
          : `El ${pct(share)} de la ${k === 'parking' ? 'reserva' : 'venta'} anticipada fue el último día: anunciá una fecha de cierre para adelantar compras.`,
      )
    }
  }

  /* Cupo lleno: la demanda pide más lugar */
  if (a && a.capacity && a.capacity > 0 && a.sold / a.capacity >= 0.97) {
    const what = k === 'parking' ? 'de los lugares' : 'del cupo'
    tips.push(`${k === 'accreditation' ? 'Se llenó' : 'Se vendió'} el ${pct(a.sold / a.capacity)} ${what}: la próxima podés sumar lugares.`)
  }

  return tips.slice(0, 3)
}

/**
 * Color de acento legible sobre el fondo oscuro: el de marca del organizador, aclarado si es muy oscuro
 * (los botones llevan texto casi negro encima, así que también tiene que tener contraste con eso).
 */
export function readableAccent(hex: string | null | undefined): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex?.trim() ?? '')
  if (!m) return DEFAULT_ACCENT
  let [r, g, b] = [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16))
  const lum = () => {
    const ch = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4) }
    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b)
  }
  for (let i = 0; i < 20 && lum() < 0.3; i++) {
    r += (255 - r) * 0.12
    g += (255 - g) * 0.12
    b += (255 - b) * 0.12
  }
  return `#${[r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('')}`
}
