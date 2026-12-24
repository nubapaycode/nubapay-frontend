/**
 * Cartel para imprimir con el link público (catálogo, tickets o parking), tamaño A4 a 300 dpi.
 *
 * Pensado para impresoras hogareñas y de oficina, que casi siempre imprimen en blanco y negro:
 * - Solo tinta negra sobre fondo blanco, sin degradés, grises ni fondos llenos (gastan tóner, salen
 *   con bandas y el QR pierde contraste).
 * - La jerarquía se arma con tamaño y peso de letra, y con líneas finas: marco, esquinas de escaneo
 *   alrededor del QR y filete del pie.
 * - El QR ocupa la mitad del ancho (unos 10,5 cm en A4, 5 cm en A6) y tiene más margen que la zona
 *   de silencio de 4 módulos. Los módulos se dibujan como rectángulos, así sale nítido.
 * Como es A4, también se puede imprimir en A5 o A6 (proporción √2) para un display de mesa.
 */
import { qrMatrix } from '@/lib/courtesyQrPdf'

export type QrPosterData = {
  url: string
  /** Nombre del evento. */
  title: string
  /** Rótulo chico de arriba: "Catálogo", "Tickets", "Parking". */
  kicker: string
  /** Llamado bajo el QR. */
  cta?: string
  /** Tercer paso de la guía ("Pedí y pagá online"). */
  lastStep?: string
  /** Portada del evento: la usa la imagen para redes (el cartel para imprimir no). */
  coverUrl?: string | null
}

/** Píxeles finales (A4 a 300 dpi). Se dibuja en una grilla de 1000 × 1414 unidades. */
const PX_W = 2480
const PX_H = 3508
const W = 1000
const H = 1414
const INK = '#000000'

/** Geist, tal como la registra next/font (`--font-geist-sans`), con el respaldo del sistema detrás. */
export function fontFamily(): string {
  const geist = typeof document !== 'undefined'
    ? getComputedStyle(document.documentElement).getPropertyValue('--font-geist-sans').trim()
    : ''
  return `${geist || 'Geist'}, system-ui, sans-serif`
}

/** El canvas no espera a las fuentes: se cargan los dos pesos que usa el cartel antes de dibujar. */
export async function loadFonts(font: string) {
  if (typeof document === 'undefined' || !document.fonts) return
  await Promise.all([document.fonts.load(`400 20px ${font}`, 'Aá1'), document.fonts.load(`500 20px ${font}`, 'Aá1')]).catch(() => {})
  await document.fonts.ready
}

/** Corta `text` al ancho dado agregando "…". */
export function ellipsize(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text
  let t = text
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxWidth) t = t.slice(0, -1)
  return `${t.trimEnd()}…`
}

/** Hasta `maxLines` líneas de ancho `maxWidth`; la última lleva "…" si no entra. */
export function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const w of text.trim().split(/\s+/)) {
    const next = line ? `${line} ${w}` : w
    if (!line || ctx.measureText(next).width <= maxWidth) line = next
    else {
      lines.push(line)
      line = w
    }
  }
  if (line) lines.push(line)
  if (lines.length <= maxLines) return lines.map(l => ellipsize(ctx, l, maxWidth))
  const kept = lines.slice(0, maxLines)
  kept[maxLines - 1] = ellipsize(ctx, `${kept[maxLines - 1]} ${lines[maxLines]}`, maxWidth)
  return kept
}

export function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** Esquinas de escaneo (cuatro "L" redondeadas) alrededor de un cuadrado. */
export function drawScanCorners(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, arm: number, r: number) {
  const x2 = x + size
  const y2 = y + size
  ctx.beginPath()
  ctx.moveTo(x, y + arm)
  ctx.arcTo(x, y, x + arm, y, r)
  ctx.lineTo(x + arm, y)
  ctx.moveTo(x2 - arm, y)
  ctx.arcTo(x2, y, x2, y + arm, r)
  ctx.lineTo(x2, y + arm)
  ctx.moveTo(x2, y2 - arm)
  ctx.arcTo(x2, y2, x2 - arm, y2, r)
  ctx.lineTo(x2 - arm, y2)
  ctx.moveTo(x + arm, y2)
  ctx.arcTo(x, y2, x, y2 - arm, r)
  ctx.lineTo(x, y2 - arm)
  ctx.stroke()
}

