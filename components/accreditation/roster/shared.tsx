'use client'

import { useState } from 'react'

import { Plus } from 'lucide-react'

import { Btn, ErrorNote, FieldLabel, Switch, inputClass } from '@/components/accreditation/ui'
import {
  DOC_STATE_LABEL,
  KIND_LABEL,
  PHASES,
  PHASE_LABEL,
  formatDay,
  type ContractorInput,
  type ContractorKind,
  type DayPhases,
  type DocState,
  type DocsSummary,
  type Phase,
} from '@/lib/accreditationRoster'
import { cn } from '@/lib/utils'

/** Piezas compartidas de la nómina de acreditación (carga y control de acceso). */

export const DOC_STATE_STYLE: Record<DocState, string> = {
  missing: 'bg-gray-100 text-gray-600',
  loaded: 'bg-green-50 text-green-700',
  expired: 'bg-red-50 text-red-700',
}

export function DocStatePill({ state }: { state: DocState }) {
  return (
    <span className={cn('inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-semibold', DOC_STATE_STYLE[state])}>
      {DOC_STATE_LABEL[state]}
    </span>
  )
}

export function DocsProgress({ summary }: { summary: DocsSummary }) {
  if (summary.total === 0) return null
  const tone = summary.complete ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold', tone)}>
      {summary.complete ? 'Documentación completa' : `Documentación ${summary.loaded}/${summary.total}`}
    </span>
  )
}

/** Días en que vale la entrada, con su etapa. Sin días: todos. `today` resalta el día de hoy. */
export function DayChips({ value, size = 'sm', today }: { value: DayPhases; size?: 'sm' | 'lg'; today?: string }) {
  const pad = size === 'lg' ? 'px-2.5 py-1 text-[13px]' : 'px-1.5 py-0.5 text-[11px]'
  const days = Object.keys(value).sort()
  if (days.length === 0) {
    return <span className={cn('inline-flex rounded-md bg-gray-100 font-medium text-[#55555F]', pad)}>Todos los días</span>
  }
  return (
    <span className="inline-flex flex-wrap gap-1">
      {days.map(d => (
        <span
          key={d}
          className={cn(
            'rounded-md font-medium',
            pad,
            today && d === today ? 'bg-green-600 text-white' : today ? 'bg-gray-100 text-[#55555F]' : 'bg-[#0A0A0F] text-white',
          )}
        >
          <span className="capitalize">{formatDay(d)}</span>
          {value[d].length > 0 && <span className="opacity-75"> · {value[d].map(p => PHASE_LABEL[p]).join(' y ')}</span>}
          {today && d === today ? ' · hoy' : ''}
        </span>
      ))}
    </span>
  )
}

/** Fechas como botones para marcar, y una fecha cualquiera para sumar. */
function DatePicks({
  value,
  onChange,
  suggestions,
  label,
  canAdd = true,
}: {
  value: string[]
  onChange: (v: string[]) => void
  suggestions: string[]
  label: string
  canAdd?: boolean
}) {
  const [draft, setDraft] = useState('')
  const options = Array.from(new Set([...suggestions, ...value])).sort()
  const toggle = (d: string) => onChange(value.includes(d) ? value.filter(x => x !== d) : [...value, d])
  const add = () => {
    if (!draft) return
    if (!value.includes(draft)) onChange([...value, draft])
    setDraft('')
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      {options.map(d => {
        const on = value.includes(d)
        return (
          <button
            key={d}
            type="button"
            aria-pressed={on}
            onClick={() => toggle(d)}
            className={cn(
              'rounded-xl border px-3 py-1.5 text-[13px] font-medium capitalize transition-colors',
              on ? 'border-[#0A0A0F] bg-[#0A0A0F] text-white' : 'border-black/10 bg-white text-[#55555F] hover:bg-gray-50',
            )}
          >
            {formatDay(d)}
          </button>
        )
      })}
      {canAdd && (
        <div className="flex gap-1.5">
          <input
            type="date"
            className="rounded-xl border border-black/10 px-2.5 py-1.5 text-[13px] text-[#0A0A0F]"
            value={draft}
            onChange={e => setDraft(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault()
                add()
              }
            }}
            aria-label={`Agregar una fecha de ${label}`}
          />
          <Btn variant="secondary" onClick={add} disabled={!draft} aria-label={`Agregar fecha a ${label}`}>
            <Plus size={14} aria-hidden />
          </Btn>
        </div>
      )}
    </div>
  )
}

/** Fechas de una etapa (o las que no tienen ninguna). */
const datesOf = (value: DayPhases, phase: Phase | null) =>
  Object.keys(value)
    .filter(d => (phase ? value[d].includes(phase) : value[d].length === 0))
    .sort()

