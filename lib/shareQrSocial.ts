/**
 * Imagen para redes con el QR del link público (catálogo, tickets o parking): historia 9:16 o cuadrada 1:1.
 *
 * A diferencia del cartel para imprimir (lib/shareQrPoster.ts), va a color: la portada del evento de fondo,
 * el color de marca en los detalles y el QR en una tarjeta blanca, negro sobre blanco para que se escanee
 * desde otra pantalla. El link va escrito abajo, para quien la vea en su propio celular y no pueda escanear.
 */
import { qrMatrix } from '@/lib/courtesyQrPdf'
import {
  type QrPosterData,
  drawScanCorners,
  drawSymbol,
  ellipsize,
  fontFamily,
  loadFonts,
  roundRectPath,
  wrapLines,
} from '@/lib/shareQrPoster'

export type QrSocialFormat = 'story' | 'square'

const BG = '#0a0a0f'
const DEFAULT_ACCENT = '#c6ff00'

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

/** `#rrggbb` con transparencia (con un color inválido, el lima de Nubapay). */
function withAlpha(hex: string, a: number) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  const n = parseInt(m ? m[1] : DEFAULT_ACCENT.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

/** Luminancia relativa: con un color de marca muy oscuro, los detalles van en blanco para que se vean. */
function luminance(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return 1
  const n = parseInt(m[1], 16)
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]
}

function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / img.width, h / img.height)
  const sw = w / s
  const sh = h / s
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h)
}

/** Fondo: la portada que se funde con el fondo oscuro hacia abajo; sin portada, un degradé con el color de marca. */
function drawBackdrop(ctx: CanvasRenderingContext2D, W: number, H: number, heroH: number, cover: HTMLImageElement | null, accent: string) {
  ctx.fillStyle = BG
  ctx.fillRect(0, 0, W, H)
  if (cover) {
    const layer = document.createElement('canvas')
    layer.width = W
    layer.height = heroH
    const lc = layer.getContext('2d')!
    drawCover(lc, cover, 0, 0, W, heroH)
    lc.globalCompositeOperation = 'destination-out'
    const f = lc.createLinearGradient(0, heroH * 0.35, 0, heroH)
    f.addColorStop(0, 'rgba(0,0,0,0)')
    f.addColorStop(1, 'rgba(0,0,0,1)')
    lc.fillStyle = f
    lc.fillRect(0, 0, W, heroH)
    ctx.drawImage(layer, 0, 0)
    /* Velo general: el texto se lee sobre cualquier foto */
    ctx.fillStyle = 'rgba(10,10,15,0.35)'
    ctx.fillRect(0, 0, W, heroH)
  } else {
    const g = ctx.createRadialGradient(W * 0.85, H * 0.08, 0, W * 0.85, H * 0.08, W)
    g.addColorStop(0, withAlpha(accent, 0.45))
    g.addColorStop(1, withAlpha(accent, 0))
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
  }
  const top = ctx.createLinearGradient(0, 0, 0, 240)
  top.addColorStop(0, 'rgba(10,10,15,0.6)')
  top.addColorStop(1, 'rgba(10,10,15,0)')
  ctx.fillStyle = top
  ctx.fillRect(0, 0, W, 240)
  const glow = ctx.createRadialGradient(W / 2, H, 0, W / 2, H, W * 0.9)
  glow.addColorStop(0, withAlpha(accent, 0.18))
  glow.addColorStop(1, withAlpha(accent, 0))
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, H)
}

/** Isotipo + "nubapay" en blanco; `right` es el borde derecho. */
function drawBrand(ctx: CanvasRenderingContext2D, font: string, right: number, baseline: number, size: number) {
  ctx.save()
  ctx.fillStyle = '#ffffff'
  ctx.font = `500 ${size}px ${font}`
  ctx.textAlign = 'left'
  const textW = ctx.measureText('nubapay').width
  const symW = size * 1.15
  const x = right - textW - symW - size * 0.4
  drawSymbol(ctx, x, baseline - size * 0.82, symW)
  ctx.fillText('nubapay', x + symW + size * 0.4, baseline)
  ctx.restore()
}

