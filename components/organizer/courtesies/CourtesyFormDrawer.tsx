'use client'

import { DateTimeField } from '@/components/organizer/DateTimeField'
import { SelectField } from '@/components/ui/SelectField'
import { Check, Gift, Minus, Plus } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'

import { CourtesyProductPicker } from '@/components/organizer/courtesies/CourtesyProductPicker'
import { DrawerField, fieldClass } from '@/components/organizer/catalog/CatalogDrawerParts'
import { FormDrawer, drawerCancelClass, drawerPrimaryClass } from '@/components/organizer/FormDrawer'
import {
  type Courtesy,
  type CourtesyBatch,
  type CourtesyKind,
  type CourtesyProduct,
  createCourtesy,
  createCourtesyBatch,
  fetchCourtesyProducts,
} from '@/lib/courtesies'
import { organizerAccentFilledButtonStyle } from '@/lib/organizerAccentCss'
import { fetchTickets, type WorkspaceTicket } from '@/lib/organizerWorkspace'
import { type ParkingLot, fetchParkingLots } from '@/lib/parkingLots'
import { cn } from '@/lib/utils'

export const MAX_BATCH = 500
const QUICK_QTY = [10, 25, 50, 100]
/** Argentina no tiene horario de verano: UTC-3 todo el año. */
const AR_OFFSET = '-03:00'

/** `datetime-local` ("2026-12-12T18:00") es hora de Argentina; lo pasa a ISO en UTC, o undefined si está vacío. */
function localInputToIso(value: string): string | undefined {
  if (!value) return undefined
  const withSeconds = value.length === 16 ? `${value}:00` : value
  const d = new Date(`${withSeconds}${AR_OFFSET}`)
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString()
}

const EMPTY_PERSON = { name: '', email: '', phone: '', plate: '', dni: '', quantity: '1' }

export type CourtesyMode = 'batch' | 'person'