/** Reemplaza las fechas de una etapa; una fecha que se queda sin etapas se quita. */
function withDates(value: DayPhases, phase: Phase | null, dates: string[]): DayPhases {
  const next: DayPhases = {}
  for (const d of new Set([...Object.keys(value), ...dates])) {
    const before = value[d] ?? []
    if (phase === null) {
      if (before.length > 0 || dates.includes(d)) next[d] = before
      continue
    }
    const phases = PHASES.filter(p => (p === phase ? dates.includes(d) : before.includes(p)))
    const unphased = d in value && before.length === 0
    if (phases.length > 0 || unphased) next[d] = phases
  }
  return next
}

/**
 * En qué fechas vale la entrada, por etapa: Armado, Evento y Desarme. Una fecha puede estar en más de
 * una. Sin nada marcado vale todos los días. `suggestions`: las fechas de la empresa, para marcar.
 */
export function SchedulePicker({
  value,
  onChange,
  suggestions = {},
}: {
  value: DayPhases
  onChange: (v: DayPhases) => void
  suggestions?: DayPhases
}) {
  const count = Object.keys(value).length
  // Fechas cargadas antes de que hubiera etapas.
  const loose = Array.from(new Set([...datesOf(value, null), ...datesOf(suggestions, null).filter(d => !(d in value))])).sort()
  return (
    <div className="space-y-2">
      <div className="divide-y divide-black/[0.06] rounded-xl border border-black/[0.07]">
        {PHASES.map(p => (
          <div key={p} className="flex flex-col gap-2 px-3.5 py-2.5 sm:flex-row sm:items-center">
            <span className="w-20 shrink-0 text-[13px] font-medium text-[#0A0A0F]">{PHASE_LABEL[p]}</span>
            <DatePicks
              label={PHASE_LABEL[p]}
              value={datesOf(value, p)}
              suggestions={datesOf(suggestions, p)}
              onChange={dates => onChange(withDates(value, p, dates))}
            />
          </div>
        ))}
        {loose.length > 0 && (
          <div className="flex flex-col gap-2 px-3.5 py-2.5 sm:flex-row sm:items-center">
            <span className="w-20 shrink-0 text-[13px] text-[#8A8A96]">Sin etapa</span>
            <DatePicks
              label="Sin etapa"
              canAdd={false}
              value={datesOf(value, null)}
              suggestions={loose}
              onChange={dates => onChange(withDates(value, null, dates))}
            />
          </div>
        )}
      </div>
      <p className="text-[12px] text-[#8A8A96]">
        {count === 0 ? 'Sin días marcados la entrada vale todos los días.' : `Vale ${count === 1 ? 'solo ese día' : `esos ${count} días`}.`}
      </p>
    </div>
  )
}

export type ContractorFormValue = Required<{ [K in keyof ContractorInput]: NonNullable<ContractorInput[K]> }>

export function emptyContractor(): ContractorFormValue {
  return {
    business_name: '',
    cuit: '',
    task: '',
    kind: 'employee',
    risk_work: false,
    gastronomic: false,
    manager_name: '',
    manager_phone: '',
    manager_email: '',
    notes: '',
    day_phases: {},
  }
}

export function contractorToForm(c: ContractorInput): ContractorFormValue {
  const base = emptyContractor()
  return {
    business_name: c.business_name ?? base.business_name,
    cuit: c.cuit ?? '',
    task: c.task ?? '',
    kind: c.kind ?? 'employee',
    risk_work: !!c.risk_work,
    gastronomic: !!c.gastronomic,
    manager_name: c.manager_name ?? '',
    manager_phone: c.manager_phone ?? '',
    manager_email: c.manager_email ?? '',
    notes: c.notes ?? '',
    day_phases: c.day_phases ?? {},
  }
}

