'use client'

import { X } from 'lucide-react'
import { useState } from 'react'

import { Modal } from '@/components/ui/Modal'
import { organizerAccentFilledButtonStyle } from '@/lib/organizerAccentCss'
import type { TicketKind, WorkspaceTicket } from '@/lib/organizerWorkspace'
import { DEFAULT_PARKING_ICON, PARKING_ICONS } from '@/lib/parkingIcons'
import { cn } from '@/lib/utils'

import { TicketCard } from './TicketCard'

export type TicketFormState = { name: string; description: string; price: string; stock: string; spaces: string; icon: string }

export const EMPTY_TICKET_FORM: TicketFormState = { name: '', description: '', price: '', stock: '', spaces: '', icon: DEFAULT_PARKING_ICON }

export type TicketPayload = { name: string; description: string; price: number; stock: number | null; spaces?: number; icon?: string }

const MAX_SPACES = 100

/** Qué implica el valor cargado, en palabras. */
function spacesHint(form: TicketFormState): string {
  const spaces = form.spaces.trim() === '' ? 1 : Number(form.spaces)
  if (!Number.isInteger(spaces) || spaces < 0) return 'Cuántos lugares ocupa cada uno. Vacío = 1.'
  if (spaces === 0) return 'No ocupa lugar: se vende sin descontar del cupo.'
  const stock = Number(form.stock)
  if (spaces === 1 || form.stock.trim() === '' || !Number.isInteger(stock)) {
    return spaces === 1 ? 'Cuántos lugares ocupa cada uno. Vacío = 1.' : `Cada venta ocupa ${spaces} lugares.`
  }
  const fit = Math.floor(stock / spaces)
  return `Cada venta ocupa ${spaces} lugares: ${fit === 1 ? 'entra 1' : `entran ${fit}`} en ${stock}.`
}

const labelClass = 'text-[12px] font-medium text-gray-700'

const inputClass =
  'h-10 w-full rounded-xl border border-gray-200 bg-white px-3 text-[13px] text-gray-900 outline-none transition placeholder:text-gray-300 hover:border-gray-300 focus:border-gray-900 focus:ring-4 focus:ring-gray-900/5'

/** Valida el formulario; devuelve el payload o el mensaje de error. */
export function parseTicketForm(
  form: TicketFormState,
  kind: TicketKind = 'ticket',
): { ok: true; payload: TicketPayload } | { ok: false; error: string } {
  const name = form.name.trim()
  const price = Number(form.price.replace(',', '.'))
  if (name.length < 2) {
    return {
      ok: false,
      error: kind === 'parking' ? 'Ingresá el tipo de vehículo (ej. Auto, Moto)' : 'Ingresá un nombre (ej. Entrada general, Parking VIP)',
    }
  }
  if (form.price.trim() === '' || !Number.isFinite(price) || price < 0) return { ok: false, error: 'Ingresá un precio válido' }
  // Stock opcional: vacío = sin límite.
  const stockText = form.stock.trim()
  const stock = stockText === '' ? null : Number(stockText)
  if (stock !== null && (!Number.isInteger(stock) || stock < 0)) {
    return { ok: false, error: 'El stock debe ser un número entero (o dejalo vacío para no limitarlo)' }
  }
  const payload: TicketPayload = { name, description: form.description.trim(), price, stock }
  if (kind === 'parking') {
    payload.icon = form.icon || DEFAULT_PARKING_ICON
    // Espacios opcional: vacío = 1.
    payload.spaces = form.spaces.trim() === '' ? 1 : Number(form.spaces)
    if (!Number.isInteger(payload.spaces) || payload.spaces < 0 || payload.spaces > MAX_SPACES) {
      return { ok: false, error: `Los espacios por vehículo van de 0 a ${MAX_SPACES}, sin decimales` }
    }
  }
  return { ok: true, payload }
}

