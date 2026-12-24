'use client'

import { AlertTriangle, Check, Copy, Download, ExternalLink, Link2, MapPin } from 'lucide-react'
import { QRCodeCanvas } from 'qrcode.react'
import { useRef, useState, type ReactNode } from 'react'

import { ParkingMapsCard } from '@/components/organizer/tickets/ParkingMapsCard'
import { QrSocialShareButton } from '@/components/organizer/tickets/QrSocialShareButton'
import { type QrPosterData, downloadQrPoster } from '@/lib/shareQrPoster'

/** Sección con encabezado (ícono, título y bajada), como en Configuración › General. */
function SettingsSection({ icon, title, description, children }: { icon: ReactNode; title: string; description: string; children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
      <div className="flex items-center gap-3 border-b border-gray-100 px-5 py-4">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-500" aria-hidden>
          {icon}
        </span>
        <div className="min-w-0">
          <h2 className="text-[14px] font-medium text-gray-900">{title}</h2>
          <p className="text-[12px] text-gray-500">{description}</p>
        </div>
      </div>
      <div className="p-5">{children}</div>
    </section>
  )
}

const actionClass =
  'inline-flex h-9 items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 text-[13px] font-medium text-gray-700 transition-colors hover:bg-gray-50 hover:text-gray-900'

/** Configuración de Parking: el link de venta (con su QR) y dónde queda el estacionamiento. */
export function ParkingSettings({
  eventId,
  publicUrl,
  hasCover,
  fileName,
  mapsUrl,
  mapsResolved,
  onMapsSaved,
  onError,
  poster,
}: {
  eventId: string
  publicUrl: string
  hasCover: boolean
  fileName: string
  mapsUrl: string | null
  mapsResolved: string | null
  onMapsSaved: (url: string | null, resolved: string | null) => void
  onError: (msg: string) => void
  /** Datos de el cartel para imprimir para compartir; sin esto se descarga solo el QR. */
  poster?: Omit<QrPosterData, 'url'>
}) {
  const [copied, setCopied] = useState(false)
  const [posterBusy, setPosterBusy] = useState(false)
  const qrRef = useRef<HTMLCanvasElement>(null)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl)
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
      await downloadQrPoster({ ...poster, url: publicUrl }, `${fileName}-qr.png`)
    } catch {
      onError('No se pudo generar el cartel. Probá descargar solo el QR.')
    } finally {
      setPosterBusy(false)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      {publicUrl && (
        <SettingsSection
          icon={<Link2 size={15} strokeWidth={1.75} />}
          title="Link de venta"
          description="Donde los compradores reservan su lugar. Compartilo o imprimí el QR."
        >
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="mb-1.5 text-[12px] font-medium text-gray-700">Link</p>
              <div className="flex h-10 items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 pl-3.5 pr-1">
                <span className="min-w-0 flex-1 truncate text-[13px] text-gray-900" title={publicUrl}>
                  {publicUrl.replace(/^https?:\/\//, '')}
                </span>
                <button
                  type="button"
                  onClick={() => void copy()}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-white px-2.5 text-[12px] font-medium text-gray-700 shadow-[0_1px_2px_rgba(16,24,40,0.08)] ring-1 ring-gray-200 transition-colors hover:text-gray-900"
                >
                  {copied ? (
                    <Check size={13} strokeWidth={2} className="text-emerald-600" aria-hidden />
                  ) : (
                    <Copy size={13} strokeWidth={1.75} aria-hidden />
                  )}
                  {copied ? 'Copiado' : 'Copiar'}
                </button>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <a href={publicUrl} target="_blank" rel="noopener noreferrer" className={actionClass}>
                  <ExternalLink size={14} strokeWidth={1.75} aria-hidden />
                  Abrir
                </a>
                <button
                  type="button"
                  onClick={poster ? () => void downloadPoster() : downloadQr}
                  disabled={posterBusy}
                  className={`${actionClass} disabled:opacity-60`}
                >
                  <Download size={14} strokeWidth={1.75} aria-hidden />
                  {poster ? (posterBusy ? 'Generando…' : 'Descargar cartel') : 'Descargar QR'}
                </button>
                {poster && (
                  <button type="button" onClick={downloadQr} className={actionClass}>
                    Solo el QR
                  </button>
                )}
                {poster && (
                  <QrSocialShareButton data={{ ...poster, url: publicUrl }} fileName={fileName} onError={onError} className={actionClass} />
                )}
              </div>
            </div>
            <div className="flex shrink-0 justify-center rounded-xl border border-gray-200 bg-white p-2.5">
              <QRCodeCanvas ref={qrRef} value={publicUrl} size={112} marginSize={1} aria-label="Código QR del link de venta de parking" />
            </div>
          </div>
          {!hasCover && (
            <p className="mt-4 flex items-start gap-2 rounded-xl border border-amber-100 bg-amber-50/70 px-3.5 py-2.5 text-[12px] text-amber-800">
              <AlertTriangle size={14} strokeWidth={1.75} className="mt-px shrink-0" aria-hidden />
              Este evento todavía no tiene portada: el link no va a estar disponible hasta que la cargues en Tienda.
            </p>
          )}
        </SettingsSection>
      )}

      <SettingsSection
        icon={<MapPin size={15} strokeWidth={1.75} />}
        title="Ubicación del estacionamiento"
        description="El comprador ve este mapa en la página de venta."
      >
        <ParkingMapsCard
          embedded
          eventId={eventId}
          initialUrl={mapsUrl}
          initialResolvedUrl={mapsResolved}
          onSaved={onMapsSaved}
          onError={onError}
        />
      </SettingsSection>
    </div>
  )
}