/** Datos de la empresa + qué documentación le corresponde. */
export function ContractorFields({
  value,
  onChange,
}: {
  value: ContractorFormValue
  onChange: (v: ContractorFormValue) => void
}) {
  const set = <K extends keyof ContractorFormValue>(k: K, v: ContractorFormValue[K]) => onChange({ ...value, [k]: v })
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <FieldLabel htmlFor="c-name">Razón social</FieldLabel>
          <input id="c-name" className={inputClass} value={value.business_name} onChange={e => set('business_name', e.target.value)} />
        </div>
        <div>
          <FieldLabel htmlFor="c-cuit" optional>CUIT</FieldLabel>
          <input id="c-cuit" className={inputClass} value={value.cuit} onChange={e => set('cuit', e.target.value)} placeholder="30-12345678-9" />
        </div>
      </div>
      <div>
        <FieldLabel htmlFor="c-task" optional>Tarea</FieldLabel>
        <input id="c-task" className={inputClass} value={value.task} onChange={e => set('task', e.target.value)} placeholder="Sonido, catering, seguridad…" />
      </div>
      <div>
        <FieldLabel>Tipo de personal</FieldLabel>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(KIND_LABEL) as ContractorKind[]).map(k => (
            <button
              key={k}
              type="button"
              aria-pressed={value.kind === k}
              onClick={() => set('kind', k)}
              className={cn(
                'rounded-xl border px-3 py-1.5 text-[13px] font-medium',
                value.kind === k ? 'border-[#0A0A0F] bg-[#0A0A0F] text-white' : 'border-black/10 bg-white text-[#55555F] hover:bg-gray-50',
              )}
            >
              {KIND_LABEL[k]}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:gap-8">
        <label className="flex items-center gap-2.5 text-[13px] text-[#2A2A33]">
          <Switch checked={value.risk_work} onChange={v => set('risk_work', v)} label="Trabajos de riesgo" />
          Hace trabajos de riesgo
        </label>
        <label className="flex items-center gap-2.5 text-[13px] text-[#2A2A33]">
          <Switch checked={value.gastronomic} onChange={v => set('gastronomic', v)} label="Gastronomía" />
          Es un puesto gastronómico
        </label>
      </div>
      <p className="pt-1 text-[12px] font-semibold uppercase tracking-wide text-[#8A8A96]">Responsable en el predio</p>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <FieldLabel htmlFor="c-mname" optional>Nombre</FieldLabel>
          <input id="c-mname" className={inputClass} value={value.manager_name} onChange={e => set('manager_name', e.target.value)} />
        </div>
        <div>
          <FieldLabel htmlFor="c-mphone" optional>Teléfono</FieldLabel>
          <input id="c-mphone" className={inputClass} value={value.manager_phone} onChange={e => set('manager_phone', e.target.value)} />
        </div>
        <div>
          <FieldLabel htmlFor="c-memail" optional>Email</FieldLabel>
          <input id="c-memail" type="email" className={inputClass} value={value.manager_email} onChange={e => set('manager_email', e.target.value)} />
        </div>
      </div>
      <div className="border-t border-black/[0.06] pt-4">
        <FieldLabel>Días de armado, evento y desarme</FieldLabel>
        <p className="mb-2 text-[12px] text-[#8A8A96]">
          En qué días vale la entrada. Se copian a cada persona y vehículo de la empresa. Después se pueden cambiar a alguien en particular.
        </p>
        <SchedulePicker value={value.day_phases} onChange={v => set('day_phases', v)} />
      </div>
    </div>
  )
}

/** Modal genérico con formulario: guardar / cancelar y error. */
export function FormActions({
  onCancel,
  onSave,
  saving,
  error,
  saveLabel = 'Guardar',
}: {
  onCancel: () => void
  onSave: () => void
  saving: boolean
  error?: string
  saveLabel?: string
}) {
  return (
    <div className="mt-5 space-y-3">
      <ErrorNote>{error}</ErrorNote>
      <div className="flex justify-end gap-2">
        <Btn variant="secondary" onClick={onCancel}>
          Cancelar
        </Btn>
        <Btn onClick={onSave} loading={saving}>
          {saveLabel}
        </Btn>
      </div>
    </div>
  )
}

/** Botón que abre el selector de archivos. */
export function FilePickButton({
  accept,
  onFile,
  children,
  loading,
  variant = 'secondary',
}: {
  accept: string
  onFile: (f: File) => void
  children: React.ReactNode
  loading?: boolean
  variant?: 'primary' | 'secondary' | 'ghost'
}) {
  const [key, setKey] = useState(0)
  return (
    <label
      className={cn(
        'inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-[13px] font-semibold transition-colors',
        variant === 'primary' && 'bg-[#0A0A0F] text-white hover:bg-black',
        variant === 'secondary' && 'border border-black/10 bg-white text-[#0A0A0F] hover:bg-gray-50',
        variant === 'ghost' && 'text-[#55555F] hover:bg-gray-100',
        loading && 'pointer-events-none opacity-50',
      )}
    >
      <input
        key={key}
        type="file"
        accept={accept}
        className="sr-only"
        onChange={e => {
          const f = e.target.files?.[0]
          setKey(k => k + 1)
          if (f) onFile(f)
        }}
      />
      {children}
    </label>
  )
}

export const DOC_ACCEPT = 'application/pdf,image/jpeg,image/png,image/webp,image/heic'
