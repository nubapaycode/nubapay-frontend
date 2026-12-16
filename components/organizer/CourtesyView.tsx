'use client'

import { Download, Gift, Layers, UserRound } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { CourtesyFormDrawer, type CourtesyMode } from '@/components/organizer/courtesies/CourtesyFormDrawer'
import { ORGANIZER_MOTION_CSS } from '@/components/organizer/motionStyles'
import { usePageTitleClass } from '@/components/organizer/PageTitleContext'
import { FaceAvatar } from '@/components/ui/FaceAvatar'
import { PaginationBar } from '@/components/ui/PaginationBar'
import {
  COURTESY_KIND_LABEL,
  type Courtesy,
  type CourtesyBatch,
  type CourtesyKind,
  courtesyContents,
  fetchCourtesies,
  fetchCourtesyBatchCodes,
  fetchCourtesyBatches,
} from '@/lib/courtesies'
import { courtesyPdf, downloadBlob, safeFileName, zipFiles } from '@/lib/courtesyQrPdf'
import { parseApiDate } from '@/lib/dateTime'
import { hasModule } from '@/lib/modules'
import { organizerAccentFilledButtonStyle } from '@/lib/organizerAccentCss'
import { cn } from '@/lib/utils'
import { SkeletonRegion, TableSkeleton, TabsSkeleton } from '@/components/organizer/skeletons'

/** Estado de la cortesía a nombre: si ya se usó el QR. */
const COURTESY_STATUS: Record<string, { label: string; dot: string; badge: string }> = {
  paid: { label: 'Sin usar', dot: 'bg-gray-300', badge: 'bg-gray-100 text-gray-600' },
  partially_delivered: { label: 'Usada en parte', dot: 'bg-violet-400', badge: 'bg-violet-50 text-violet-800' },
  delivered: { label: 'Usada', dot: 'bg-emerald-500', badge: 'bg-emerald-50 text-emerald-800' },
  cancelled: { label: 'Anulada', dot: 'bg-red-400', badge: 'bg-red-50 text-red-700' },
}

const PAGE_SIZE = 10

/** "25 nov, 18:14": corto y en 24 h. */
function shortDate(iso: string | null, timeZone?: string): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  const date = d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short', timeZone }).replace('.', '')
  const time = d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone })
  return `${date}, ${time}`
}

/** La vigencia de las cortesías es siempre en hora argentina, sin importar dónde esté el navegador. */
const AR_TZ = 'America/Argentina/Buenos_Aires'

/** "12/12/2026, 18:00" en 24 h, hora argentina. */
function fullDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString('es-AR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: AR_TZ,
  })
}

/** Vigencia de un lote para el PDF: "Válida desde … hasta …". Null si no tiene. */
function validityText(b: { valid_from: string | null; valid_until: string | null }): string | null {
  const from = b.valid_from ? fullDate(b.valid_from) : ''
  const until = b.valid_until ? fullDate(b.valid_until) : ''
  if (from && until) return `Válida desde ${from} hasta ${until}`
  if (until) return `Válida hasta ${until}`
  if (from) return `Válida desde ${from}`
  return null
}

/** Estado de la vigencia en la lista de lotes: "Venció 12 dic, 18:00", "Vence …" o "Desde …". */
function validityStatus(b: { valid_from: string | null; valid_until: string | null }, now = Date.now()): { text: string; expired: boolean } | null {
  const until = b.valid_until ? new Date(b.valid_until).getTime() : NaN
  const from = b.valid_from ? new Date(b.valid_from).getTime() : NaN
  if (!Number.isNaN(until) && now > until) return { text: `Venció ${shortDate(b.valid_until, AR_TZ)}`, expired: true }
  if (!Number.isNaN(from) && now < from) return { text: `Desde ${shortDate(b.valid_from, AR_TZ)}`, expired: false }
  if (!Number.isNaN(until)) return { text: `Vence ${shortDate(b.valid_until, AR_TZ)}`, expired: false }
  return null
}

