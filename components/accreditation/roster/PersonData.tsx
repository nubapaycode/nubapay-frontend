'use client'

import { Plus, X } from 'lucide-react'

import { Btn, FieldLabel, inputClass } from '@/components/accreditation/ui'
import type { Expiration, PersonData } from '@/lib/accreditationRoster'
import { cn } from '@/lib/utils'

const fullDate = (iso: string) => iso.split('-').reverse().join('/')

export const expirationText = (x: Expiration) => `${x.name} ${x.expired ? 'vencido el' : 'vence el'} ${fullDate(x.expires_on)}`

/** `Menor de edad (16 años) · DNI vencido el 03/05/2025`. Sin `all`, solo si es menor y lo que ya venció. */
export function personDataText(p: Partial<PersonData>, all = false): string {
  const age = typeof p.age === 'number' ? `${p.age} años` : ''
  return [
    p.minor ? `Menor de edad (${age})` : all && age,
    ...(p.expirations ?? []).filter(x => all || x.expired).map(expirationText),
  ]
    .filter(Boolean)
    .join(' · ')
}

/** Lo que se sabe de la persona, como un dato más. Sin datos no muestra nada. */
export function PersonDataLine({ person, all, className }: { person: Partial<PersonData>; all?: boolean; className?: string }) {
  const text = personDataText(person, all)
  return text ? <span className={cn('block break-words text-[12px] text-gray-500', className)}>{text}</span> : null
}

export type PersonDataForm = { birth_date: string; expirations: { name: string; expires_on: string }[] }

export const personDataForm = (p?: Partial<PersonData>): PersonDataForm => ({
  birth_date: p?.birth_date ?? '',
  expirations: (p?.expirations ?? []).map(({ name, expires_on }) => ({ name, expires_on })),
})

/** Fecha de nacimiento y vencimientos (DNI, carnet, libreta sanitaria) en la ficha de la persona. */
export function PersonDataFields({
  value,
  age,
  onChange,
}: {
  value: PersonDataForm
  /** La que decía el documento, si no traía la fecha de nacimiento. */
  age?: number | null
  onChange: (patch: Partial<PersonDataForm>) => void
}) {
  const list = value.expirations
  const setRow = (i: number, patch: Partial<PersonDataForm['expirations'][number]>) =>
    onChange({ expirations: list.map((x, j) => (j === i ? { ...x, ...patch } : x)) })
  return (
    <>
      <div className="sm:max-w-[200px]">
        <FieldLabel htmlFor="p-birth" optional>
          Fecha de nacimiento
        </FieldLabel>
        <input id="p-birth" type="date" className={inputClass} value={value.birth_date} onChange={e => onChange({ birth_date: e.target.value })} />
        {!value.birth_date && typeof age === 'number' && <p className="mt-1 text-[12px] text-gray-500">El documento dice {age} años.</p>}
      </div>
      <div>
        <FieldLabel optional>Vencimientos</FieldLabel>
        <div className="space-y-2">
          {list.map((x, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                className={cn(inputClass, 'min-w-0 flex-1')}
                value={x.name}
                maxLength={60}
                placeholder="DNI, carnet de conducir…"
                aria-label={`Qué vence, fila ${i + 1}`}
                onChange={e => setRow(i, { name: e.target.value })}
              />
              <div className="w-[150px] shrink-0">
                <input
                  type="date"
                  className={inputClass}
                  value={x.expires_on}
                  aria-label={`Fecha de vencimiento, fila ${i + 1}`}
                  onChange={e => setRow(i, { expires_on: e.target.value })}
                />
              </div>
              <button
                type="button"
                aria-label={`Quitar vencimiento ${i + 1}`}
                onClick={() => onChange({ expirations: list.filter((_, j) => j !== i) })}
                className="shrink-0 rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-900"
              >
                <X size={14} aria-hidden />
              </button>
            </div>
          ))}
          {list.length < 10 && (
            <Btn variant="secondary" onClick={() => onChange({ expirations: [...list, { name: '', expires_on: '' }] })}>
              <Plus size={14} aria-hidden /> Agregar vencimiento
            </Btn>
          )}
        </div>
      </div>
    </>
  )
}