/** Isotipo de Nubapay (dos medias lunas) de `size` de ancho. */
export function drawSymbol(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  // Mismo dibujo que public/simbolo-nubapay.svg (viewBox 4 12 92 76).
  const s = size / 92
  ctx.save()
  ctx.translate(x - 4 * s, y - 12 * s)
  ctx.scale(s, s)
  ctx.beginPath()
  ctx.arc(36, 44, 32, Math.PI, 0)
  ctx.closePath()
  ctx.fill()
  ctx.beginPath()
  ctx.arc(64, 56, 32, 0, Math.PI)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

export async function renderQrPoster(data: QrPosterData): Promise<HTMLCanvasElement> {
  const font = fontFamily()
  await loadFonts(font)
  const canvas = document.createElement('canvas')
  canvas.width = PX_W
  canvas.height = PX_H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('No se pudo generar la imagen')
  ctx.scale(PX_W / W, PX_H / H)

  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = INK
  ctx.strokeStyle = INK
  ctx.lineCap = 'round'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  const cx = W / 2

  // Marco fino: sirve de guía de corte y le da terminación al cartel.
  ctx.lineWidth = 2.5
  roundRectPath(ctx, 40, 40, W - 80, H - 80, 28)
  ctx.stroke()

  // Encabezado (rótulo y nombre), centrado verticalmente en la franja de arriba.
  let titleSize = 64
  ctx.font = `500 ${titleSize}px ${font}`
  let lines = [data.title.trim()]
  // Si no entra en una línea pasa a dos, y si tampoco entra achica un poco más antes de cortar con "…".
  for (const size of [54, 46]) {
    if (ctx.measureText(lines.join(' ')).width <= 780 && lines.length === 1) break
    titleSize = size
    ctx.font = `500 ${titleSize}px ${font}`
    lines = wrapLines(ctx, data.title, 780, 2)
    if (!lines[1]?.endsWith('…')) break
  }
  const lineGap = titleSize * 1.12
  const blockH = 22 + 34 + titleSize + (lines.length - 1) * lineGap
  let y = 96 + (300 - blockH) / 2 + 22

  ctx.font = `500 22px ${font}`
  ctx.letterSpacing = '1.5px'
  ctx.fillText(data.kicker.toUpperCase(), cx + 0.75, y)
  ctx.letterSpacing = '0px'
  y += 34 + titleSize
  ctx.font = `500 ${titleSize}px ${font}`
  ctx.letterSpacing = '-1px'
  lines.forEach((l, i) => ctx.fillText(l, cx, y + i * lineGap))
  ctx.letterSpacing = '0px'

  // QR con esquinas de escaneo.
  const qrSize = 480
  const qrX = cx - qrSize / 2
  const qrY = 430
  const m = qrMatrix(data.url)
  const cell = qrSize / m.size
  for (const r of m.rects) {
    // Un poco de solapamiento para que no queden hilos blancos entre módulos al imprimir.
    ctx.fillRect(qrX + r.x * cell, qrY + r.y * cell, r.w * cell + 0.3, cell + 0.3)
  }
  ctx.lineWidth = 7
  const gap = 30
  drawScanCorners(ctx, qrX - gap, qrY - gap, qrSize + gap * 2, 70, 22)

  // Llamado y guía en tres pasos.
  y = qrY + qrSize + gap + 92
  ctx.font = `500 50px ${font}`
  ctx.letterSpacing = '-0.5px'
  ctx.fillText(ellipsize(ctx, data.cta ?? 'Escaneá para comprar', 800), cx, y)
  ctx.letterSpacing = '0px'

  const steps = ['Abrí la cámara del celular', 'Apuntá al código', data.lastStep ?? 'Comprá online']
  const colW = 270
  const stepsY = y + 58
  ctx.lineWidth = 2
  steps.forEach((s, i) => {
    const sx = cx + (i - 1) * colW
    ctx.beginPath()
    ctx.arc(sx, stepsY + 19, 19, 0, Math.PI * 2)
    ctx.stroke()
    ctx.font = `500 19px ${font}`
    ctx.fillText(String(i + 1), sx, stepsY + 26)
    ctx.font = `400 20px ${font}`
    ctx.fillText(ellipsize(ctx, s, colW - 24), sx, stepsY + 76)
  })

  // Link escrito, por si alguien no puede escanear.
  ctx.font = `400 20px ${font}`
  const display = data.url.replace(/^https?:\/\//, '')
  ctx.fillText(ellipsize(ctx, `O entrá a ${display}`, 780), cx, stepsY + 132)

  // Pie: filete y marca.
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(96, H - 148)
  ctx.lineTo(W - 96, H - 148)
  ctx.stroke()
  ctx.font = `500 22px ${font}`
  const brand = 'nubapay'
  const symW = 30
  const brandW = ctx.measureText(brand).width
  const fx = cx - (symW + 10 + brandW) / 2
  const fy = H - 92
  drawSymbol(ctx, fx, fy - 21, symW)
  ctx.textAlign = 'left'
  ctx.fillText(brand, fx + symW + 10, fy)

  return canvas
}

export async function downloadQrPoster(data: QrPosterData, fileName: string): Promise<void> {
  const canvas = await renderQrPoster(data)
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('No se pudo generar la imagen')
  const href = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = href
  a.download = fileName
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(href), 1000)
}
