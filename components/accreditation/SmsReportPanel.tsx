'use client'

import { AlertTriangle, Check, Plus, X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { useAccreditationEvent } from '@/components/accreditation/AccreditationEventContext'
import { ErrorNote, FieldLabel, Hint, Panel, inputClass, toLocalInput } from '@/components/accreditation/ui'
import { DateTimeField } from '@/components/organizer/DateTimeField'
import { type SmsReport, fetchSmsReport, saveSmsReport } from '@/lib/accreditation'
import { organizerAccentFilledButtonStyle } from '@/lib/organizerAccentCss'
import { cn } from '@/lib/utils'

type Schedule = { dateFrom: string; dateTo: string; hourFrom: string; hourTo: string }
type Draft = { phones: string[]; interval: string } & Schedule

const DAY_MS = 86_400_000
const pad = (n: number) => String(n).padStart(2, '0')
const dayOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00`)
  d.setDate(d.getDate() + n)
  return dayOf(d)
}

/** Días y horario propuestos: los del evento si todavía no terminó; si no, hoy de 9 a 22. */
export function defaultSchedule(start: string, end: string): Schedule {
  const today = dayOf(new Date())
  if (start && end && end > start && isFuture(end)) {
    const [hourFrom, hourTo] = [start.slice(11, 16), end.slice(11, 16)]
    const lastDay = end.slice(0, 10)
    // De 20:00 a 03:00 el día es el de inicio, no el de la madrugada en que termina.
    if (hourFrom !== hourTo) {
      return { dateFrom: start.slice(0, 10), dateTo: hourTo < hourFrom ? addDays(lastDay, -1) : lastDay, hourFrom, hourTo }
    }
  }
  const day = isFuture(start) ? start.slice(0, 10) : today
  return { dateFrom: day, dateTo: day, hourFrom: '09:00', hourTo: '22:00' }
}

/** "1155551234" → "11 5555 1234"; con otra característica no se sabe dónde termina y va corrido. */
function formatPhone(phone: string): string {
  return /^11\d{8}$/.test(phone) ? `11 ${phone.slice(2, 6)} ${phone.slice(6)}` : phone
}

const isFuture = (v: string) => Boolean(v) && new Date(v).getTime() > Date.now()

function formatWhen(iso: string): string {
  return new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
}

/** SMS que salen como máximo con lo elegido (uno por número y por intervalo), o null si faltan datos. */
export function maxSmsCount(phones: number, interval: number, s: Schedule): number | null {
  if (!phones || !(interval >= 1) || !s.dateFrom || !s.dateTo || !s.hourFrom || !s.hourTo || s.hourFrom === s.hourTo) return null
  const days = Math.round((new Date(`${s.dateTo}T12:00`).getTime() - new Date(`${s.dateFrom}T12:00`).getTime()) / DAY_MS) + 1
  if (days < 1 || days > 31) return null
  let runs = 0
  for (let i = 0; i < days; i++) {
    const day = addDays(s.dateFrom, i)
    const open = Math.max(Date.now(), new Date(`${day}T${s.hourFrom}`).getTime())
    const close = new Date(`${s.hourTo < s.hourFrom ? addDays(day, 1) : day}T${s.hourTo}`).getTime()
    if (close >= open) runs += Math.floor((close - open) / (interval * 60_000)) + 1
  }
  return runs ? runs * phones : null
}

/** SMS cada N minutos (10 o más) con el porcentaje de asistencia, a los números que elija el organizador. */
export function SmsReportPanel() {
  const { event } = useAccreditationEvent()
  const [report, setReport] = useState<SmsReport | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<{ message: string; field?: string } | null>(null)

  const eventStart = toLocalInput(event.starts_at)
  const eventEnd = toLocalInput(event.ends_at)

  const apply = useCallback(
    (r: SmsReport) => {
      setReport(r)
      setDraft({
        phones: r.phones.length ? r.phones.map(formatPhone) : [''],
        interval: String(r.interval_minutes),
        // Apagado y con días que ya pasaron se propone el horario del evento.
        ...(r.date_from && r.date_to && r.hour_from && r.hour_to && (r.enabled || r.date_to >= dayOf(new Date()))
          ? { dateFrom: r.date_from, dateTo: r.date_to, hourFrom: r.hour_from, hourTo: r.hour_to }
          : defaultSchedule(eventStart, eventEnd)),
      })
    },
    [eventStart, eventEnd],
  )

  const load = useCallback(async () => {
    const r = await fetchSmsReport(event.id)
    if (r.ok) {
      setError(null)
      apply(r.data)
    } else setError({ message: r.error })
  }, [event.id, apply])

  useEffect(() => {
    const t = setTimeout(() => void load(), 0)
    return () => clearTimeout(t)
    // Solo al abrir: recargar al cambiar las fechas del evento pisaría lo que se está editando.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event.id])

  const description = 'Un SMS con el porcentaje de asistencia, en los días y el horario que elijas.'
  if (!report || !draft) {
    return (
      <Panel variant="section" title="Avisos por SMS" description={description}>
        {error ? (
          <>
            <ErrorNote>{error.message}</ErrorNote>
            <button type="button" onClick={() => void load()} className="text-[13px] font-medium text-gray-900 underline underline-offset-2">
              Reintentar
            </button>
          </>
        ) : (
          <div className="h-40 animate-pulse rounded-xl bg-gray-50" aria-label="Cargando" />
        )}
      </Panel>
    )
  }

  const { min_interval: minInterval, max_phones: maxPhones } = report.limits
  const patch = (p: Partial<Draft>) => {
    setError(null)
    setDraft(d => ({ ...d!, ...p }))
  }
  const phones = draft.phones.filter(p => p.trim())
  const interval = Number(draft.interval)
  const total = interval >= minInterval ? maxSmsCount(phones.length, interval, draft) : null

  const save = async (enabled: boolean) => {
    if (enabled && !(Number.isInteger(interval) && interval >= minInterval)) {
      setError({ message: `El mínimo es cada ${minInterval} minutos`, field: 'interval_minutes' })
      return
    }
    setBusy(true)
    setError(null)
    const r = await saveSmsReport(
      event.id,
      enabled
        ? { enabled, phones, interval_minutes: interval, date_from: draft.dateFrom, date_to: draft.dateTo, hour_from: draft.hourFrom, hour_to: draft.hourTo }
        : { enabled },
    )
    setBusy(false)
    if (r.ok) apply(r.data)
    else setError({ message: r.error, field: r.field })
  }

  const fieldError = (field: string) =>
    error?.field === field ? (
      <p role="alert" className="mt-1.5 text-[11.5px] text-red-600">
        {error.message}
      </p>
    ) : null
  const inlineFields = ['phones', 'interval_minutes', 'dates', 'hours']

  return (
    <Panel variant="section" title="Avisos por SMS" description={description}>
      {!report.live && (
        <p className="flex items-start gap-2 rounded-xl bg-amber-50 px-3.5 py-2.5 text-[12.5px] text-amber-800">
          <AlertTriangle size={15} strokeWidth={1.75} className="mt-px shrink-0" aria-hidden />
          El envío de SMS todavía no está conectado en Nubapay. Podés dejarlo configurado, pero no va a llegar ningún mensaje.
        </p>
      )}
      <div className="flex items-center gap-2 text-[13px]">
        <span className={cn('size-2 rounded-full', report.enabled ? 'bg-emerald-500' : 'bg-gray-300')} aria-hidden />
        <span className="font-medium text-gray-900">{report.enabled ? 'Activo' : 'Apagado'}</span>
        {report.enabled && report.next_run_at && (
          <span className="text-gray-500">· próximo aviso {isFuture(report.next_run_at) ? formatWhen(report.next_run_at) : 'en unos segundos'}</span>
        )}
      </div>

      <div>
        <FieldLabel>Números</FieldLabel>
        <div className="space-y-2">
          {draft.phones.map((phone, i) => (
            <div key={i} className="flex max-w-[320px] items-center gap-2">
              <input
                type="tel"
                inputMode="tel"
                aria-label={`Número ${i + 1}`}
                className={inputClass}
                value={phone}
                onChange={e => patch({ phones: draft.phones.map((p, j) => (j === i ? e.target.value : p)) })}
                placeholder="11 5555 1234"
                maxLength={30}
              />
              {draft.phones.length > 1 && (
                <button
                  type="button"
                  aria-label={`Quitar número ${i + 1}`}
                  onClick={() => patch({ phones: draft.phones.filter((_, j) => j !== i) })}
                  className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900"
                >
                  <X size={15} strokeWidth={1.75} aria-hidden />
                </button>
              )}
            </div>
          ))}
        </div>
        {draft.phones.length < maxPhones && (
          <button
            type="button"
            onClick={() => patch({ phones: [...draft.phones, ''] })}
            className="mt-2 inline-flex items-center gap-1 text-[12.5px] font-medium text-gray-600 transition-colors hover:text-gray-900"
          >
            <Plus size={14} strokeWidth={1.75} aria-hidden /> Agregar número
          </button>
        )}
        {fieldError('phones') ?? <Hint>Celulares argentinos con característica, sin 0 ni 15. Hasta {maxPhones}.</Hint>}
      </div>

      <div>
        <FieldLabel htmlFor="sms-interval">Cada cuántos minutos</FieldLabel>
        <input
          id="sms-interval"
          type="number"
          inputMode="numeric"
          min={minInterval}
          step={1}
          className={cn(inputClass, 'max-w-[140px] tabular-nums')}
          value={draft.interval}
          onChange={e => patch({ interval: e.target.value })}
        />
        {fieldError('interval_minutes') ?? <Hint>El mínimo es {minInterval} minutos.</Hint>}
      </div>

      <div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel>Primer día</FieldLabel>
            <DateTimeField
              mode="date"
              ariaLabel="Primer día"
              value={draft.dateFrom}
              // Mover el primer día más allá del último arrastra el último.
              onChange={v => patch({ dateFrom: v, ...(v > draft.dateTo ? { dateTo: v } : {}) })}
              placeholder="Elegí el día"
            />
          </div>
          <div>
            <FieldLabel>Último día</FieldLabel>
            <DateTimeField mode="date" ariaLabel="Último día" value={draft.dateTo} onChange={v => patch({ dateTo: v })} placeholder="Elegí el día" />
          </div>
        </div>
        {fieldError('dates') ?? <Hint>Hasta {report.limits.max_days} días. Después se apaga solo.</Hint>}
      </div>

      <div>
        <div className="grid max-w-[320px] grid-cols-2 gap-4">
          <div>
            <FieldLabel htmlFor="sms-hour-from">Desde las</FieldLabel>
            <input
              id="sms-hour-from"
              type="time"
              className={cn(inputClass, 'tabular-nums')}
              value={draft.hourFrom}
              onChange={e => patch({ hourFrom: e.target.value })}
            />
          </div>
          <div>
            <FieldLabel htmlFor="sms-hour-to">Hasta las</FieldLabel>
            <input
              id="sms-hour-to"
              type="time"
              className={cn(inputClass, 'tabular-nums')}
              value={draft.hourTo}
              onChange={e => patch({ hourTo: e.target.value })}
            />
          </div>
        </div>
        {fieldError('hours') ?? (
          <Hint>
            {draft.hourFrom && draft.hourTo && draft.hourTo < draft.hourFrom
              ? `Cada noche, hasta las ${draft.hourTo} del día siguiente. Hora de Argentina.`
              : 'Solo se mandan en este horario, todos los días elegidos. Hora de Argentina.'}
          </Hint>
        )}
      </div>

      {error && !inlineFields.includes(error.field ?? '') && <ErrorNote>{error.message}</ErrorNote>}

      <div className="flex flex-wrap items-center gap-2 border-t border-gray-100 pt-4">
        <button
          type="button"
          disabled={busy}
          onClick={() => void save(true)}
          style={organizerAccentFilledButtonStyle()}
          className="inline-flex h-9 items-center rounded-xl px-3.5 text-[13px] font-medium disabled:opacity-60"
        >
          {report.enabled ? 'Guardar cambios' : 'Activar avisos'}
        </button>
        {report.enabled && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void save(false)}
            className="inline-flex h-9 items-center rounded-xl border border-gray-200 bg-white px-3.5 text-[13px] font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-60"
          >
            Apagar
          </button>
        )}
        {total != null && <span className="text-[12px] text-gray-500">Hasta {total.toLocaleString('es-AR')} SMS en total</span>}
      </div>

      {report.last_run_at && report.last_text && (
        <div className="rounded-xl bg-gray-50 px-3.5 py-3 text-[12.5px]">
          <p className="text-gray-500">Último aviso, {formatWhen(report.last_run_at)}</p>
          <p className="mt-1 break-words text-gray-900">{report.last_text}</p>
          <ul className="mt-2 space-y-1">
            {report.last_results.map(r => (
              <li key={r.phone} className="flex items-start gap-1.5 text-gray-600">
                {r.status === 'sent' ? (
                  <Check size={14} strokeWidth={2} className="mt-px shrink-0 text-emerald-600" aria-hidden />
                ) : (
                  <AlertTriangle size={14} strokeWidth={1.75} className={cn('mt-px shrink-0', r.status === 'failed' ? 'text-red-600' : 'text-amber-600')} aria-hidden />
                )}
                <span>
                  {formatPhone(r.phone)}: {r.status === 'sent' ? 'enviado' : r.status === 'mock' ? 'simulado, no se envió' : (r.error ?? 'no se pudo enviar')}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Panel>
  )
}
