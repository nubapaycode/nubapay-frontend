'use client'

import { AlertTriangle, Check, Download, Plus, Trash2 } from 'lucide-react'
import { type FormEvent, useId, useRef, useState } from 'react'

import { useAccreditationEvent } from '@/components/accreditation/AccreditationEventContext'
import { Btn, ErrorNote, FieldLabel, Hint, Switch, inputClass } from '@/components/accreditation/ui'
import { FormDrawer, drawerCancelClass, drawerPrimaryClass } from '@/components/organizer/FormDrawer'
import { type AnswerValue, type Attendee, type FormField, createAttendee, downloadAccreditationPdf, fullName } from '@/lib/accreditation'
import { organizerAccentFilledButtonStyle } from '@/lib/organizerAccentCss'
import { cn } from '@/lib/utils'

type Extra = { id: number; label: string; value: string }

const MAX_EXTRA = 10

/** Agregar una persona a mano, con los campos del evento y datos nuevos. Solo nombre y apellido son obligatorios. */
export function AddAttendeeDrawer({ open, onClose, onAdded }: { open: boolean; onClose: () => void; onAdded: () => void }) {
  const { event } = useAccreditationEvent()
  const formId = useId()
  const nextId = useRef(1)
  const [values, setValues] = useState<Record<string, AnswerValue>>({})
  const [extra, setExtra] = useState<Extra[]>([])
  const [sendEmail, setSendEmail] = useState(!event.no_qr)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<{ text: string; field?: string } | null>(null)
  const [sameName, setSameName] = useState(false)
  const [done, setDone] = useState<{ attendee: Attendee; emailed: boolean } | null>(null)

  const reset = () => {
    setValues({})
    setExtra([])
    setSendEmail(!event.no_qr)
    setError(null)
    setSameName(false)
    setDone(null)
  }
  // Cada vez que se abre arranca de cero.
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) reset()
  }

  // Organización y celular van siempre, aunque el formulario no los pida.
  const fields = (event.config?.fields ?? []).filter(f => !f.hidden || f.key === 'organization' || f.key === 'phone')
  const email = String(values.email ?? '').trim()
  const clearNotes = () => {
    setError(null)
    setSameName(false)
  }
  const setValue = (key: string, v: AnswerValue) => {
    setValues(prev => ({ ...prev, [key]: v }))
    clearNotes()
  }
  const setExtraAt = (id: number, patch: Partial<Extra>) => {
    setExtra(prev => prev.map(x => (x.id === id ? { ...x, ...patch } : x)))
    clearNotes()
  }

  const save = async (confirm: boolean) => {
    if (busy) return
    const missing = ['first_name', 'last_name'].find(k => !String(values[k] ?? '').trim())
    if (missing) {
      setError({ text: missing === 'first_name' ? 'Completá el nombre' : 'Completá el apellido', field: missing })
      document.getElementById(`${formId}-${missing}`)?.focus()
      return
    }
    setBusy(true)
    setError(null)
    const emailed = sendEmail && email !== ''
    const r = await createAttendee(event.id, {
      // Lo que quedó vacío no se manda: una casilla sin marcar no es un "No".
      answers: Object.fromEntries(Object.entries(values).filter(([, v]) => v !== '' && v !== false && !(Array.isArray(v) && v.length === 0))),
      extra: extra.map(({ label, value }) => ({ label, value })),
      send_email: emailed,
      confirm,
    })
    setBusy(false)
    if (r.ok) {
      setDone({ attendee: r.data, emailed })
      onAdded()
    } else if (r.code === 'same_name') setSameName(true)
    else {
      setSameName(false)
      setError({ text: r.error, field: r.field })
      if (r.field) document.getElementById(`${formId}-${r.field}`)?.focus()
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    void save(sameName)
  }

  const fieldIds = new Set([...fields.map(f => f.key), ...extra.map((_, i) => `extra.${i}`)])
  // El error va al lado de su campo; si no es de ninguno (cupo, conexión), al final.
  const errorOf = (key: string) => (error?.field === key ? error.text : undefined)

  return (
    <FormDrawer
      open={open}
      onClose={busy ? () => {} : onClose}
      title="Agregar asistente"
      subtitle="Solo el nombre y el apellido son obligatorios."
      footer={
        done ? (
          <>
            <button type="button" onClick={reset} className={drawerCancelClass}>
              Agregar otro
            </button>
            <button type="button" onClick={onClose} style={organizerAccentFilledButtonStyle()} className={drawerPrimaryClass}>
              Listo
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={onClose} disabled={busy} className={drawerCancelClass}>
              Cancelar
            </button>
            <button type="submit" form={formId} disabled={busy} style={organizerAccentFilledButtonStyle()} className={drawerPrimaryClass}>
              {busy ? 'Agregando…' : sameName ? 'Agregar igual' : 'Agregar'}
            </button>
          </>
        )
      }
    >
      {done ? (
        <Done attendee={done.attendee} emailed={done.emailed} />
      ) : (
        <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-5">
          {fields.map(f => (
            <AttendeeField key={f.key} id={`${formId}-${f.key}`} field={f} value={values[f.key]} error={errorOf(f.key)} onChange={v => setValue(f.key, v)} />
          ))}

          <section className="border-t border-gray-100 pt-5">
            <h3 className="text-[13px] font-medium text-gray-900">Otros datos</h3>
            <p className="mt-1 text-[12.5px] leading-relaxed text-gray-500">
              ¿Falta algo, como mesa, sector o talle? Agregalo acá: queda como campo del evento, sin preguntarse en el formulario.
            </p>
            {extra.map((x, i) => {
              const err = errorOf(`extra.${i}`)
              return (
                <div key={x.id} className="mt-3">
                  <div className="flex items-center gap-2">
                    <input
                      id={`${formId}-extra.${i}`}
                      className={cn(inputClass, err && 'border-red-400')}
                      value={x.label}
                      maxLength={200}
                      onChange={e => setExtraAt(x.id, { label: e.target.value })}
                      placeholder="Dato (ej. Mesa)"
                      aria-label={`Nombre del dato ${i + 1}`}
                    />
                    <input
                      className={cn(inputClass, err && 'border-red-400')}
                      value={x.value}
                      maxLength={2000}
                      onChange={e => setExtraAt(x.id, { value: e.target.value })}
                      placeholder="Valor (ej. 12)"
                      aria-label={`Valor del dato ${i + 1}`}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setExtra(prev => prev.filter(y => y.id !== x.id))
                        clearNotes()
                      }}
                      aria-label={`Quitar el dato ${i + 1}`}
                      className="flex size-10 shrink-0 items-center justify-center rounded-xl text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900"
                    >
                      <Trash2 size={15} strokeWidth={1.75} aria-hidden />
                    </button>
                  </div>
                  <FieldError>{err}</FieldError>
                </div>
              )
            })}
            {extra.length < MAX_EXTRA && (
              <Btn variant="secondary" className="mt-3" onClick={() => setExtra(prev => [...prev, { id: nextId.current++, label: '', value: '' }])}>
                <Plus size={14} strokeWidth={1.75} aria-hidden /> Agregar dato
              </Btn>
            )}
          </section>

          {email !== '' && (
            <div className="flex items-center justify-between gap-4 rounded-xl border border-gray-200 px-4 py-3">
              <p className="min-w-0 text-[13px] font-medium text-gray-900">{event.no_qr ? 'Enviarle la confirmación por email' : 'Enviarle el QR por email'}</p>
              <Switch checked={sendEmail} onChange={setSendEmail} label={event.no_qr ? 'Enviarle la confirmación por email' : 'Enviarle el QR por email'} />
            </div>
          )}

          {sameName && (
            <p role="alert" className="flex gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12.5px] text-amber-800">
              <AlertTriangle size={15} className="mt-px shrink-0" aria-hidden />
              Ya hay alguien con ese nombre en la lista. Si es otra persona, tocá “Agregar igual”.
            </p>
          )}
          <ErrorNote>{error && !(error.field && fieldIds.has(error.field)) ? error.text : ''}</ErrorNote>
        </form>
      )}
    </FormDrawer>
  )
}