/** Opciones como pills (radios): tipo de cortesía y tipo de entrada / vehículo. */
function PillRadios<T extends string>({
  label,
  labelledBy,
  options,
  value,
  onChange,
}: {
  label?: string
  labelledBy?: string
  options: { key: T; label: ReactNode }[]
  value: T | null
  onChange: (v: T) => void
}) {
  return (
    <div role="radiogroup" aria-label={label} aria-labelledby={labelledBy} className="flex flex-wrap gap-2">
      {options.map(o => {
        const on = value === o.key
        return (
          <button
            key={o.key}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.key)}
            className={cn(
              'inline-flex h-9 items-center rounded-lg border px-3.5 text-[13px] font-medium transition-colors',
              on ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:text-gray-900',
            )}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

/**
 * Formulario de cortesías en un drawer lateral.
 * - `batch`: N QR sin nombre; al generarlos se descarga una carpeta .zip con un PDF por QR.
 * - `person`: una cortesía con nombre y email; le llega el QR por mail (y WhatsApp si está activo).
 * Queda abierto después de generar, listo para la siguiente.
 */
export function CourtesyFormDrawer({
  open,
  mode,
  onClose,
  eventId,
  events,
  kinds,
  whatsappEnabled,
  downloadingId,
  onDownload,
  onCreated,
}: {
  open: boolean
  mode: CourtesyMode
  onClose: () => void
  eventId: string
  events?: { id: string; name: string }[]
  kinds: { key: CourtesyKind; label: string }[]
  whatsappEnabled: boolean
  /** Lote que se está descargando (para el aviso de éxito). */
  downloadingId: string | null
  onDownload: (batchId: string) => void
  /** Se generó algo: la vista recarga las listas (y descarga el lote). */
  onCreated: (created: { batch: CourtesyBatch } | { courtesy: Courtesy }) => void
}) {
  const [kind, setKind] = useState<CourtesyKind | null>(kinds[0]?.key ?? null)
  const [targetEventId, setTargetEventId] = useState(events ? '' : eventId)
  const [types, setTypes] = useState<WorkspaceTicket[] | null>(null)
  const [ticketId, setTicketId] = useState('')
  /** Catálogo (solo si se regalan productos): en un lote se elige uno; a nombre, varios con su cantidad. */
  const [products, setProducts] = useState<CourtesyProduct[] | null>(null)
  const [productId, setProductId] = useState('')
  const [productQty, setProductQty] = useState<Record<string, number>>({})
  const [productsToken, setProductsToken] = useState(0)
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

  // Al cambiar de modo (abrir el otro formulario) se limpian los avisos.
  const [shownMode, setShownMode] = useState(mode)
  if (shownMode !== mode) {
    setShownMode(mode)
    setError(null)
    setSent(null)
    setSentBatch(null)
  }

  // Tipos del evento elegido (en parking incluye los heredados del estacionamiento).
  useEffect(() => {
    if (!kind || kind === 'product' || !targetEventId) return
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

  // Productos del evento elegido (con los heredados del estacionamiento). Se recargan después de generar: cambia
  // lo que queda de los que tienen tope de venta.
  useEffect(() => {
    if (kind !== 'product' || !targetEventId) return
    let cancelled = false
    void fetchCourtesyProducts(targetEventId).then(r => {
      if (cancelled) return
      setProducts(r.ok ? r.data : [])
      if (!r.ok) setError({ message: r.error })
    })
    return () => {
      cancelled = true
    }
  }, [kind, targetEventId, productsToken])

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

  const isParking = kind === 'parking'
  const isProduct = kind === 'product'
  const chosenProducts = Object.entries(productQty).map(([product_id, quantity]) => ({ product_id, quantity }))
  const ready = !isProduct ? Boolean(ticketId) : mode === 'batch' ? Boolean(productId) : chosenProducts.length > 0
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

  const submitPerson = async () => {
    if (!kind || !targetEventId || !ready || saving) return
    setSaving(true)
    clearFeedback()
    const r = await createCourtesy(targetEventId, {
      kind,
      ...(isProduct ? { items: chosenProducts } : { ticket_id: ticketId }),
      customer_name: person.name.trim(),
      customer_email: person.email.trim(),
      customer_phone: person.phone.trim() || undefined,
      ...(showLots && lotId ? { parking_lot_id: lotId } : {}),
      ...(isParking
        ? { vehicle_plate: person.plate.trim(), customer_dni: person.dni.trim() }
        : isProduct
          ? {}
          : { quantity: Number(person.quantity) || 1 }),
    })
    setSaving(false)
    if (!r.ok) {
      setError({ message: r.error, field: r.field })
      return
    }
    setSent(r.data)
    setPerson(EMPTY_PERSON)
    setProductQty({})
    setProductsToken(n => n + 1)
    onCreated({ courtesy: r.data })
  }

  const submitBatch = async () => {
    const quantity = Math.floor(Number(batchQty))
    if (!kind || !targetEventId || !ready || saving) return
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
      ...(isProduct ? { product_id: productId } : { ticket_id: ticketId }),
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
    setProductsToken(n => n + 1)
    onCreated({ batch: r.data })
  }

  /** El error del servidor va debajo de su campo; si no corresponde a ninguno visible, arriba de las acciones. */
  const fieldError = (field: string) => (error?.field === field ? error.message : undefined)
  const visibleFields =
    mode === 'batch'
      ? ['quantity', 'label', 'valid_from', 'valid_until', ...(showLots ? ['parking_lot_id'] : [])]
      : [
          isProduct ? 'items' : 'quantity',
          'customer_name',
          'customer_email',
          'customer_phone',
          ...(isParking ? ['vehicle_plate', 'customer_dni'] : []),
          ...(showLots ? ['parking_lot_id'] : []),
        ]
  const generalError = error && (!error.field || !visibleFields.includes(error.field)) ? error.message : null
  const invalid = (field: string) => error?.field === field

  const qtyNum = Math.floor(Number(batchQty))
  const submitLabel =
    mode === 'batch'
      ? qtyNum === 1
        ? 'Generar 1 cortesía y descargar'
        : qtyNum > 1
          ? `Generar ${qtyNum} cortesías y descargar`
          : 'Generar cortesías y descargar'
      : 'Generar cortesía'

  const bumpQty = (delta: number) => {
    setBatchQty(q => String(Math.min(MAX_BATCH, Math.max(1, (Math.floor(Number(q)) || 0) + delta))))
    clearFeedback()
  }

  return (
    <FormDrawer
      open={open}
      onClose={onClose}
      title={mode === 'batch' ? 'Generar cortesías' : 'Cortesía a nombre de alguien'}
      subtitle={
        mode === 'batch'
          ? 'Se genera un QR por cortesía y te bajás un PDF de cada uno para repartir.'
          : 'Le llega el QR por mail a la persona.'
      }
      footer={
        <>
          <button type="button" onClick={onClose} className={drawerCancelClass}>
            Cerrar
          </button>
          <button
            type="submit"
            form="courtesy-form"
            disabled={saving || !targetEventId || !ready}
            style={organizerAccentFilledButtonStyle()}
            className={drawerPrimaryClass}
          >
            <Gift size={15} strokeWidth={1.75} aria-hidden />
            {saving ? 'Generando…' : submitLabel}
          </button>
        </>
      }
    >
      <form
        id="courtesy-form"
        onSubmit={e => {
          e.preventDefault()
          void (mode === 'batch' ? submitBatch() : submitPerson())
        }}
        className="space-y-6"
      >
        {/* Qué se regala. `min-w-0`: un fieldset no se achica solo y un nombre largo ensancharía el drawer. */}
        <fieldset className="min-w-0 space-y-4">
          <legend className="sr-only">Qué se regala</legend>
          <p className="text-[12px] font-medium text-gray-500" aria-hidden>Qué se regala</p>

          {events && (
            <DrawerField label="Evento" htmlFor="courtesy-event">
              <SelectField
                id="courtesy-event"
                value={targetEventId}
                placeholder="Elegí el evento"
                options={events.map(ev => ({ value: ev.id, label: ev.name }))}
                onChange={v => {
                  setTargetEventId(v)
                  setTypes(null)
                  setProducts(null)
                  setProductId('')
                  setProductQty({})
                  clearFeedback()
                }}
              />
            </DrawerField>
          )}

          {kinds.length > 1 && (
            <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-gray-100 p-1" role="radiogroup" aria-label="Tipo de cortesía">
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
                    'h-8 rounded-lg text-[13px] font-medium transition-colors',
                    kind === k.key ? 'bg-white text-gray-900 shadow-[0_1px_2px_rgba(16,24,40,0.08)]' : 'text-gray-500 hover:text-gray-900',
                  )}
                >
                  {k.label}
                </button>
              ))}
            </div>
          )}

          {showLots && (
            <DrawerField label="Playa" htmlFor="courtesy-lot" error={fieldError('parking_lot_id')}>
              <SelectField
                id="courtesy-lot"
                value={lotId}
                invalid={invalid('parking_lot_id')}
                options={lots.map(l => ({ value: l.id, label: l.name }))}
                onChange={v => {
                  setLotId(v)
                  clearFeedback()
                }}
              />
            </DrawerField>
          )}

          <div>
            <p id="courtesy-type-label" className="mb-1.5 text-[12px] font-medium text-gray-700">
              {isProduct ? (mode === 'batch' ? 'Producto (uno por QR)' : 'Productos') : isParking ? 'Tipo de vehículo' : 'Tipo de entrada'}
            </p>
            {!targetEventId ? (
              <p className="text-[13px] text-gray-400">Primero elegí el evento.</p>
            ) : !(isProduct ? products : types) ? (
              <div className="flex gap-2" aria-busy="true">
                <div className="h-9 w-20 animate-pulse rounded-lg bg-gray-100" />
                <div className="h-9 w-24 animate-pulse rounded-lg bg-gray-100" />
              </div>
            ) : isProduct && products ? (
              products.length === 0 ? (
                <p className="text-[13px] text-gray-500">Este evento no tiene productos en el catálogo.</p>
              ) : mode === 'batch' ? (
                <CourtesyProductPicker
                  mode="single"
                  products={products}
                  labelledBy="courtesy-type-label"
                  value={productId}
                  onChange={id => {
                    setProductId(id)
                    clearFeedback()
                  }}
                />
              ) : (
                <CourtesyProductPicker
                  mode="many"
                  products={products}
                  labelledBy="courtesy-type-label"
                  invalid={invalid('items')}
                  value={productQty}
                  onChange={next => {
                    setProductQty(next)
                    clearFeedback()
                  }}
                />
              )
            ) : !types || types.length === 0 ? (
              <p className="text-[13px] text-gray-500">
                {isParking ? 'Este evento no tiene tipos de vehículo.' : 'Este evento no tiene entradas.'}
              </p>
            ) : (
              <PillRadios
                labelledBy="courtesy-type-label"
                value={ticketId}
                onChange={setTicketId}
                options={types.map(t => ({
                  key: t.id,
                  label: (
                    <>
                      {t.name}
                      {!t.is_active && <span className="ml-1 font-normal opacity-60">(pausado)</span>}
                    </>
                  ),
                }))}
              />
            )}
            {isProduct && mode === 'person' && fieldError('items') && (
              <p role="alert" className="mt-1.5 text-[11.5px] text-red-600">
                {fieldError('items')}
              </p>
            )}
          </div>

          {mode === 'batch' ? (
            <DrawerField label="Cantidad" htmlFor="courtesy-qty" error={fieldError('quantity')}>
              <div className="flex flex-wrap items-center gap-2">
                <div className={cn('flex h-10 items-center rounded-xl border', invalid('quantity') ? 'border-red-300' : 'border-gray-200')}>
                  <button
                    type="button"
                    onClick={() => bumpQty(-1)}
                    aria-label="Una menos"
                    className="flex h-full w-9 items-center justify-center text-gray-500 transition-colors hover:text-gray-900"
                  >
                    <Minus size={14} strokeWidth={2} aria-hidden />
                  </button>
                  <input
                    id="courtesy-qty"
                    type="number"
                    min={1}
                    max={MAX_BATCH}
                    value={batchQty}
                    onChange={e => {
                      setBatchQty(e.target.value)
                      clearFeedback()
                    }}
                    className="h-full w-14 bg-transparent text-center text-[13px] font-medium tabular-nums text-gray-900 outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  />
                  <button
                    type="button"
                    onClick={() => bumpQty(1)}
                    aria-label="Una más"
                    className="flex h-full w-9 items-center justify-center text-gray-500 transition-colors hover:text-gray-900"
                  >
                    <Plus size={14} strokeWidth={2} aria-hidden />
                  </button>
                </div>
                {QUICK_QTY.map(n => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      setBatchQty(String(n))
                      clearFeedback()
                    }}
                    className={cn(
                      'h-8 rounded-lg border px-2.5 text-[12px] font-medium tabular-nums transition-colors',
                      qtyNum === n ? 'border-gray-300 bg-gray-100 text-gray-900' : 'border-gray-200 text-gray-500 hover:border-gray-300 hover:text-gray-900',
                    )}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </DrawerField>
          ) : isParking ? (
            <DrawerField label="Patente" htmlFor="courtesy-plate" error={fieldError('vehicle_plate')}>
              <input
                id="courtesy-plate"
                className={cn(fieldClass(invalid('vehicle_plate')), 'uppercase')}
                value={person.plate}
                onChange={set('plate')}
                placeholder="AB123CD"
                autoComplete="off"
              />
            </DrawerField>
          ) : isProduct ? null : (
            <DrawerField label="Cantidad" htmlFor="courtesy-person-qty" error={fieldError('quantity')}>
              <input
                id="courtesy-person-qty"
                className={cn(fieldClass(invalid('quantity')), 'max-w-[120px] tabular-nums')}
                type="number"
                min={1}
                max={20}
                value={person.quantity}
                onChange={set('quantity')}
              />
            </DrawerField>
          )}
        </fieldset>

        {/* Para quién */}
        {mode === 'batch' ? (
          <fieldset className="space-y-4 border-t border-gray-100 pt-5">
            <legend className="sr-only">Para quién</legend>
            <DrawerField
              label="Para quién"
              htmlFor="courtesy-label"
              optional
              error={fieldError('label')}
              hint="Sale en cada PDF. Ej.: Sponsor, Prensa."
            >
              <input
                id="courtesy-label"
                className={fieldClass(invalid('label'))}
                value={batchLabel}
                maxLength={150}
                placeholder="Prensa"
                onChange={e => {
                  setBatchLabel(e.target.value)
                  clearFeedback()
                }}
                autoComplete="off"
              />
            </DrawerField>
            <div className="grid gap-4 sm:grid-cols-2">
              <DrawerField label="Válida desde" htmlFor="courtesy-from" optional error={fieldError('valid_from')} hint="Hora de Argentina. Antes, el QR no entra.">
                <DateTimeField
                  id="courtesy-from"
                  value={batchFrom}
                  placeholder="Sin límite"
                  onChange={v => {
                    setBatchFrom(v)
                    clearFeedback()
                  }}
                />
              </DrawerField>
              <DrawerField label="Válida hasta" htmlFor="courtesy-until" optional error={fieldError('valid_until')} hint="Pasada esta hora, el escáner dice «vencido».">
                <DateTimeField
                  id="courtesy-until"
                  value={batchUntil}
                  placeholder="Sin límite"
                  onChange={v => {
                    setBatchUntil(v)
                    clearFeedback()
                  }}
                />
              </DrawerField>
            </div>
          </fieldset>
        ) : (
          <fieldset className="space-y-4 border-t border-gray-100 pt-5">
            <legend className="sr-only">Para quién</legend>
            <p className="text-[12px] font-medium text-gray-500" aria-hidden>Para quién</p>
            <div className={cn('grid gap-3', isParking && 'sm:grid-cols-2')}>
              <DrawerField label="Nombre y apellido" htmlFor="courtesy-name" error={fieldError('customer_name')}>
                <input id="courtesy-name" className={fieldClass(invalid('customer_name'))} value={person.name} onChange={set('name')} autoComplete="off" />
              </DrawerField>
              {isParking && (
                <DrawerField label="DNI del titular" htmlFor="courtesy-dni" error={fieldError('customer_dni')}>
                  <input
                    id="courtesy-dni"
                    className={fieldClass(invalid('customer_dni'))}
                    inputMode="numeric"
                    value={person.dni}
                    onChange={set('dni')}
                    autoComplete="off"
                  />
                </DrawerField>
              )}
            </div>
            <DrawerField label="Email" htmlFor="courtesy-email" error={fieldError('customer_email')} hint="Le llega el QR acá.">
              <input
                id="courtesy-email"
                className={fieldClass(invalid('customer_email'))}
                type="email"
                value={person.email}
                onChange={set('email')}
                autoComplete="off"
              />
            </DrawerField>
            <DrawerField
              label={whatsappEnabled ? 'Celular' : 'Teléfono'}
              htmlFor="courtesy-phone"
              optional
              error={fieldError('customer_phone')}
              hint={whatsappEnabled ? 'Si lo cargás, también le llega el QR por WhatsApp.' : undefined}
            >
              <input
                id="courtesy-phone"
                className={fieldClass(invalid('customer_phone'))}
                type="tel"
                value={person.phone}
                onChange={set('phone')}
                autoComplete="off"
              />
            </DrawerField>
          </fieldset>
        )}

        {generalError && (
          <p role="alert" className="rounded-xl border border-red-100 bg-red-50/70 px-3.5 py-2.5 text-[13px] text-red-700">
            {generalError}
          </p>
        )}
        {sent && mode === 'person' && (
          <p role="status" className="flex items-start gap-2 rounded-xl border border-emerald-100 bg-emerald-50 px-3.5 py-2.5 text-[13px] text-emerald-800">
            <Check size={16} className="mt-px shrink-0" aria-hidden />
            <span>
              Cortesía generada{sent.order_number != null ? ` (#${sent.order_number})` : ''}: le mandamos el QR a{' '}
              <span className="font-medium">{sent.customer_email}</span>
              {sent.whatsapp ? ' y por WhatsApp' : ''}.
            </span>
          </p>
        )}
        {sentBatch && mode === 'batch' && (
          <p role="status" className="flex items-start gap-2 rounded-xl border border-emerald-100 bg-emerald-50 px-3.5 py-2.5 text-[13px] text-emerald-800">
            <Check size={16} className="mt-px shrink-0" aria-hidden />
            <span>
              Generamos {sentBatch.quantity} {sentBatch.quantity === 1 ? 'cortesía' : 'cortesías'}
              {sentBatch.parking_lot_name ? ` para ${sentBatch.parking_lot_name}` : ''}.{' '}
              {downloadingId === sentBatch.id ? (
                'Armando los PDF…'
              ) : (
                <button type="button" onClick={() => onDownload(sentBatch.id)} className="font-medium underline">
                  Descargar de nuevo
                </button>
              )}
            </span>
          </p>
        )}
      </form>
    </FormDrawer>
  )
}