export function TicketFormModal({
  open,
  kind = 'ticket',
  editing,
  initial,
  onClose,
  onSubmit,
  focusStock = false,
  perEvent = false,
}: {
  open: boolean
  /** Panel del estacionamiento: el cupo es por evento (cambian los textos y la vista previa). */
  perEvent?: boolean
  /** Abre con el foco en "Lugares"/"Cupo" (aviso de parking sin límite de lugares). */
  focusStock?: boolean
  /** Entrada o parking: cambia los textos y muestra el selector de ícono del vehículo. */
  kind?: TicketKind
  /** Ticket que se edita (para mostrar lo vendido en la vista previa); null al crear. */
  editing: WorkspaceTicket | null
  initial: TicketFormState
  onClose: () => void
  onSubmit: (payload: TicketPayload) => Promise<string | null>
}) {
  const [form, setForm] = useState(initial)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  // El modal se reutiliza: al abrirlo con otro ticket o plantilla se reinicia el formulario.
  const [seed, setSeed] = useState(initial)
  if (seed !== initial) {
    setSeed(initial)
    setForm(initial)
    setError('')
  }

  const submit = async () => {
    if (saving) return
    const parsed = parseTicketForm(form, kind)
    if (!parsed.ok) {
      setError(parsed.error)
      return
    }
    setSaving(true)
    setError('')
    const err = await onSubmit(parsed.payload)
    setSaving(false)
    if (err) setError(err)
  }

  const previewPrice = Number(form.price.replace(',', '.'))
  const previewStock = form.stock.trim() === '' ? null : Number(form.stock)
  const isParking = kind === 'parking'
  const preview = {
    kind,
    icon: form.icon,
    name: form.name,
    description: form.description,
    price: Number.isFinite(previewPrice) ? previewPrice : 0,
    stock: previewStock != null && Number.isFinite(previewStock) ? previewStock : null,
    spaces: form.spaces.trim() === '' || !Number.isInteger(Number(form.spaces)) ? 1 : Math.max(Number(form.spaces), 0),
    sold: editing?.sold ?? 0,
    reserved: editing?.reserved,
    is_active: editing?.is_active ?? true,
  }

  const onEnter = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !(e.target instanceof HTMLTextAreaElement)) {
      e.preventDefault()
      void submit()
    }
  }

  const title = isParking ? (editing ? 'Editar vehículo' : 'Nuevo vehículo') : editing ? 'Editar ticket' : 'Nuevo ticket'
  const subtitle = isParking
    ? 'Definí el tipo de vehículo, su precio y cuántos lugares hay.'
    : 'Definí la entrada, su precio y el cupo.'
  const stockLabel = isParking ? (perEvent ? 'Lugares por evento' : 'Lugares') : 'Cupo'
  const takenNow = editing ? editing.reserved ?? editing.sold : 0

  return (
    <Modal isOpen={open} onClose={onClose} className="flex max-h-[92dvh] max-w-xl flex-col overflow-hidden p-0">
      <div className="flex min-h-0 flex-1 flex-col" onKeyDown={onEnter}>
        {/* Encabezado */}
        <div className="flex items-start justify-between gap-4 border-b border-gray-100 px-6 py-4">
          <div className="min-w-0">
            <h2 className="text-[17px] font-medium tracking-tight text-gray-900">{title}</h2>
            <p className="mt-0.5 text-[12.5px] text-gray-500">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            title="Cerrar (Esc)"
            className="-mr-1.5 rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900"
          >
            <X size={16} strokeWidth={2} aria-hidden />
          </button>
        </div>

        {/* Cuerpo: vista previa arriba, a todo el ancho, y el formulario debajo */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          <section aria-label="Vista previa" className="border-b border-gray-100 bg-gray-50 px-6 py-5 [--nb-notch:#f9fafb]">
            <p className="mb-2.5 text-[11.5px] font-medium text-gray-400">Así se ve en el catálogo</p>
            <TicketCard ticket={preview} variant={perEvent ? 'account' : 'event'} />
          </section>
          <div className="px-6 py-5">
            <div className="flex min-w-0 flex-col gap-5">
              <label className="flex flex-col gap-1.5">
                <span className={labelClass}>{isParking ? 'Tipo de vehículo' : 'Nombre / categoría'}</span>
                <input
                  className={inputClass}
                  value={form.name}
                  maxLength={150}
                  autoFocus={!focusStock}
                  placeholder={isParking ? 'Auto, Moto, Camioneta…' : 'Entrada general, Parking VIP…'}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                />
              </label>

              {isParking && (
                <fieldset className="flex flex-col gap-2">
                  <legend className={cn(labelClass, 'mb-2')}>Ícono</legend>
                  <div role="radiogroup" aria-label="Ícono del vehículo" className="grid grid-cols-5 gap-1.5">
                    {PARKING_ICONS.map(({ key, label, Icon }) => {
                      const selected = form.icon === key
                      return (
                        <button
                          key={key}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          aria-label={label}
                          title={label}
                          onClick={() => setForm(f => ({ ...f, icon: key }))}
                          className={cn(
                            'flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border text-[10px] font-medium leading-tight transition-[border-color,background-color,color,box-shadow]',
                            selected
                              ? 'border-gray-900 bg-gray-50 text-gray-900 shadow-[0_0_0_3px_rgba(17,24,39,0.08)]'
                              : 'border-gray-200 bg-white text-gray-500 hover:border-gray-300 hover:text-gray-900',
                          )}
                        >
                          <Icon size={20} strokeWidth={1.75} aria-hidden />
                          <span className="max-w-full truncate px-1">{label}</span>
                        </button>
                      )
                    })}
                  </div>
                </fieldset>
              )}

              <div className="grid grid-cols-2 items-start gap-3">
                <label className="flex flex-col gap-1.5">
                  <span className={labelClass}>Precio</span>
                  <span className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-gray-400">$</span>
                    <input
                      className={`${inputClass} pl-6 tabular-nums`}
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="0.01"
                      value={form.price}
                      placeholder="0"
                      onChange={e => setForm(f => ({ ...f, price: e.target.value }))}
                    />
                  </span>
                </label>
                <div className="flex flex-col gap-1.5">
                  <label className="flex flex-col gap-1.5">
                    <span className={labelClass}>{stockLabel}</span>
                    <input
                      className={`${inputClass} tabular-nums`}
                      type="number"
                      inputMode="numeric"
                      min={0}
                      step={1}
                      value={form.stock}
                      autoFocus={focusStock}
                      placeholder="Sin límite"
                      onChange={e => setForm(f => ({ ...f, stock: e.target.value }))}
                    />
                  </label>
                  <p className="text-[11.5px] text-gray-400">
                    {takenNow > 0
                      ? `Ya hay ${takenNow} vendidas o reservadas: ${isParking ? 'tienen que entrar en los lugares' : 'el cupo no puede ser menor'}.`
                      : `Dejalo vacío si no hay límite${perEvent ? '. Se cuenta en cada evento por separado.' : '.'}`}
                  </p>
                </div>
              </div>

              {isParking && (
                <div className="flex flex-col gap-1.5">
                  <label className="flex flex-col gap-1.5">
                    <span className={labelClass}>
                      Espacios por vehículo <span className="font-normal text-gray-400">· opcional</span>
                    </span>
                    <input
                      className={`${inputClass} tabular-nums`}
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={MAX_SPACES}
                      step={1}
                      value={form.spaces}
                      placeholder="1"
                      onChange={e => setForm(f => ({ ...f, spaces: e.target.value }))}
                    />
                  </label>
                  <p className="text-[11.5px] text-gray-400">{spacesHint(form)}</p>
                </div>
              )}

              <label className="flex flex-col gap-1.5">
                <span className={labelClass}>
                  Descripción <span className="font-normal text-gray-400">· opcional</span>
                </span>
                <textarea
                  className={cn(inputClass, 'h-auto resize-none py-2.5 leading-snug')}
                  rows={3}
                  value={form.description}
                  placeholder={isParking ? 'Medidas máximas, techado, horario…' : 'Qué incluye, horario de ingreso, edad mínima…'}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                />
              </label>
            </div>

          </div>
        </div>

        {/* Pie */}
        <div className="flex items-center justify-end gap-2 border-t border-gray-100 bg-white px-6 py-4">
          {error && (
            <p role="alert" className="mr-auto min-w-0 text-[13px] font-medium text-red-600">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-xl px-4 text-[13px] font-medium text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={saving}
            style={organizerAccentFilledButtonStyle()}
            className="h-10 rounded-xl px-5 text-[13px] font-medium shadow-[0_1px_2px_rgba(16,24,40,0.08)] transition-[filter,opacity] hover:brightness-95 disabled:opacity-60"
          >
            {saving ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