function FieldError({ children }: { children?: string }) {
  return children ? (
    <p role="alert" className="mt-1.5 text-[12px] font-medium text-red-600">
      {children}
    </p>
  ) : null
}

function AttendeeField({ id, field: f, value, error, onChange }: { id: string; field: FormField; value: AnswerValue | undefined; error?: string; onChange: (v: AnswerValue) => void }) {
  const required = f.key === 'first_name' || f.key === 'last_name'
  const footer = error ? <FieldError>{error}</FieldError> : f.help ? <Hint>{f.help}</Hint> : null

  if (f.type === 'checkbox') {
    return (
      <div>
        <label className="flex cursor-pointer items-start gap-2.5 text-[13px] text-gray-700">
          <input id={id} type="checkbox" className="mt-0.5 size-4 shrink-0 accent-gray-900" checked={value === true} onChange={e => onChange(e.target.checked)} />
          <span>{f.label}</span>
        </label>
        {footer}
      </div>
    )
  }

  if (f.type === 'choice' && f.multiple) {
    const selected = Array.isArray(value) ? value : []
    return (
      <fieldset id={id} tabIndex={-1} className="outline-none">
        <legend className="mb-1.5 text-[12px] font-medium text-gray-700">
          {f.label}
          <span className="ml-1 font-normal text-gray-400">· opcional, una o varias</span>
        </legend>
        <div className="space-y-2">
          {(f.options ?? []).map(o => (
            <label key={o} className="flex cursor-pointer items-start gap-2.5 text-[13px] text-gray-700">
              <input
                type="checkbox"
                className="mt-0.5 size-4 shrink-0 accent-gray-900"
                checked={selected.includes(o)}
                onChange={() => onChange(selected.includes(o) ? selected.filter(x => x !== o) : [...selected, o])}
              />
              <span>{o}</span>
            </label>
          ))}
        </div>
        {footer}
      </fieldset>
    )
  }

  const common = {
    id,
    value: String(value ?? ''),
    'aria-invalid': !!error,
    onChange: (e: { target: { value: string } }) => onChange(e.target.value),
    className: cn(inputClass, error && 'border-red-400'),
  }
  return (
    <div>
      <FieldLabel htmlFor={id} optional={!required}>
        {f.label}
      </FieldLabel>
      {f.type === 'choice' ? (
        <select {...common}>
          <option value="">Sin elegir</option>
          {(f.options ?? []).map(o => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      ) : f.type === 'textarea' ? (
        <textarea rows={3} maxLength={2000} {...common} className={cn(common.className, 'h-auto py-2.5 sm:h-auto')} />
      ) : (
        <input
          {...common}
          // Son datos de otra persona: el navegador no tiene que completar los de quien carga.
          autoComplete="off"
          type={f.key === 'email' ? 'email' : f.key === 'phone' ? 'tel' : f.type === 'date' ? 'date' : 'text'}
          inputMode={f.type === 'number' ? 'decimal' : undefined}
          maxLength={f.builtin ? 200 : 2000}
        />
      )}
      {footer}
    </div>
  )
}

function Done({ attendee: a, emailed }: { attendee: Attendee; emailed: boolean }) {
  const { event } = useAccreditationEvent()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const downloadPdf = async () => {
    setBusy(true)
    setError('')
    try {
      await downloadAccreditationPdf({
        orderId: a.order_id,
        eventName: event.name,
        personName: fullName(a),
        organization: a.organization,
        startsAt: event.starts_at,
        venue: event.config?.venue ?? null,
      })
    } catch {
      setError('No se pudo armar el PDF. Probá de nuevo.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col items-center py-8 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-emerald-500 text-white">
        <Check size={22} strokeWidth={2.4} aria-hidden />
      </span>
      <p role="status" className="mt-4 max-w-full break-words text-[17px] font-medium text-gray-900">
        Agregaste a {fullName(a)}
      </p>
      <p className="mt-1 max-w-full break-words text-[13px] text-gray-500">
        {emailed
          ? `Le enviamos ${event.no_qr ? 'la confirmación' : 'el QR'} a ${a.email}.`
          : event.no_qr
            ? 'Ya aparece en la lista de asistencia.'
            : 'No le enviamos el QR: lo podés descargar y pasárselo.'}
      </p>
      {!event.no_qr && (
        <Btn variant="secondary" className="mt-4" onClick={() => void downloadPdf()} loading={busy}>
          {!busy && <Download size={14} strokeWidth={1.75} aria-hidden />} Descargar QR
        </Btn>
      )}
      <div className="mt-3">
        <ErrorNote>{error}</ErrorNote>
      </div>
    </div>
  )
}
