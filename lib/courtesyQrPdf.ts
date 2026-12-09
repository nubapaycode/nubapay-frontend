/**
 * PDFs de cortesías (uno por QR) y la carpeta .zip que los junta, armados en el navegador con jsPDF y JSZip
 * (se cargan recién al descargar). El QR sale de `qrcode.react`: se dibuja una vez fuera de pantalla, se leen
 * sus módulos y se pasan al PDF como rectángulos vectoriales, así se imprime nítido a cualquier tamaño.
 */
import { createElement } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { QRCodeSVG } from 'qrcode.react'

type Rect = { x: number; y: number; w: number }
type QrMatrix = { size: number; rects: Rect[] }

/** Módulos del QR de `value`: filas de rectángulos (alto 1) en una grilla de `size` × `size`, sin margen. */
export function qrMatrix(value: string): QrMatrix {
  const host = document.createElement('div')
  const root = createRoot(host)
  flushSync(() => {
    root.render(createElement(QRCodeSVG, { value, level: 'M', marginSize: 0 }))
  })
  const svg = host.querySelector('svg')
  const paths = host.querySelectorAll('path')
  const d = paths[paths.length - 1]?.getAttribute('d') ?? ''
  const size = Number(svg?.getAttribute('viewBox')?.split(' ')[2] ?? 0)
  root.unmount()
  const rects: Rect[] = []
  // Formato de qrcode.react: `M{x} {y}h{w}v1H{x}z` (o con coma y espacio en el último módulo de la fila).
  for (const m of d.matchAll(/M(\d+)[ ,](\d+)\s*h(\d+)v1H\d+z/g)) {
    rects.push({ x: Number(m[1]), y: Number(m[2]), w: Number(m[3]) })
  }
  if (!size || rects.length === 0) throw new Error('No se pudo generar el QR')
  return { size, rects }
}

export type CourtesyPdfData = {
  qr: string
  /** Rótulo de arriba (default "CORTESÍA"). */
  kicker?: string
  /** Texto chico sobre el pie (default: vale por un ingreso). */
  note?: string
  eventName: string
  /** "Parking · Auto" / "Entrada · General" */
  item: string
  lotName?: string | null
  label?: string | null
  /** "Cortesía 3 de 20 · #154" */
  footer: string
  dateLine?: string | null
  /** "Válida hasta 12/12/2026, 18:00": hasta cuándo sirve el QR (si el lote tiene vigencia). */
  validityLine?: string | null
}

const PT_TO_MM = 25.4 / 72

/** Un PDF A6 (105 × 148 mm) con los datos de la cortesía (o acreditación) y su QR. */
export async function courtesyPdf(data: CourtesyPdfData): Promise<ArrayBuffer> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a6', orientation: 'portrait' })
  const W = doc.internal.pageSize.getWidth()
  const H = doc.internal.pageSize.getHeight()
  const M = 8.5
  const inner = W - M * 2
  // Fondo blanco: algunos visores muestran la página transparente y el QR queda negro sobre negro.
  doc.setFillColor(255, 255, 255)
  doc.rect(0, 0, W, H, 'F')

  /** Escribe `text` en hasta `maxLines` renglones (el último se recorta con "...") y baja `y`. */
  let y = M
  const write = (text: string, size: number, opts: { bold?: boolean; gray?: number; maxLines?: number; gap?: number } = {}) => {
    const { bold = false, gray = 20, maxLines = 1, gap = 1.6 } = opts
    doc.setFont('helvetica', bold ? 'bold' : 'normal')
    doc.setFontSize(size)
    doc.setTextColor(gray)
    let lines = doc.splitTextToSize(text, inner) as string[]
    if (lines.length > maxLines) {
      lines = lines.slice(0, maxLines)
      let last = lines[maxLines - 1]
      while (last.length > 1 && doc.getTextWidth(`${last}...`) > inner) last = last.slice(0, -1)
      lines[maxLines - 1] = `${last.trimEnd()}...`
    }
    const lineH = size * PT_TO_MM * 1.2
    for (const line of lines) {
      y += lineH
      doc.text(line, M, y)
    }
    y += gap
  }

  write(data.kicker ?? 'CORTESÍA', 9, { bold: true, gray: 115, gap: 2.5 })
  write(data.eventName, 16, { bold: true, gray: 18, maxLines: 2, gap: 2 })
  write(data.item, 11, { gray: 75 })
  if (data.lotName) write(data.lotName, 11, { bold: true, gray: 38 })
  if (data.label) write(data.label, 10, { gray: 75 })
  if (data.dateLine) write(data.dateLine, 10, { gray: 75 })
  if (data.validityLine) write(data.validityLine, 10, { bold: true, gray: 38, maxLines: 2 })

  // Pie
  const footerTop = H - M - 9
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(100)
  doc.text(data.note ?? 'Presentá este QR en la entrada. Vale por un ingreso.', M, H - M - 5)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(64)
  doc.text(data.footer, M, H - M)

  // QR centrado en el espacio libre, con zona de silencio alrededor.
  const qr = qrMatrix(data.qr)
  const top = y + 3
  const available = Math.min(inner, footerTop - top)
  const cell = available / (qr.size + 4)
  const side = cell * qr.size
  const qx = (W - side) / 2
  const qy = top + (footerTop - top - side) / 2
  doc.setFillColor(0, 0, 0)
  for (const r of qr.rects) {
    // Un poco más ancho/alto para que no queden líneas blancas entre filas al imprimir o ver en pantalla.
    const bleed = cell * 0.06
    doc.rect(qx + r.x * cell, qy + r.y * cell, r.w * cell + bleed, cell + bleed, 'F')
  }

  return doc.output('arraybuffer')
}

/** Carpeta .zip con los archivos. */
export async function zipFiles(files: { name: string; data: ArrayBuffer | Uint8Array }[]): Promise<Blob> {
  const { default: JSZip } = await import('jszip')
  const zip = new JSZip()
  for (const f of files) zip.file(f.name, f.data)
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } })
}

/** Nombre de archivo seguro: sin acentos raros ni separadores. */
export function safeFileName(s: string): string {
  return (
    s
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-zA-Z0-9 _-]+/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .slice(0, 60) || 'cortesias'
  )
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
