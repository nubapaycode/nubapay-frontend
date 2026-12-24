'use client'

import { AlertTriangle, Check, Copy, Download, ExternalLink, QrCode } from 'lucide-react'
import { QRCodeCanvas } from 'qrcode.react'
import { useRef, useState } from 'react'

import { QrSocialShareButton } from '@/components/organizer/tickets/QrSocialShareButton'
import { type QrPosterData, downloadQrPoster } from '@/lib/shareQrPoster'
import { cn } from '@/lib/utils'

/** Link público de tickets con copiar, abrir y un QR descargable (para flyers, redes o la puerta). */
export function ShareLinkCard({
  url,
  hasCover,
  label = 'Link para vender tickets',
  fileName,
  onError,
  stacked = false,
  poster,
  className,
}: {
  url: string
  hasCover: boolean
  label?: string
  fileName: string
  onError: (msg: string) => void
  /** Columna angosta (panel lateral): link arriba y botones abajo, sin pasar a fila en pantallas anchas. */
  stacked?: boolean
  /** Datos para el cartel para imprimir (nombre del evento y rótulo). Sin esto se descarga solo el QR. */
  poster?: Omit<QrPosterData, 'url'>
  className?: string
}) {
  const [posterBusy, setPosterBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [qrOpen, setQrOpen] = useState(false)
  const qrRef = useRef<HTMLCanvasElement>(null)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      onError('No se pudo copiar. Copiá el enlace manualmente.')
    }
  }

  const downloadQr = () => {
    const canvas = qrRef.current
    if (!canvas) return
    const a = document.createElement('a')
    a.href = canvas.toDataURL('image/png')
    a.download = `${fileName}-qr.png`
    a.click()
  }

  const downloadPoster = async () => {
    if (!poster) return
    setPosterBusy(true)
    try {
      await downloadQrPoster({ ...poster, url }, `${fileName}-qr.png`)
    } catch {
      onError('No se pudo generar el cartel. Probá descargar solo el QR.')
    } finally {
      setPosterBusy(false)
    }
  }

  const display = url.replace(/^https?:\/\//, '')

  return (
    <section
      className={cn(
        'nb-rise mb-6 overflow-hidden rounded-2xl border border-line bg-white shadow-card',
        className,
      )}
    >
      <div className={cn('flex flex-col gap-3 p-4', !stacked && 'sm:flex-row sm:items-center')}>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-medium text-gray-500">{label}</p>
          <p className="mt-0.5 truncate text-[14px] font-medium text-gray-900" title={url}>
            {display}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => void copy()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 text-[12px] font-medium text-gray-700 transition-colors hover:bg-gray-50 hover:text-gray-900"
          >
            {copied ? <Check size={14} strokeWidth={2} className="text-emerald-600" aria-hidden /> : <Copy size={14} strokeWidth={1.75} aria-hidden />}
            {copied ? 'Copiado' : 'Copiar'}
          </button>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 text-[12px] font-medium text-gray-700 transition-colors hover:bg-gray-50 hover:text-gray-900"
          >
            <ExternalLink size={14} strokeWidth={1.75} aria-hidden />
            Abrir
          </a>
          <button
            type="button"
            aria-expanded={qrOpen}
            onClick={() => setQrOpen(o => !o)}
            className={cn(
              'inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-medium transition-colors',
              qrOpen ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50 hover:text-gray-900',
            )}
          >
            <QrCode size={14} strokeWidth={1.75} aria-hidden />
            QR
          </button>
        </div>
      </div>

      {qrOpen && (
        <div className={cn('nb-pop flex flex-col items-center gap-4 border-t border-gray-100 bg-gray-50/60 p-4', !stacked && 'sm:flex-row')}>
          <div className="rounded-xl border border-gray-200 bg-white p-3">
            <QRCodeCanvas ref={qrRef} value={url} size={132} marginSize={1} aria-label={`Código QR: ${label}`} />
          </div>
          <div className={cn('flex-1 text-center', !stacked && 'sm:text-left')}>
            <p className="text-[13px] font-medium text-gray-900">Escaneá para comprar</p>
            <p className="mt-0.5 text-[12px] text-gray-500">
              {poster
                ? 'Un cartel A4 en blanco y negro, listo para imprimir en cualquier impresora o achicar a A5 o A6 para las mesas.'
                : 'Usalo en flyers, historias o en la puerta del evento.'}
            </p>
            <div className={cn('mt-3 flex flex-wrap items-center justify-center gap-1.5', !stacked && 'sm:justify-start')}>
              <button
                type="button"
                onClick={poster ? () => void downloadPoster() : downloadQr}
                disabled={posterBusy}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-gray-900 px-3 text-[12px] font-medium text-white transition-colors hover:bg-gray-800 disabled:opacity-60"
              >
                <Download size={14} strokeWidth={1.75} aria-hidden />
                {poster ? (posterBusy ? 'Generando…' : 'Descargar cartel') : 'Descargar PNG'}
              </button>
              {poster && (
                <button
                  type="button"
                  onClick={downloadQr}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 text-[12px] font-medium text-gray-700 transition-colors hover:bg-gray-50 hover:text-gray-900"
                >
                  Solo el QR
                </button>
              )}
              {poster && (
                <QrSocialShareButton
                  data={{ ...poster, url }}
                  fileName={fileName}
                  onError={onError}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 text-[12px] font-medium text-gray-700 transition-colors hover:bg-gray-50 hover:text-gray-900"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {!hasCover && (
        <p className="flex items-center gap-2 border-t border-amber-100 bg-amber-50/70 px-4 py-2.5 text-[12px] text-amber-800">
          <AlertTriangle size={14} strokeWidth={1.75} className="shrink-0" aria-hidden />
          Este evento todavía no tiene portada: el link no va a estar disponible hasta que la cargues en Tienda.
        </p>
      )}
    </section>
  )
}