/** Etiqueta redondeada con el rótulo ("Catálogo", "Tickets", "Parking"). Devuelve el ancho. */
function drawPill(ctx: CanvasRenderingContext2D, font: string, text: string, x: number, y: number, size: number, accent: string, mark: string) {
  ctx.save()
  ctx.font = `500 ${size}px ${font}`
  const h = size * 2
  const w = ctx.measureText(text).width + size * 1.7
  roundRectPath(ctx, x, y, w, h, h / 2)
  ctx.fillStyle = withAlpha(accent, 0.16)
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = withAlpha(accent, 0.6)
  ctx.stroke()
  ctx.fillStyle = mark
  ctx.textAlign = 'left'
  ctx.fillText(text, x + size * 0.85, y + h / 2 + size * 0.36)
  ctx.restore()
  return w
}

/** Tarjeta blanca con el QR y las esquinas de escaneo en el color de marca alrededor. */
function drawQrCard(ctx: CanvasRenderingContext2D, url: string, x: number, y: number, size: number, mark: string) {
  const pad = size * 0.075
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.45)'
  ctx.shadowBlur = 60
  ctx.shadowOffsetY = 20
  roundRectPath(ctx, x, y, size, size, size * 0.07)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.restore()
  const m = qrMatrix(url)
  const inner = size - pad * 2
  const cell = inner / m.size
  ctx.fillStyle = '#000000'
  for (const r of m.rects) ctx.fillRect(x + pad + r.x * cell, y + pad + r.y * cell, r.w * cell + 0.4, cell + 0.4)
  const gap = size * 0.06
  ctx.save()
  ctx.strokeStyle = mark
  ctx.lineWidth = size * 0.016
  ctx.lineCap = 'round'
  drawScanCorners(ctx, x - gap, y - gap, size + gap * 2, size * 0.16, size * 0.06)
  ctx.restore()
}

