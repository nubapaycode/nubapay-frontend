'use client'

import { ArrowLeft, Check, Download, Gift, UserRound } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { OrganizerToolHeading } from '@/components/organizer/OrganizerToolHeading'
import { Button } from '@/components/ui/Button'
import { PaginationBar } from '@/components/ui/PaginationBar'
import {
  type Courtesy,
  type CourtesyBatch,
  type CourtesyKind,
  createCourtesy,
  createCourtesyBatch,
  fetchCourtesies,
  fetchCourtesyBatchCodes,
  fetchCourtesyBatches,
} from '@/lib/courtesies'
import { courtesyPdf, downloadBlob, safeFileName, zipFiles } from '@/lib/courtesyQrPdf'
import { hasModule } from '@/lib/modules'
import { fetchTickets, type WorkspaceTicket } from '@/lib/organizerWorkspace'
import { type ParkingLot, fetchParkingLots } from '@/lib/parkingLots'
import { cn } from '@/lib/utils'

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-[14px] text-gray-900 shadow-[0_1px_2px_rgba(16,24,40,0.04)] outline-none transition-[border-color,box-shadow] placeholder:text-gray-400 focus:border-gray-400 focus:shadow-[0_0_0_3px_rgba(17,24,39,0.06)]'
const labelClass = 'text-[13px] font-semibold text-gray-700'

const MAX_BATCH = 500
const PAGE_SIZE = 10

/** Estado de la cortesía en la lista: si ya se usó el QR. */
const COURTESY_STATUS: Record<string, { label: string; className: string }> = {
  paid: { label: 'Sin usar', className: 'text-gray-500' },
  partially_delivered: { label: 'Usada en parte', className: 'text-emerald-700' },
  delivered: { label: 'Usada', className: 'text-emerald-700' },
  cancelled: { label: 'Anulada', className: 'text-red-600' },
}

/** "25 nov, 18:14": corto y en 24 h. */
function shortDate(iso: string, timeZone?: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const date = d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short', timeZone }).replace('.', '')
  const time = d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone })
  return `${date}, ${time}`
}

/** La vigencia de las cortesías es siempre en hora argentina, sin importar dónde esté el navegador. */
const AR_TZ = 'America/Argentina/Buenos_Aires'
/** Argentina no tiene horario de verano: UTC-3 todo el año. */
const AR_OFFSET = '-03:00'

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

/** Estado de la vigencia en la lista de lotes: "Vencido 12 dic, 18:00", "Vence …" o "Desde …". */
function validityStatus(b: { valid_from: string | null; valid_until: string | null }, now = Date.now()): { text: string; expired: boolean } | null {
  const until = b.valid_until ? new Date(b.valid_until).getTime() : NaN
  const from = b.valid_from ? new Date(b.valid_from).getTime() : NaN
  if (!Number.isNaN(until) && now > until) return { text: `Venció ${shortDate(b.valid_until as string, AR_TZ)}`, expired: true }
  if (!Number.isNaN(from) && now < from) return { text: `Desde ${shortDate(b.valid_from as string, AR_TZ)}`, expired: false }
  if (!Number.isNaN(until)) return { text: `Vence ${shortDate(b.valid_until as string, AR_TZ)}`, expired: false }
  return null
}

/** `datetime-local` ("2026-12-12T18:00") es hora de Argentina → ISO en UTC, o undefined si está vacío. */
function localInputToIso(value: string): string | undefined {
  if (!value) return undefined
  const withSeconds = value.length === 16 ? `${value}:00` : value
  const d = new Date(`${withSeconds}${AR_OFFSET}`)
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString()
}

/** Campo con su etiqueta; el error (o la ayuda) va debajo, fuera del label para no ensuciar su nombre. */
function Field({
  label,
  below,
  className,
  children,
}: {
  label: React.ReactNode
  below?: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label className="flex flex-col gap-1.5">
        <span className={labelClass}>{label}</span>
        {children}
      </label>
      {below}
    </div>
  )
}