/** Arma un PDF por QR del lote y descarga la carpeta .zip con todos. */
async function downloadBatchZip(eventId: string, batchId: string): Promise<string | null> {
  const r = await fetchCourtesyBatchCodes(eventId, batchId)
  if (!r.ok) return r.error
  const { batch, codes, eventStartsAt } = r.data
  if (codes.length === 0) return 'El lote no tiene cortesías'
  const starts = eventStartsAt ? parseApiDate(eventStartsAt) : null
  const dateLine =
    starts && !Number.isNaN(starts.getTime())
      ? starts.toLocaleDateString('es-AR', { timeZone: AR_TZ, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
      : null
  const pad = String(codes.length).length
  try {
    const files = []
    for (const [i, c] of codes.entries()) {
      files.push({
        name: `cortesia-${String(i + 1).padStart(pad, '0')}${c.order_number != null ? `-pedido-${c.order_number}` : ''}.pdf`,
        data: await courtesyPdf({
          qr: c.qr,
          eventName: batch.event_name ?? 'Evento',
          item: `${COURTESY_KIND_LABEL[batch.kind]} · ${batch.item}`,
          ...(batch.kind === 'product' ? { note: 'Presentá este QR para retirarlo. Vale por una unidad.' } : {}),
          lotName: batch.parking_lot_name,
          label: batch.label,
          dateLine: dateLine ? dateLine.charAt(0).toUpperCase() + dateLine.slice(1) : null,
          validityLine: validityText(batch),
          footer: `Cortesía ${i + 1} de ${codes.length}${c.order_number != null ? ` · #${c.order_number}` : ''}`,
        }),
      })
    }
    const name = ['cortesias', batch.event_name, batch.parking_lot_name, batch.label].filter(Boolean).join(' ')
    downloadBlob(await zipFiles(files), `${safeFileName(name)}.zip`)
    return null
  } catch {
    return 'No se pudieron armar los PDF'
  }
}

function UsageBar({ used, total }: { used: number; total: number }) {
  const pct = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0
  return (
    <div className="min-w-0">
      <p className="text-[12px] tabular-nums text-gray-700">
        {used} <span className="text-gray-400">de {total}</span>
      </p>
      <div className="mt-1 h-1 w-full max-w-[96px] overflow-hidden rounded-full bg-gray-100">
        <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

const BATCH_GRID = 'md:grid-cols-[minmax(180px,1.4fr)_minmax(120px,1fr)_120px_112px_96px] md:gap-x-5'
const PERSON_GRID = 'md:grid-cols-[minmax(200px,1.4fr)_minmax(140px,1fr)_120px_112px] md:gap-x-5'

/**
 * Cortesías: entradas, lugares de parking o productos del catálogo sin cargo.
 * Lista los lotes (QR sin nombre, se reparten como PDF) y las cortesías a nombre de alguien;
 * las dos se generan desde un drawer lateral.
 * - En un evento: `eventId` es el evento.
 * - En el panel del estacionamiento: `eventId` es el base (lista las de todos sus eventos) y `events` son los
 *   eventos para elegir a cuál van las cortesías.
 */
/** Tabla de lotes en gris (se usa también antes de saber los módulos del evento). */
export function CourtesyTableSkeleton({ withTabs = false }: { withTabs?: boolean }) {
  return (
    <SkeletonRegion label="Cargando cortesías">
      {withTabs && <TabsSkeleton className="mb-4" tabs={['w-14', 'w-20']} actions={['w-40', 'w-40']} />}
      <TableSkeleton
        grid={BATCH_GRID}
        rows={5}
        header={['w-20', 'w-16', 'w-12', 'w-12', '']}
        cells={[
          { type: 'stack', w: ['w-28', 'w-24', 'w-32'], w2: ['w-20', 'w-24', 'w-16'] },
          { type: 'text', w: ['w-24', 'w-20', 'w-28'] },
          { type: 'bar', w: 'w-12' },
          { type: 'text', w: 'w-20' },
          { type: 'text', w: 'w-14', align: 'right' },
        ]}
      />
    </SkeletonRegion>
  )
}

export function CourtesyView({
  eventId,
  modules,
  events,
}: {
  eventId: string
  /** Módulos habilitados: parking, entradas (tickets) y/o catálogo. */
  modules: readonly string[] | null | undefined
  events?: { id: string; name: string }[]
}) {
  const pageTitleClass = usePageTitleClass()
  const kinds = useMemo(
    () =>
      [
        hasModule(modules, 'parking') ? ({ key: 'parking', label: 'Parking' } as const) : null,
        hasModule(modules, 'tickets') ? ({ key: 'ticket', label: 'Entrada' } as const) : null,
        hasModule(modules, 'catalogo') ? ({ key: 'product', label: 'Producto' } as const) : null,
      ].filter(Boolean) as { key: CourtesyKind; label: string }[],
    [modules],
  )
  /** Pestaña elegida; mientras no se elija, se abre la que tiene contenido. */
  const [chosenTab, setTab] = useState<CourtesyMode | null>(null)
  const [drawer, setDrawer] = useState<CourtesyMode | null>(null)
  const [lastMode, setLastMode] = useState<CourtesyMode>('batch')
  const [recent, setRecent] = useState<Courtesy[] | null>(null)
  const [batches, setBatches] = useState<CourtesyBatch[] | null>(null)
  const [whatsappEnabled, setWhatsappEnabled] = useState(false)
  const [downloading, setDownloading] = useState<string | null>(null)
  const [downloadError, setDownloadError] = useState('')
  const [reloadToken, setReloadToken] = useState(0)
  const [freshId, setFreshId] = useState<string | null>(null)
  const [recentPage, setRecentPage] = useState(1)
  const [recentTotal, setRecentTotal] = useState(0)
  const [batchPage, setBatchPage] = useState(1)
  const [batchTotal, setBatchTotal] = useState(0)

  useEffect(() => {
    let cancelled = false
    void fetchCourtesies(eventId, { page: recentPage, pageSize: PAGE_SIZE }).then(r => {
      if (cancelled) return
      if (!r.ok) {
        setRecent([])
        return
      }
      // Si la página quedó vacía (se achicó la lista), se vuelve a la última que tenga algo.
      if (r.data.courtesies.length === 0 && recentPage > 1) {
        setRecentPage(Math.max(1, Math.ceil(r.data.pagination.total / PAGE_SIZE)))
        return
      }
      setRecent(r.data.courtesies)
      setRecentTotal(r.data.pagination.total)
      setWhatsappEnabled(r.data.whatsappEnabled)
    })
    return () => {
      cancelled = true
    }
  }, [eventId, reloadToken, recentPage])

  useEffect(() => {
    let cancelled = false
    void fetchCourtesyBatches(eventId, { page: batchPage, pageSize: PAGE_SIZE }).then(r => {
      if (cancelled) return
      if (!r.ok) {
        setBatches([])
        return
      }
      if (r.data.batches.length === 0 && batchPage > 1) {
        setBatchPage(Math.max(1, Math.ceil(r.data.pagination.total / PAGE_SIZE)))
        return
      }
      setBatches(r.data.batches)
      setBatchTotal(r.data.pagination.total)
    })
    return () => {
      cancelled = true
    }
  }, [eventId, reloadToken, batchPage])

  const download = useCallback(
    async (batchId: string) => {
      if (downloading) return
      setDownloading(batchId)
      setDownloadError('')
      const err = await downloadBatchZip(eventId, batchId)
      setDownloading(null)
      if (err) setDownloadError(err)
    },
    [downloading, eventId],
  )

  const openDrawer = (mode: CourtesyMode) => {
    setLastMode(mode)
    setDrawer(mode)
  }

  if (kinds.length === 0) {
    return (
      <div className="max-w-2xl">
        <h1 className={cn('mb-4 text-[26px] font-medium tracking-tight text-gray-900', pageTitleClass)}>Cortesías</h1>
        <p className="rounded-2xl border border-dashed border-gray-300 bg-white px-5 py-10 text-center text-[13px] text-gray-500">
          Tu cuenta no tiene parking, entradas ni catálogo habilitados.
        </p>
      </div>
    )
  }

  const loading = recent === null || batches === null
  const nothingYet = !loading && batches.length === 0 && recent.length === 0
  const tab: CourtesyMode = chosenTab ?? (!loading && batches.length === 0 && recent.length > 0 ? 'person' : 'batch')
  const tabs: { key: CourtesyMode; label: string; count: number | null }[] = [
    { key: 'batch', label: 'Lotes', count: batches ? batchTotal : null },
    { key: 'person', label: 'A nombre', count: recent ? recentTotal : null },
  ]

  return (
    <div className="mx-auto w-full max-w-[1080px]">
      <style>{ORGANIZER_MOTION_CSS}</style>
      <h1 className={cn('mb-4 text-[26px] font-medium tracking-tight text-gray-900', pageTitleClass)}>Cortesías</h1>

      {/* Pestañas y acciones */}
      <div className="mb-4 flex flex-wrap-reverse items-end justify-between gap-x-3 border-b border-gray-200">
        <div role="tablist" aria-label="Tipo de cortesías" className="flex gap-1">
          {tabs.map(t => {
            const active = tab === t.key
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.key)}
                className={cn(
                  '-mb-px flex items-center gap-2 border-b-2 px-3 pb-2.5 pt-1 text-[13px] transition-colors',
                  active ? 'border-gray-900 font-medium text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-900',
                )}
              >
                {t.label}
                {t.count != null && t.count > 0 && (
                  <span
                    className={cn(
                      'rounded-md px-1.5 text-[11px] font-medium tabular-nums',
                      active ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-500',
                    )}
                  >
                    {t.count}
                  </span>
                )}
              </button>
            )
          })}
        </div>
        <div className="flex items-center gap-2 pb-2">
          <button
            type="button"
            onClick={() => openDrawer('person')}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 text-[13px] font-medium text-gray-700 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors hover:bg-gray-50 hover:text-gray-900"
          >
            <UserRound size={14} strokeWidth={1.75} aria-hidden />A nombre de alguien
          </button>
          <button
            type="button"
            onClick={() => openDrawer('batch')}
            style={organizerAccentFilledButtonStyle()}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-[13px] font-medium shadow-[0_1px_2px_rgba(16,24,40,0.08)] transition-[filter] hover:brightness-95"
          >
            <Gift size={14} strokeWidth={1.75} aria-hidden />
            Generar cortesías
          </button>
        </div>
      </div>

      {downloadError && (
        <p role="alert" className="mb-3 rounded-xl border border-red-100 bg-red-50/70 px-4 py-2.5 text-[13px] text-red-700">
          {downloadError}
        </p>
      )}

      {loading ? (
        <CourtesyTableSkeleton />
      ) : nothingYet ? (
        <div className="rounded-2xl border border-line bg-white px-6 py-12 shadow-card">
          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl bg-gray-50">
            <Gift size={20} strokeWidth={1.5} className="text-gray-300" aria-hidden />
          </div>
          <p className="text-center text-[15px] font-medium text-gray-900">Todavía no regalaste cortesías</p>
          <p className="mx-auto mt-1 max-w-[420px] text-center text-[13px] text-gray-400">
            Entradas, lugares de parking o productos sin cargo. Elegí cómo querés repartirlos.
          </p>
          <div className="mx-auto mt-6 grid max-w-[560px] gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => openDrawer('batch')}
              className="rounded-xl border border-gray-200 p-4 text-left transition-colors hover:border-gray-300 hover:bg-gray-50/60"
            >
              <Layers size={18} strokeWidth={1.5} className="text-gray-500" aria-hidden />
              <p className="mt-2.5 text-[13px] font-medium text-gray-900">Por cantidad</p>
              <p className="mt-0.5 text-[12px] text-gray-500">Generás varias de una y te bajás un PDF con QR por cada una.</p>
            </button>
            <button
              type="button"
              onClick={() => openDrawer('person')}
              className="rounded-xl border border-gray-200 p-4 text-left transition-colors hover:border-gray-300 hover:bg-gray-50/60"
            >
              <UserRound size={18} strokeWidth={1.5} className="text-gray-500" aria-hidden />
              <p className="mt-2.5 text-[13px] font-medium text-gray-900">A nombre de alguien</p>
              <p className="mt-0.5 text-[12px] text-gray-500">Una cortesía con nombre. Le llega el QR por mail.</p>
            </button>
          </div>
        </div>
      ) : tab === 'batch' ? (
        batches.length === 0 ? (
          <div className="rounded-2xl border border-line bg-white px-6 py-12 text-center shadow-card">
            <p className="text-[14px] font-medium text-gray-900">Todavía no generaste lotes</p>
            <p className="mt-1 text-[13px] text-gray-400">Generá varias cortesías de una y bajá los PDF para repartir.</p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
            <div className={cn('hidden border-b border-gray-100 bg-gray-50/70 px-4 py-2.5 text-[11px] font-medium text-gray-400 md:grid', BATCH_GRID)}>
              <span>Lote</span>
              <span>{events ? 'Evento' : 'Playa'}</span>
              <span>Usadas</span>
              <span>Creado</span>
              <span className="text-right">QR</span>
            </div>
            <ul className="divide-y divide-gray-100">
              {batches.map(b => {
                const validity = validityStatus(b)
                return (
                <li
                  key={b.id}
                  className={cn('grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 px-4 py-3.5 md:py-3', BATCH_GRID, freshId === b.id && 'nb-flash')}
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-gray-900">
                      {b.quantity} × {b.item}
                    </p>
                    <p className="truncate text-[12px] text-gray-500">
                      {[b.label ?? 'Sin destinatario', COURTESY_KIND_LABEL[b.kind]].join(' · ')}
                    </p>
                    {validity && (
                      <p className={cn('truncate text-[12px]', validity.expired ? 'text-red-600' : 'text-gray-500')}>{validity.text}</p>
                    )}
                  </div>
                  <span className="hidden truncate text-[13px] text-gray-600 md:block">
                    {(events ? b.event_name : b.parking_lot_name) ?? <span className="text-gray-300">—</span>}
                  </span>
                  <div className="col-span-2 row-start-2 md:col-span-1 md:row-start-auto">
                    <UsageBar used={b.used} total={b.quantity} />
                  </div>
                  <span className="hidden text-[12px] tabular-nums text-gray-500 md:block">{shortDate(b.created_at)}</span>
                  <div className="col-start-2 row-start-1 flex justify-end md:col-start-auto md:row-start-auto">
                    <button
                      type="button"
                      onClick={() => void download(b.id)}
                      disabled={downloading !== null}
                      aria-label={`Descargar los QR de ${b.quantity} × ${b.item}`}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 text-[12px] font-medium text-gray-700 transition-colors hover:bg-gray-50 hover:text-gray-900 disabled:opacity-50"
                    >
                      <Download size={13} strokeWidth={1.75} className={downloading === b.id ? 'animate-bounce' : ''} aria-hidden />
                      {downloading === b.id ? 'Armando…' : 'PDF'}
                    </button>
                  </div>
                </li>
                )
              })}
            </ul>
          </div>
        )
      ) : recent.length === 0 ? (
        <div className="rounded-2xl border border-line bg-white px-6 py-12 text-center shadow-card">
          <p className="text-[14px] font-medium text-gray-900">Todavía no hay cortesías a nombre</p>
          <p className="mt-1 text-[13px] text-gray-400">Regalale algo a una persona y le llega el QR por mail.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
          <div className={cn('hidden border-b border-gray-100 bg-gray-50/70 px-4 py-2.5 text-[11px] font-medium text-gray-400 md:grid', PERSON_GRID)}>
            <span>Persona</span>
            <span>Qué recibió</span>
            <span>Estado</span>
            <span className="text-right">Creada</span>
          </div>
          <ul className="divide-y divide-gray-100">
            {recent.map(c => {
              const st = COURTESY_STATUS[c.status]
              return (
                <li
                  key={c.id}
                  className={cn('grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5 px-4 py-3.5 md:py-3', PERSON_GRID, freshId === c.id && 'nb-flash')}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <FaceAvatar seed={c.customer_name || c.customer_email || c.id} size={30} />
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-gray-900">{c.customer_name ?? 'Sin nombre'}</p>
                      <p className="truncate text-[11.5px] text-gray-400">{c.customer_email}</p>
                    </div>
                  </div>
                  <span className="justify-self-end md:hidden">
                    {st && (
                      <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium', st.badge)}>
                        <span className={cn('size-1.5 rounded-full', st.dot)} aria-hidden />
                        {st.label}
                      </span>
                    )}
                  </span>
                  <div className="col-span-2 min-w-0 md:col-span-1">
                    <p className="truncate text-[13px] text-gray-700" title={courtesyContents(c) || undefined}>
                      {courtesyContents(c) || '—'}
                      {c.vehicle_plate && (
                        <span className="ml-1.5 font-medium uppercase tracking-wide text-gray-500">{c.vehicle_plate}</span>
                      )}
                    </p>
                    <p className="truncate text-[11.5px] text-gray-400">
                      {[c.parking_lot_name, events ? c.event_name : null, c.order_number != null ? `#${c.order_number}` : null]
                        .filter(Boolean)
                        .join(' · ') || '—'}
                    </p>
                  </div>
                  <span className="hidden md:block">
                    {st && (
                      <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium', st.badge)}>
                        <span className={cn('size-1.5 rounded-full', st.dot)} aria-hidden />
                        {st.label}
                      </span>
                    )}
                  </span>
                  <span className="hidden text-right text-[12px] tabular-nums text-gray-500 md:block">{shortDate(c.created_at)}</span>
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {!loading && !nothingYet && (tab === 'batch' ? batchTotal : recentTotal) > PAGE_SIZE && (
        <div className="mt-4 flex justify-center">
          {tab === 'batch' ? (
            <PaginationBar page={batchPage} pageSize={PAGE_SIZE} total={batchTotal} onPageChange={setBatchPage} />
          ) : (
            <PaginationBar page={recentPage} pageSize={PAGE_SIZE} total={recentTotal} onPageChange={setRecentPage} />
          )}
        </div>
      )}

      <CourtesyFormDrawer
        open={drawer !== null}
        mode={drawer ?? lastMode}
        onClose={() => setDrawer(null)}
        eventId={eventId}
        events={events}
        kinds={kinds}
        whatsappEnabled={whatsappEnabled}
        downloadingId={downloading}
        onDownload={id => void download(id)}
        onCreated={created => {
          setReloadToken(n => n + 1)
          if ('batch' in created) {
            setTab('batch')
            setBatchPage(1)
            setFreshId(created.batch.id)
            // Las cortesías ya quedaron creadas: se descargan solas (y se pueden volver a bajar desde la lista).
            void download(created.batch.id)
          } else {
            setTab('person')
            setRecentPage(1)
            setFreshId(created.courtesy.id)
          }
        }}
      />
    </div>
  )
}
