/*
 * Tarjetas para compartir: una por capítulo, en 9:16 (historias) o 1:1 (feed y WhatsApp), como el
 * Wrapped for Artists de Spotify. Póster: el banner del evento arriba, el dato del capítulo abajo y el logo de
 * Nubapay. Sin la escena 3D.
 */
import {
  endOf,
  eventDays,
  hourRange,
  hoursBeaten,
  isMultiDay,
  nextTimeTips,
  nightPersona,
  nightTotal,
  peakIndex,
  presaleShare,
  revenueDelta,
  secondsPerOrderAtPeak,
  showComparison,
} from './recapInsights'
import { capitalize, dayLabel, dayRange, fmtInt, fmtMoney, pct, slug, weekdayDate } from './recapFormat'
import { hourValue, kindOf, measuresArrivals, primaryAttendance, recapVolume, secondaryAttendance, vocab } from './recapKind'
import type { EventRecapData, RecapAttendance, RecapChapterId } from './types'

export type ShareFormat = 'story' | 'square'

type Copy = { eyebrow: string; big?: string; lines: string[]; stats?: [string, string][]; list?: string[] }

const ratio = (a: RecapAttendance | null) => (a && a.sold ? pct(a.checkedIn / a.sold) : '')

/** Lo que dice cada tarjeta. Mismas reglas que la pantalla: solo lo que suma. */
export function shareCopy(id: RecapChapterId, data: EventRecapData): Copy {
  const peak = data.hours[peakIndex(data)]
  const persona = nightPersona(data)
  const star = data.topProducts[0]
  const multi = isMultiDay(data)
  const arrivals = measuresArrivals(data)
  const kind = kindOf(data)
  const v = vocab(data)
  const att = primaryAttendance(data)
  switch (id) {
    case 'intro':
      return {
        eyebrow: multi || kind === 'accreditation' ? 'Así fue el evento' : 'Así fue la noche',
        /* El nombre ya está en el banner: acá va cuánto duró */
        big: multi ? `${eventDays(data).length} jornadas` : `${data.hours.length} horas`,
        lines: persona ? [persona.description] : [],
      }
    case 'revenue': {
      const lines: string[] = []
      const d = revenueDelta(data)
      if (showComparison(data) && d != null && data.comparison) lines.push(`+${pct(d)} que ${data.comparison.eventName}`)
      const hb = hoursBeaten(data)
      if (showComparison(data) && hb && hb.won * 2 >= hb.of) lines.push(`Mejor en ${hb.won} de ${hb.of} horas`)
      return { eyebrow: 'Recaudado', big: fmtMoney(data.totalRevenue), lines }
    }
    case 'presale': {
      const p = data.presale
      if (!p) return { eyebrow: v.presaleLabel, lines: [] }
      const since = `desde el ${dayLabel(p.days[0]?.date ?? '')}`
      if (kind === 'accreditation') {
        return { eyebrow: 'Registros', big: fmtInt(recapVolume(data)), lines: [`El ${pct(presaleShare(data))} se anotó antes de abrir`, `Registros ${since}`] }
      }
      if (arrivals) {
        return {
          eyebrow: kind === 'parking' ? 'Reservas de parking' : 'Venta de entradas',
          big: fmtMoney(data.totalRevenue),
          lines: [`El ${pct(presaleShare(data))} se vendió antes de abrir`, `${fmtInt(p.orders)} ${kind === 'parking' ? 'reservas' : 'entradas'} ${since}`],
        }
      }
      return {
        eyebrow: 'Preventa',
        big: fmtMoney(p.revenue),
        lines: [`El ${pct(presaleShare(data))} de lo recaudado, antes de abrir las puertas`, `${fmtInt(p.orders)} pedidos ${since}`],
      }
    }
    case 'orders':
      if (arrivals && att) {
        return { eyebrow: v.arrived, big: fmtInt(att.checkedIn), lines: [`De ${fmtInt(att.sold)} ${v.sold}`, att.checkedIn / att.sold >= 0.8 ? `${ratio(att)} vino` : ''].filter(Boolean) }
      }
      return {
        eyebrow: 'Pedidos',
        big: fmtInt(data.orderCount),
        lines: data.orderCount ? [`Gasto por pedido ${fmtMoney(data.totalRevenue / data.orderCount)}`] : [],
      }
    case 'peak': {
      const spo = secondsPerOrderAtPeak(data)
      const pv = peak ? hourValue(data, peak) : 0
      const night = nightTotal(data)
      return {
        eyebrow: v.peakLabel,
        big: peak ? `${peak.start} a ${endOf(peak.start)}` : '',
        lines: [
          multi && peak?.day ? capitalize(dayLabel(peak.day)) : '',
          peak ? (arrivals ? `Entraron ${fmtInt(pv)} ${v.units}${night ? `, el ${pct(pv / night)}` : ''}` : `${fmtMoney(peak.revenue)} en ${fmtInt(peak.orders)} pedidos`) : '',
          spo ? `Un${kind === 'tickets' || kind === 'accreditation' ? 'a persona' : arrivals ? ' vehículo' : ' pedido'} cada ${spo} segundos` : '',
        ].filter(Boolean),
      }
    }
    case 'products':
      return {
        eyebrow: v.rankingEyebrow,
        big: star?.name ?? '',
        lines: star ? [`${fmtInt(star.quantity)} ${v.rankingQty}`] : [],
      }
    case 'tickets':
      return {
        eyebrow: 'Entradas',
        big: ratio(att),
        lines: att ? [`Ingresaron ${fmtInt(att.checkedIn)} de ${fmtInt(att.sold)}`] : [],
      }
    case 'parking': {
      const pk = secondaryAttendance(data)
      return { eyebrow: 'Parking', big: ratio(pk), lines: pk ? [`Llegaron ${fmtInt(pk.checkedIn)} de ${fmtInt(pk.sold)} vehículos con reserva`] : [] }
    }
    case 'tips':
      return { eyebrow: 'Para la próxima', lines: [], list: nextTimeTips(data) }
    case 'final': {
      const when = peak ? (multi && peak.day ? `${capitalize(dayLabel(peak.day, 'short'))} ${peak.start}` : hourRange(data, peak)) : '-'
      const came = att ? `${fmtInt(att.checkedIn)} · ${ratio(att)}` : '-'
      const stats: [string, string][] =
        kind === 'catalog'
          ? [['Recaudado', fmtMoney(data.totalRevenue)], ['Pedidos', fmtInt(data.orderCount)], ['Hora pico', when], ['Producto estrella', star?.name ?? '-']]
          : kind === 'accreditation'
            ? [['Registrados', fmtInt(att?.sold ?? 0)], ['Asistieron', came], ['Hora de más ingresos', when], ['Más acreditados', star?.name ?? '-']]
            : [['Recaudado', fmtMoney(data.totalRevenue)], [kind === 'parking' ? 'Reservas' : 'Entradas vendidas', fmtInt(att?.sold ?? 0)], [v.arrived, came], ['Hora de más ingresos', when]]
      return { eyebrow: 'Así cerró', lines: [], stats }
    }
  }
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

/** SVG de Nubapay en blanco (vienen en negro), a 4x para que no se pixele. */
async function loadWhiteSvg(path: string): Promise<HTMLImageElement | null> {
  try {
    const svg = await (await fetch(path)).text()
    const white = svg
      .replace(/#0A0A0F/gi, '#ffffff')
      .replace(/width="(\d+)" height="(\d+)"/, (_m, w, h) => `width="${Number(w) * 4}" height="${Number(h) * 4}"`)
    return await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(white)}`)
  } catch {
    return null
  }
}

/** `#rrggbb` con transparencia. */
function withAlpha(hex: string, a: number) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return `rgba(198,255,0,${a})`
  const n = parseInt(m[1], 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

/** Dibuja la imagen cubriendo el rectángulo (como `object-fit: cover`). */
function drawCover(ctx: CanvasRenderingContext2D, img: CanvasImageSource & { width: number; height: number }, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / img.width, h / img.height)
  const sw = w / s
  const sh = h / s
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h)
}

const CHAPTER_TAGS: Record<RecapChapterId, string> = {
  intro: 'La noche',
  revenue: 'Recaudado',
  presale: 'Antes de abrir',
  orders: 'Pedidos',
  peak: 'Hora pico',
  products: 'Ranking',
  tickets: 'Asistencia',
  parking: 'Parking',
  tips: 'Para la próxima',
  final: 'Resumen',
}
const chapterTag = (id: RecapChapterId) => CHAPTER_TAGS[id]

/** Achica la fuente hasta que el texto entre en el ancho. */
function fit(ctx: CanvasRenderingContext2D, text: string, weight: number, size: number, font: string, max: number) {
  let s = size
  do {
    ctx.font = `${weight} ${s}px ${font}`
    if (ctx.measureText(text).width <= max) break
    s -= 4
  } while (s > 28)
  return s
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const words = text.split(' ')
  const out: string[] = []
  let line = ''
  for (const w of words) {
    const next = line ? `${line} ${w}` : w
    if (ctx.measureText(next).width > max && line) { out.push(line); line = w } else line = next
  }
  if (line) out.push(line)
  return out
}

export async function composeShareImage(
  data: EventRecapData,
  id: RecapChapterId,
  format: ShareFormat,
  accent: string,
): Promise<File> {
  const W = 1080
  const H = format === 'story' ? 1920 : 1080
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')!
  const font = getComputedStyle(document.body).fontFamily
  const cover = data.event.coverUrl ? await loadImage(data.event.coverUrl) : null

  const story = format === 'story'
  const pad = 80
  const maxW = W - pad * 2
  ctx.textBaseline = 'alphabetic'

  ctx.fillStyle = '#0a0a0f'
  ctx.fillRect(0, 0, W, H)

  /* Banner: la portada del evento a todo el ancho. Sin portada, un degradé con el color de marca. */
  const heroH = story ? 1060 : 500
  if (cover) {
    const layer = document.createElement('canvas')
    layer.width = W
    layer.height = heroH
    const lc = layer.getContext('2d')!
    drawCover(lc, cover, 0, 0, W, heroH)
    lc.globalCompositeOperation = 'destination-out'
    const f = lc.createLinearGradient(0, heroH * 0.5, 0, heroH)
    f.addColorStop(0, 'rgba(0,0,0,0)')
    f.addColorStop(1, 'rgba(0,0,0,1)')
    lc.fillStyle = f
    lc.fillRect(0, 0, W, heroH)
    ctx.drawImage(layer, 0, 0)
  } else {
    const g1 = ctx.createRadialGradient(W * 0.85, heroH * 0.15, 0, W * 0.85, heroH * 0.15, W * 0.95)
    g1.addColorStop(0, withAlpha(accent, 0.5))
    g1.addColorStop(1, withAlpha(accent, 0))
    ctx.fillStyle = g1
    ctx.fillRect(0, 0, W, heroH)
    const g2 = ctx.createRadialGradient(W * 0.1, heroH * 0.8, 0, W * 0.1, heroH * 0.8, W * 0.7)
    g2.addColorStop(0, withAlpha(accent, 0.18))
    g2.addColorStop(1, withAlpha(accent, 0))
    ctx.fillStyle = g2
    ctx.fillRect(0, 0, W, heroH)
    const fade = ctx.createLinearGradient(0, heroH * 0.6, 0, heroH)
    fade.addColorStop(0, 'rgba(10,10,15,0)')
    fade.addColorStop(1, 'rgba(10,10,15,1)')
    ctx.fillStyle = fade
    ctx.fillRect(0, heroH * 0.6, W, heroH * 0.4)
  }

  /* 3. Velos para leer el texto arriba y el nombre, y un toque del color de marca abajo */
  const top = ctx.createLinearGradient(0, 0, 0, 260)
  top.addColorStop(0, 'rgba(10,10,15,0.65)')
  top.addColorStop(1, 'rgba(10,10,15,0)')
  ctx.fillStyle = top
  ctx.fillRect(0, 0, W, 260)
  const band = ctx.createLinearGradient(0, heroH - 380, 0, heroH)
  band.addColorStop(0, 'rgba(10,10,15,0)')
  band.addColorStop(1, 'rgba(10,10,15,0.55)')
  ctx.fillStyle = band
  ctx.fillRect(0, heroH - 380, W, 380)
  const glow = ctx.createRadialGradient(0, H, 0, 0, H, W * 1.1)
  glow.addColorStop(0, withAlpha(accent, 0.16))
  glow.addColorStop(1, withAlpha(accent, 0))
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, H)

  /* Arriba: etiqueta y logo */
  const topY = story ? 96 : 72
  ctx.font = `500 26px ${font}`
  const tag = 'Cierre del evento'
  const tagW = ctx.measureText(tag).width + 44
  ctx.fillStyle = withAlpha(accent, 0.16)
  ctx.strokeStyle = withAlpha(accent, 0.55)
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.roundRect(pad, topY - 38, tagW, 54, 27)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = accent
  ctx.fillText(tag, pad + 22, topY - 2)
  /* Isologo (las dos mitades) + logotipo, alineados a la derecha */
  const [mark, word] = await Promise.all([loadWhiteSvg('/simbolo-nubapay.svg'), loadWhiteSvg('/logo-nubapay.svg')])
  let lx = W - pad
  const wordH = 40
  const wordTop = topY - 34
  if (word) {
    const ww = (word.width / word.height) * wordH
    lx -= ww
    ctx.drawImage(word, lx, wordTop, ww, wordH)
  }
  if (mark) {
    /* Centrado con la altura de las minúsculas del logotipo (y 10,3 a 20 de su viewBox de 26) */
    const mh = 28
    const mw = (mark.width / mark.height) * mh
    const midY = wordTop + (15.2 / 26) * wordH
    lx -= mw + (word ? 10 : 0)
    ctx.drawImage(mark, lx, midY - mh / 2, mw, mh)
  }

  /* Nombre del evento sobre la parte de abajo del banner */
  fit(ctx, data.event.name, 500, story ? 104 : 80, font, maxW)
  const nameY = heroH - (story ? 96 : 70)
  ctx.fillStyle = '#ffffff'
  ctx.fillText(data.event.name, pad, nameY)
  const days = eventDays(data)
  /* En varias jornadas va el rango; la frase entera puede ser larga, así que va sin "Del" */
  const when = days.length > 1 ? capitalize(dayRange(days[0], days[days.length - 1]).replace(/^Del /, '')) : weekdayDate(data.event.startsAt)
  ctx.fillStyle = 'rgba(255,255,255,0.6)'
  ctx.font = `400 ${story ? 34 : 30}px ${font}`
  ctx.fillText([when, data.event.venue].filter(Boolean).join('  ·  '), pad, nameY + (story ? 58 : 48), maxW)

  /* Bloque de texto, de abajo hacia arriba */
  const copy = shareCopy(id, data)
  const footY = H - (story ? 84 : 64)
  let y = footY - (story ? 130 : 84)

  if (copy.stats) {
    const rows = Math.ceil(copy.stats.length / 2)
    const rowH = format === 'story' ? 170 : 140
    const startY = y - rows * rowH + 40
    copy.stats.forEach(([k, v], i) => {
      const x = pad + (i % 2) * (maxW / 2)
      const sy = startY + Math.floor(i / 2) * rowH
      ctx.fillStyle = 'rgba(255,255,255,0.5)'
      ctx.font = `400 30px ${font}`
      ctx.fillText(k, x, sy)
      ctx.fillStyle = i === 0 ? accent : '#ffffff'
      fit(ctx, v, 500, 56, font, maxW / 2 - 30)
      ctx.fillText(v, x, sy + 70)
    })
    y = startY - 70
  } else if (copy.list) {
    ctx.font = `400 ${format === 'story' ? 40 : 34}px ${font}`
    const lh = format === 'story' ? 54 : 46
    const lines = copy.list.flatMap((t, i) => [...wrap(ctx, t, maxW - 50).map((l, j) => ({ l, first: j === 0, i })), null]).slice(0, -1)
    const blockH = lines.reduce((acc, item) => acc + (item ? lh : lh * 0.4), 0)
    let ly = y - blockH + lh
    for (const item of lines) {
      if (!item) { ly += lh * 0.4; continue }
      if (item.first) {
        ctx.fillStyle = accent
        ctx.fillText(String(item.i + 1), pad, ly)
      }
      ctx.fillStyle = 'rgba(255,255,255,0.85)'
      ctx.fillText(item.l, pad + 50, ly)
      ly += lh
    }
    y = y - blockH - 20
  } else {
    ctx.font = `400 ${format === 'story' ? 40 : 36}px ${font}`
    const lineH = format === 'story' ? 56 : 50
    const wrapped = copy.lines.flatMap(l => wrap(ctx, l, maxW))
    for (let i = wrapped.length - 1; i >= 0; i--) {
      ctx.fillStyle = i === 0 ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.55)'
      ctx.fillText(wrapped[i], pad, y)
      y -= lineH
    }
    if (copy.big) {
      y -= 24
      ctx.fillStyle = id === 'products' ? '#ffffff' : accent
      fit(ctx, copy.big, 500, format === 'story' ? 150 : 120, font, maxW)
      ctx.fillText(copy.big, pad, y)
      y -= format === 'story' ? 150 : 120
    }
  }

  /* Producto estrella con foto cargada: la foto va arriba del título */
  const starPhoto = id === 'products' && data.topProducts[0]?.imageUrl ? await loadImage(data.topProducts[0].imageUrl) : null
  if (starPhoto) {
    const s = format === 'story' ? 220 : 160
    const r = Math.min(starPhoto.width, starPhoto.height)
    const py = y - 56 - s
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(pad, py, s, s, 32)
    ctx.clip()
    ctx.drawImage(starPhoto, (starPhoto.width - r) / 2, (starPhoto.height - r) / 2, r, r, pad, py, s, s)
    ctx.restore()
  }

  ctx.fillStyle = 'rgba(255,255,255,0.5)'
  ctx.font = `400 32px ${font}`
  ctx.fillText(copy.eyebrow, pad, y)

  /* Pie: línea fina, de dónde sale y el dato de la noche */
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(pad, footY - 52)
  ctx.lineTo(W - pad, footY - 52)
  ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,0.4)'
  ctx.font = `400 26px ${font}`
  ctx.fillText('Hecho con nubapay', pad, footY)
  ctx.textAlign = 'right'
  ctx.fillText(chapterTag(id), W - pad, footY)
  ctx.textAlign = 'left'

  const blob = await new Promise<Blob>((resolve, reject) =>
    c.toBlob(b => (b ? resolve(b) : reject(new Error('toBlob'))), 'image/png'),
  )
  return new File([blob], `cierre-${slug(data.event.name)}-${id}-${format === 'story' ? '9x16' : '1x1'}.png`, { type: 'image/png' })
}

/** Comparte con el menú del sistema si puede (celular); si no, descarga el archivo. */
export async function shareOrDownload(file: File, title: string) {
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title }).catch(() => {})
    return
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