/** Arma un PDF por QR del lote y descarga la carpeta .zip con todos. */
async function downloadBatchZip(eventId: string, batchId: string): Promise<string | null> {
  const r = await fetchCourtesyBatchCodes(eventId, batchId)
  if (!r.ok) return r.error
  const { batch, codes, eventStartsAt } = r.data
  if (codes.length === 0) return 'El lote no tiene cortesías'
  const kindLabel = batch.kind === 'parking' ? 'Parking' : 'Entrada'
  const starts = eventStartsAt ? new Date(eventStartsAt) : null
  const dateLine =
    starts && !Number.isNaN(starts.getTime())
      ? starts.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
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
          item: `${kindLabel} · ${batch.item}`,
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

const EMPTY_PERSON = { name: '', email: '', phone: '', plate: '', dni: '', quantity: '1' }

type Mode = 'batch' | 'person'

/**
 * Cortesías: entradas o lugares de parking sin cargo.
 *
 * - Por cantidad (la principal): se elige evento, playa, tipo y cuántas; se generan N QR sin nombre y se
 *   descarga una carpeta .zip con un PDF por QR para repartir.
 * - A nombre de alguien (botón): una cortesía con nombre y email; le llega el QR por mail.
 *
 * En un estacionamiento las dos van a una playa (sin playas creadas, la principal).
 * - En un evento: `eventId` es el evento.
 * - En el panel del estacionamiento: `eventId` es el base (lista las de todos sus eventos) y `events` son los
 *   eventos para elegir a cuál van las cortesías.
 */
export function CourtesyView({
  eventId,
  modules,
  events,
}: {
  eventId: string
  /** Módulos habilitados: parking y/o entradas (tickets). */
  modules: readonly string[] | null | undefined
  events?: { id: string; name: string }[]
}) {
  const kinds = useMemo(
    () =>
      [
        hasModule(modules, 'parking') ? ({ key: 'parking', label: 'Parking' } as const) : null,
        hasModule(modules, 'tickets') ? ({ key: 'ticket', label: 'Entrada' } as const) : null,
      ].filter(Boolean) as { key: CourtesyKind; label: string }[],
    [modules],
  )
  const [mode, setMode] = useState<Mode>('batch')
  const [kind, setKind] = useState<CourtesyKind | null>(kinds[0]?.key ?? null)
  const [targetEventId, setTargetEventId] = useState(events ? '' : eventId)
  const [types, setTypes] = useState<WorkspaceTicket[] | null>(null)
  const [ticketId, setTicketId] = useState('')
  const [lots, setLots] = useState<ParkingLot[]>([])
  const [lotId, setLotId] = useState('')
  const [person, setPerson] = useState(EMPTY_PERSON)
  const [batchQty, setBatchQty] = useState('10')
  const [batchLabel, setBatchLabel] = useState('')
  const [batchFrom, setBatchFrom] = useState('')
  const [batchUntil, setBatchUntil] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<{ message: string; field?: string } | null>(null)
  const [sent, setSent] = useState<Courtesy | null>(null)
  const [sentBatch, setSentBatch] = useState<CourtesyBatch | null>(null)
  const [recent, setRecent] = useState<Courtesy[]>([])
  const [batches, setBatches] = useState<CourtesyBatch[]>([])
  const [downloading, setDownloading] = useState<string | null>(null)
  const [downloadError, setDownloadError] = useState('')
  const [whatsappEnabled, setWhatsappEnabled] = useState(false)
  const [reloadToken, setReloadToken] = useState(0)
  const [recentPage, setRecentPage] = useState(1)
  const [recentTotal, setRecentTotal] = useState(0)
  const [batchPage, setBatchPage] = useState(1)
  const [batchTotal, setBatchTotal] = useState(0)

  // Tipos del evento elegido (en parking incluye los heredados del estacionamiento).
  useEffect(() => {
    if (!kind || !targetEventId) return
    let cancelled = false
    void fetchTickets(targetEventId, kind).then(r => {
      if (cancelled) return
      const list = r.ok ? r.tickets : []
      setTypes(list)
      setTicketId(list[0]?.id ?? '')
    })
    return () => {
      cancelled = true
    }
  }, [kind, targetEventId])

  // Playas del estacionamiento del evento (vacío si el evento no es de un estacionamiento).
  useEffect(() => {
    const source = targetEventId || (events ? eventId : '')
    if (!source) return
    let cancelled = false
    void fetchParkingLots(source).then(r => {
      if (cancelled) return
      const list = r.ok ? r.data : []
      setLots(list)
      setLotId(prev => (list.some(l => l.id === prev) ? prev : (list.find(l => l.is_main) ?? list[0])?.id ?? ''))
    })
    return () => {
      cancelled = true
    }
  }, [targetEventId, eventId, events])

  useEffect(() => {
    let cancelled = false
    void fetchCourtesies(eventId, { page: recentPage, pageSize: PAGE_SIZE }).then(r => {
      if (cancelled || !r.ok) return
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
      if (cancelled || !r.ok) return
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

  const isParking = kind === 'parking'
  const showLots = isParking && lots.length > 0
  const clearFeedback = () => {
    setError(null)
    setSent(null)
    setSentBatch(null)
  }
  const set = (k: keyof typeof EMPTY_PERSON) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setPerson(p => ({ ...p, [k]: e.target.value }))
    clearFeedback()
  }

  const download = async (batchId: string) => {
    if (downloading) return
    setDownloading(batchId)
    setDownloadError('')
    const err = await downloadBatchZip(eventId, batchId)
    setDownloading(null)
    if (err) setDownloadError(err)
  }

  const submitPerson = async () => {
    if (!kind || !targetEventId || !ticketId || saving) return
    setSaving(true)
    clearFeedback()
    const r = await createCourtesy(targetEventId, {
      kind,
      ticket_id: ticketId,
      customer_name: person.name.trim(),
      customer_email: person.email.trim(),
      customer_phone: person.phone.trim() || undefined,
      ...(showLots && lotId ? { parking_lot_id: lotId } : {}),
      ...(isParking
        ? { vehicle_plate: person.plate.trim(), customer_dni: person.dni.trim() }
        : { quantity: Number(person.quantity) || 1 }),
    })
    setSaving(false)
    if (!r.ok) {
      setError({ message: r.error, field: r.field })
      return
    }
    setSent(r.data)
    setPerson(EMPTY_PERSON)
    setRecentPage(1)
    setReloadToken(n => n + 1)
  }

  const submitBatch = async () => {
    const quantity = Math.floor(Number(batchQty))
    if (!kind || !targetEventId || !ticketId || saving) return
    if (!(quantity >= 1 && quantity <= MAX_BATCH)) {
      setError({ message: `La cantidad va de 1 a ${MAX_BATCH}`, field: 'quantity' })
      return
    }
    const validFrom = localInputToIso(batchFrom)
    const validUntil = localInputToIso(batchUntil)
    if (validUntil && new Date(validUntil).getTime() <= Date.now()) {
      setError({ message: 'El vencimiento tiene que ser una fecha futura', field: 'valid_until' })
      return
    }
    if (validFrom && validUntil && new Date(validUntil).getTime() <= new Date(validFrom).getTime()) {
      setError({ message: 'El vencimiento tiene que ser posterior al inicio', field: 'valid_until' })
      return
    }
    setSaving(true)
    clearFeedback()
    const r = await createCourtesyBatch(targetEventId, {
      kind,
      ticket_id: ticketId,
      quantity,
      label: batchLabel.trim() || undefined,
      ...(validFrom ? { valid_from: validFrom } : {}),
      ...(validUntil ? { valid_until: validUntil } : {}),
      ...(showLots && lotId ? { parking_lot_id: lotId } : {}),
    })
    setSaving(false)
    if (!r.ok) {
      setError({ message: r.error, field: r.field })
      return
    }
    setSentBatch(r.data)
    setBatchLabel('')
    setBatchPage(1)
    setReloadToken(n => n + 1)
    // Las cortesías ya quedaron creadas: se descargan solas (y se pueden volver a bajar desde la lista).
    void download(r.data.id)
  }

  /** El error del servidor va debajo de su campo; si no corresponde a ninguno visible, arriba del botón. */
  const fieldError = (field: string) =>
    error?.field === field ? (
      <p role="alert" className="text-[12px] text-red-600">
        {error.message}
      </p>
    ) : null
  const visibleFields =
    mode === 'batch'
      ? ['quantity', 'label', 'valid_from', 'valid_until', ...(showLots ? ['parking_lot_id'] : [])]
      : [
          'quantity',
          'customer_name',
          'customer_email',
          'customer_phone',
          ...(isParking ? ['vehicle_plate', 'customer_dni'] : []),
          ...(showLots ? ['parking_lot_id'] : []),
        ]
  const generalError = error && (!error.field || !visibleFields.includes(error.field)) ? error.message : null
  const invalid = (field: string) => error?.field === field

  if (kinds.length === 0) {
    return (
      <div className="max-w-2xl">
        <OrganizerToolHeading title="Cortesías" description="Entradas o lugares de parking sin cargo." />
        <p className="rounded-2xl border border-dashed border-gray-300 bg-white px-5 py-10 text-center text-[13px] text-gray-500">
          Tu cuenta no tiene parking ni entradas habilitados.
        </p>
      </div>
    )
  }

  const switchMode = (next: Mode) => {
    setMode(next)
    clearFeedback()
  }

  return (
    <div className="max-w-5xl">
      <OrganizerToolHeading
        title={mode === 'batch' ? 'Cortesías' : 'Cortesía a nombre de alguien'}
        description={
          mode === 'batch'
            ? 'Elegí el evento, la playa y cuántas. Se genera un QR por cortesía y te bajás un PDF de cada uno para repartir.'
            : 'Una entrada o lugar de parking sin cargo a nombre de una persona. Le llega el QR por mail.'
        }
        actions={
          mode === 'batch' ? (
            <button
              type="button"
              onClick={() => switchMode('person')}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3.5 text-[13px] font-semibold text-gray-700 shadow-[0_1px_2px_rgba(16,24,40,0.04)] hover:border-gray-300 hover:text-gray-900"
            >
              <UserRound size={15} aria-hidden />A nombre de alguien
            </button>
          ) : (
            <button
              type="button"
              onClick={() => switchMode('batch')}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3.5 text-[13px] font-semibold text-gray-700 shadow-[0_1px_2px_rgba(16,24,40,0.04)] hover:border-gray-300 hover:text-gray-900"
            >
              <ArrowLeft size={15} aria-hidden />
              Cortesías por cantidad
            </button>
          )
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <form
          onSubmit={e => {
            e.preventDefault()
            void (mode === 'batch' ? submitBatch() : submitPerson())
          }}
          className="rounded-2xl border border-gray-200/80 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]"
        >
          {/* Qué se regala */}
          <fieldset className="space-y-4 p-5">
            <legend className="sr-only">Qué se regala</legend>

            {events && (
              <label className="flex flex-col gap-1.5">
                <span className={labelClass}>Evento</span>
                <select
                  className={inputClass}
                  value={targetEventId}
                  onChange={e => {
                    setTargetEventId(e.target.value)
                    setTypes(null)
                    clearFeedback()
                  }}
                >
                  <option value="">Elegí el evento</option>
                  {events.map(ev => (
                    <option key={ev.id} value={ev.id}>
                      {ev.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {kinds.length > 1 && (
              <div role="radiogroup" aria-label="Tipo de cortesía" className="grid grid-cols-2 gap-1 rounded-xl bg-[#F5F5F7] p-1">
                {kinds.map(k => (
                  <button
                    key={k.key}
                    type="button"
                    role="radio"
                    aria-checked={kind === k.key}
                    onClick={() => {
                      setKind(k.key)
                      setTypes(null)
                      clearFeedback()
                    }}
                    className={cn(
                      'rounded-lg py-2 text-[13px] font-semibold transition-colors',
                      kind === k.key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900',
                    )}
                  >
                    {k.label}
                  </button>
                ))}
              </div>
            )}

            {showLots && (
              <Field label="Playa" below={fieldError('parking_lot_id')}>
                <select
                  className={cn(inputClass, invalid('parking_lot_id') && 'border-red-300')}
                  value={lotId}
                  onChange={e => {
                    setLotId(e.target.value)
                    clearFeedback()
                  }}
                >
                  {lots.map(l => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </Field>
            )}

            <div className="flex flex-col gap-1.5">
              <span id="courtesy-type-label" className={labelClass}>
                {isParking ? 'Tipo de vehículo' : 'Tipo de entrada'}
              </span>
              {!targetEventId ? (
                <p className="text-[13px] text-gray-400">Primero elegí el evento.</p>
              ) : !types ? (
                <p className="text-[13px] text-gray-400">Cargando…</p>
              ) : types.length === 0 ? (
                <p className="text-[13px] text-gray-500">
                  {isParking ? 'Este evento no tiene tipos de vehículo.' : 'Este evento no tiene entradas.'}
                </p>
              ) : (
                <div role="radiogroup" aria-labelledby="courtesy-type-label" className="flex flex-wrap gap-2">
                  {types.map(t => (
                    <button
                      key={t.id}
                      type="button"
                      role="radio"
                      aria-checked={ticketId === t.id}
                      onClick={() => setTicketId(t.id)}
                      className={cn(
                        'h-9 rounded-lg border px-3.5 text-[13px] font-semibold transition-colors',
                        ticketId === t.id
                          ? 'border-gray-900 bg-gray-900 text-white'
                          : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:text-gray-900',
                      )}
                    >
                      {t.name}
                      {!t.is_active && <span className="ml-1 font-normal opacity-60">(pausado)</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {mode === 'batch' ? (
              <>
              <div className="grid gap-4 sm:grid-cols-[160px_minmax(0,1fr)]">
                <Field label="Cantidad" below={fieldError('quantity')}>
                  <input
                    className={cn(inputClass, invalid('quantity') && 'border-red-300')}
                    type="number"
                    min={1}
                    max={MAX_BATCH}
                    value={batchQty}
                    onChange={e => {
                      setBatchQty(e.target.value)
                      clearFeedback()
                    }}
                  />
                </Field>
                <Field
                  label={
                    <>
                      Para quién <span className="font-normal text-gray-400">(opcional)</span>
                    </>
                  }
                  below={fieldError('label') ?? <span className="text-[12px] text-gray-400">Sale en cada PDF. Ej.: Sponsor, Prensa.</span>}
                >
                  <input
                    className={cn(inputClass, invalid('label') && 'border-red-300')}
                    value={batchLabel}
                    maxLength={150}
                    onChange={e => {
                      setBatchLabel(e.target.value)
                      clearFeedback()
                    }}
                    autoComplete="off"
                  />
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label={
                    <>
                      Válida desde <span className="font-normal text-gray-400">(opcional)</span>
                    </>
                  }
                  below={fieldError('valid_from') ?? <span className="text-[12px] text-gray-400">Hora de Argentina. Antes de esta hora el QR no entra.</span>}
                >
                  <input
                    className={cn(inputClass, invalid('valid_from') && 'border-red-300')}
                    type="datetime-local"
                    value={batchFrom}
                    onChange={e => {
                      setBatchFrom(e.target.value)
                      clearFeedback()
                    }}
                  />
                </Field>
                <Field
                  label={
                    <>
                      Válida hasta <span className="font-normal text-gray-400">(opcional)</span>
                    </>
                  }
                  below={fieldError('valid_until') ?? <span className="text-[12px] text-gray-400">Hora de Argentina. Pasada esta hora el escáner dice «vencido».</span>}
                >
                  <input
                    className={cn(inputClass, invalid('valid_until') && 'border-red-300')}
                    type="datetime-local"
                    value={batchUntil}
                    onChange={e => {
                      setBatchUntil(e.target.value)
                      clearFeedback()
                    }}
                  />
                </Field>
              </div>
              </>
            ) : isParking ? (
              <Field label="Patente" below={fieldError('vehicle_plate')}>
                <input
                  className={cn(inputClass, 'uppercase', invalid('vehicle_plate') && 'border-red-300')}
                  value={person.plate}
                  onChange={set('plate')}
                  placeholder="AB123CD"
                  autoComplete="off"
                />
              </Field>
            ) : (
              <Field label="Cantidad" className="sm:max-w-[160px]" below={fieldError('quantity')}>
                <input
                  className={cn(inputClass, invalid('quantity') && 'border-red-300')}
                  type="number"
                  min={1}
                  max={20}
                  value={person.quantity}
                  onChange={set('quantity')}
                />
              </Field>
            )}
          </fieldset>

          {/* Para quién */}
          {mode === 'person' && (
            <fieldset className="grid gap-4 border-t border-gray-100 p-5 sm:grid-cols-2">
              <legend className="sr-only">Para quién</legend>
              <p className="text-[13px] font-semibold text-gray-900 sm:col-span-2">Para quién</p>
              <Field label="Nombre y apellido" className={cn(!isParking && 'sm:col-span-2')} below={fieldError('customer_name')}>
                <input
                  className={cn(inputClass, invalid('customer_name') && 'border-red-300')}
                  value={person.name}
                  onChange={set('name')}
                  autoComplete="off"
                />
              </Field>
              {isParking && (
                <Field label="DNI del titular" below={fieldError('customer_dni')}>
                  <input
                    className={cn(inputClass, invalid('customer_dni') && 'border-red-300')}
                    inputMode="numeric"
                    value={person.dni}
                    onChange={set('dni')}
                    autoComplete="off"
                  />
                </Field>
              )}
              <Field label="Email" below={fieldError('customer_email') ?? <span className="text-[12px] text-gray-400">Le llega el QR acá.</span>}>
                <input
                  className={cn(inputClass, invalid('customer_email') && 'border-red-300')}
                  type="email"
                  value={person.email}
                  onChange={set('email')}
                  autoComplete="off"
                />
              </Field>
              <Field
                label={
                  <>
                    {whatsappEnabled ? 'Celular' : 'Teléfono'} <span className="font-normal text-gray-400">(opcional)</span>
                  </>
                }
                below={
                  fieldError('customer_phone') ??
                  (whatsappEnabled ? <span className="text-[12px] text-gray-400">Si lo cargás, también le llega el QR por WhatsApp.</span> : null)
                }
              >
                <input
                  className={cn(inputClass, invalid('customer_phone') && 'border-red-300')}
                  type="tel"
                  value={person.phone}
                  onChange={set('phone')}
                  autoComplete="off"
                />
              </Field>
            </fieldset>
          )}

          <div className="space-y-3 border-t border-gray-100 p-5">
            {generalError && (
              <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700">
                {generalError}
              </p>
            )}
            {sent && mode === 'person' && (
              <p role="status" className="flex items-start gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-[13px] text-emerald-800">
                <Check size={16} className="mt-px shrink-0" aria-hidden />
                <span>
                  Cortesía generada{sent.order_number != null ? ` (#${sent.order_number})` : ''}: le mandamos el QR a{' '}
                  <strong className="font-semibold">{sent.customer_email}</strong>
                  {sent.whatsapp ? ' y por WhatsApp' : ''}.
                </span>
              </p>
            )}
            {sentBatch && mode === 'batch' && (
              <p role="status" className="flex items-start gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-[13px] text-emerald-800">
                <Check size={16} className="mt-px shrink-0" aria-hidden />
                <span>
                  Generamos {sentBatch.quantity} {sentBatch.quantity === 1 ? 'cortesía' : 'cortesías'}
                  {sentBatch.parking_lot_name ? ` para ${sentBatch.parking_lot_name}` : ''}.{' '}
                  {downloading === sentBatch.id ? (
                    'Armando los PDF…'
                  ) : (
                    <button type="button" onClick={() => void download(sentBatch.id)} className="font-semibold underline">
                      Descargar de nuevo
                    </button>
                  )}
                </span>
              </p>
            )}
            <Button
              type="submit"
              loading={saving}
              disabled={!targetEventId || !ticketId}
              className="w-full"
            >
              <span className="inline-flex items-center gap-1.5">
                <Gift size={15} aria-hidden />
                {mode === 'batch'
                  ? Math.floor(Number(batchQty)) === 1
                    ? 'Generar 1 cortesía y descargar'
                    : Number(batchQty) > 1
                      ? `Generar ${Math.floor(Number(batchQty))} cortesías y descargar`
                      : 'Generar cortesías y descargar'
                  : 'Generar cortesía'}
              </span>
            </Button>
          </div>
        </form>

        {mode === 'batch' ? (
          <section aria-labelledby="recent-batches" className="min-w-0">
            <h2 id="recent-batches" className="mb-3 text-[14px] font-semibold text-gray-900">
              Lotes
            </h2>
            {downloadError && (
              <p role="alert" className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700">
                {downloadError}
              </p>
            )}
            {batches.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-gray-200 bg-white px-5 py-10 text-center text-[13px] text-gray-400">
                Todavía no generaste cortesías por cantidad.
              </p>
            ) : (
              <ul className="divide-y divide-gray-100 rounded-2xl border border-gray-200/80 bg-white">
                {batches.map(b => {
                  const validity = validityStatus(b)
                  return (
                  <li key={b.id} className="flex items-center gap-3 px-4 py-3.5">
                    <div className="min-w-0 flex-1">
                      <p className="flex items-baseline gap-2 text-[14px]">
                        <span className="truncate font-semibold text-gray-900">
                          {b.quantity} × {b.item}
                        </span>
                        {b.parking_lot_name && <span className="shrink-0 text-[13px] font-semibold text-gray-500">{b.parking_lot_name}</span>}
                      </p>
                      <p className="mt-0.5 truncate text-[13px] text-gray-500">
                        {[b.label, events ? b.event_name : null, `${b.used} de ${b.quantity} usadas`, b.created_at ? shortDate(b.created_at) : null]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                      {validity && (
                        <p className={cn('mt-0.5 truncate text-[12px] font-semibold', validity.expired ? 'text-red-600' : 'text-gray-500')}>
                          {validity.text}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => void download(b.id)}
                      disabled={downloading !== null}
                      aria-label={`Descargar los QR de ${b.quantity} × ${b.item}`}
                      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-gray-200 px-3 text-[12px] font-semibold text-gray-700 hover:border-gray-300 hover:text-gray-900 disabled:opacity-50"
                    >
                      <Download size={14} aria-hidden />
                      {downloading === b.id ? 'Armando…' : 'PDFs'}
                    </button>
                  </li>
                  )
                })}
              </ul>
            )}
            {batchTotal > PAGE_SIZE && (
              <div className="mt-4 flex justify-center">
                <PaginationBar page={batchPage} pageSize={PAGE_SIZE} total={batchTotal} onPageChange={setBatchPage} />
              </div>
            )}
          </section>
        ) : (
          <section aria-labelledby="recent-courtesies" className="min-w-0">
            <h2 id="recent-courtesies" className="mb-3 text-[14px] font-semibold text-gray-900">
              Cortesías a nombre
            </h2>
            {recent.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-gray-200 bg-white px-5 py-10 text-center text-[13px] text-gray-400">
                Todavía no generaste cortesías a nombre de alguien.
              </p>
            ) : (
              <ul className="divide-y divide-gray-100 rounded-2xl border border-gray-200/80 bg-white">
                {recent.map(c => {
                  const status = COURTESY_STATUS[c.status]
                  return (
                    <li key={c.id} className="flex items-start gap-3 px-4 py-3.5">
                      <div className="min-w-0 flex-1">
                        <p className="flex items-baseline gap-2 text-[14px]">
                          <span className="truncate font-semibold text-gray-900">{c.customer_name}</span>
                          {c.vehicle_plate && (
                            <span className="shrink-0 font-semibold uppercase tabular-nums tracking-wide text-gray-500">{c.vehicle_plate}</span>
                          )}
                        </p>
                        <p className="mt-0.5 truncate text-[13px] text-gray-500">
                          {[
                            c.item && (c.quantity > 1 ? `${c.quantity} × ${c.item}` : c.item),
                            c.parking_lot_name,
                            events ? c.event_name : null,
                            c.customer_email,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        {status && <p className={cn('text-[12px] font-semibold', status.className)}>{status.label}</p>}
                        <p className="mt-0.5 text-[12px] tabular-nums text-gray-400">
                          {[c.order_number != null ? `#${c.order_number}` : null, c.created_at ? shortDate(c.created_at) : null]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
            {recentTotal > PAGE_SIZE && (
              <div className="mt-4 flex justify-center">
                <PaginationBar page={recentPage} pageSize={PAGE_SIZE} total={recentTotal} onPageChange={setRecentPage} />
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  )
}