export async function renderQrSocial(data: QrPosterData, format: QrSocialFormat, accentRaw?: string | null): Promise<HTMLCanvasElement> {
  const font = fontFamily()
  await loadFonts(font)
  const accent = accentRaw && /^#?[0-9a-f]{6}$/i.test(accentRaw.trim()) ? (accentRaw.startsWith('#') ? accentRaw : `#${accentRaw}`) : DEFAULT_ACCENT
  /* Con un color de marca muy oscuro, las esquinas y el rótulo van en blanco */
  const mark = luminance(accent) < 0.12 ? '#ffffff' : accent
  const cover = data.coverUrl ? await loadImage(data.coverUrl) : null

  const story = format === 'story'
  const W = 1080
  const H = story ? 1920 : 1080
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('No se pudo generar la imagen')
  ctx.textBaseline = 'alphabetic'
  const pad = 80
  const display = data.url.replace(/^https?:\/\//, '').replace(/\/$/, '')
  const cta = data.cta ?? 'Escaneá para comprar'

  if (story) {
    drawBackdrop(ctx, W, H, 1000, cover, accent)
    drawPill(ctx, font, data.kicker, pad, 84, 28, accent, mark)
    drawBrand(ctx, font, W - pad, 126, 38)

    /* Nombre del evento */
    ctx.fillStyle = '#ffffff'
    ctx.textAlign = 'center'
    let size = 104
    ctx.font = `500 ${size}px ${font}`
    let lines = [data.title.trim()]
    if (ctx.measureText(lines[0]).width > W - pad * 2) {
      size = 88
      ctx.font = `500 ${size}px ${font}`
      lines = wrapLines(ctx, data.title, W - pad * 2, 2)
    }
    const nameTop = 420 - (lines.length - 1) * size * 0.55
    ctx.letterSpacing = '-2px'
    lines.forEach((l, i) => ctx.fillText(l, W / 2, nameTop + i * size * 1.08))
    ctx.letterSpacing = '0px'

    /* QR */
    const qr = 600
    const qrY = 620
    drawQrCard(ctx, data.url, (W - qr) / 2, qrY, qr, mark)

    /* Llamado y link */
    ctx.textAlign = 'center'
    ctx.fillStyle = '#ffffff'
    ctx.font = `500 64px ${font}`
    ctx.letterSpacing = '-1px'
    const ctaLines = wrapLines(ctx, cta, W - pad * 2, 2)
    ctaLines.forEach((l, i) => ctx.fillText(l, W / 2, qrY + qr + 170 + i * 74))
    ctx.letterSpacing = '0px'
    const linkY = qrY + qr + 170 + (ctaLines.length - 1) * 74 + 110
    ctx.font = `400 34px ${font}`
    const link = ellipsize(ctx, display, W - pad * 2 - 80)
    const lw = ctx.measureText(link).width + 64
    roundRectPath(ctx, (W - lw) / 2, linkY - 52, lw, 78, 39)
    ctx.fillStyle = 'rgba(255,255,255,0.08)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.85)'
    ctx.fillText(link, W / 2, linkY)

    ctx.fillStyle = 'rgba(255,255,255,0.4)'
    ctx.font = `400 28px ${font}`
    ctx.fillText(data.lastStep ?? 'Comprá y pagá online', W / 2, H - 90)
  } else {
    drawBackdrop(ctx, W, H, H, cover, accent)
    /* Más velo a la izquierda: ahí va el texto */
    const side = ctx.createLinearGradient(0, 0, W * 0.65, 0)
    side.addColorStop(0, 'rgba(10,10,15,0.75)')
    side.addColorStop(1, 'rgba(10,10,15,0)')
    ctx.fillStyle = side
    ctx.fillRect(0, 0, W, H)
    const bottom = ctx.createLinearGradient(0, H * 0.5, 0, H)
    bottom.addColorStop(0, 'rgba(10,10,15,0)')
    bottom.addColorStop(1, 'rgba(10,10,15,0.85)')
    ctx.fillStyle = bottom
    ctx.fillRect(0, H * 0.5, W, H * 0.5)

    drawPill(ctx, font, data.kicker, pad, 76, 26, accent, mark)
    drawBrand(ctx, font, W - pad, 116, 34)

    /* Columna de texto a la izquierda, QR a la derecha */
    const qr = 400
    const qrX = W - pad - qr - 10
    const qrY = (H - qr) / 2 + 20
    const colW = qrX - pad - 70
    ctx.textAlign = 'left'
    ctx.fillStyle = '#ffffff'
    let size = 76
    ctx.font = `500 ${size}px ${font}`
    let lines = wrapLines(ctx, data.title, colW, 3)
    if (lines.length > 2) {
      size = 62
      ctx.font = `500 ${size}px ${font}`
      lines = wrapLines(ctx, data.title, colW, 3)
    }
    ctx.letterSpacing = '-1.5px'
    const nameY = qrY + 70
    lines.forEach((l, i) => ctx.fillText(l, pad, nameY + i * size * 1.08))
    ctx.letterSpacing = '0px'
    let y = nameY + (lines.length - 1) * size * 1.08 + 90
    ctx.font = `400 36px ${font}`
    ctx.fillStyle = 'rgba(255,255,255,0.8)'
    for (const l of wrapLines(ctx, cta, colW, 3)) {
      ctx.fillText(l, pad, y)
      y += 46
    }

    drawQrCard(ctx, data.url, qrX, qrY, qr, mark)

    ctx.fillStyle = 'rgba(255,255,255,0.75)'
    ctx.font = `400 30px ${font}`
    ctx.fillText(ellipsize(ctx, display, W - pad * 2), pad, H - 84)
  }
  return canvas
}

/** Arma la imagen y la comparte con el menú del sistema (celular) o la descarga (escritorio). */
export async function shareQrSocial(data: QrPosterData, format: QrSocialFormat, fileName: string, accent?: string | null) {
  const canvas = await renderQrSocial(data, format, accent)
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('No se pudo generar la imagen')
  const file = new File([blob], `${fileName}-${format === 'story' ? 'historia' : 'cuadrada'}.png`, { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title: data.title }).catch(() => {})
    return
  }
  const href = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = href
  a.download = file.name
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(href), 1000)
}
