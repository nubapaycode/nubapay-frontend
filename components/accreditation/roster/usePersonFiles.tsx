'use client'

import { Loader2, X } from 'lucide-react'
import { useState } from 'react'

import type { Contractor, PersonFilled, RosterApi, UploadedAs } from '@/lib/accreditationRoster'
import { cn } from '@/lib/utils'

import { READABLE_NAME } from './PeopleFromDocument'
import type { PersonDataForm } from './PersonData'

/** No traen ni la edad ni un vencimiento. */
const NOT_READ = ['f931', 'payment_receipt']

const fullDate = (iso: string) => iso.split('-').reverse().join('/')

/** `Se completó: fecha de nacimiento 03/05/2010 · DNI vence el 01/02/2031.` */
export function filledText(f: PersonFilled): string {
  const parts = [
    f.birth_date && `nació el ${fullDate(f.birth_date)}`,
    f.age && `${f.age} años`,
    f.doc_expires_on && `el documento vence el ${fullDate(f.doc_expires_on)}`,
    ...(f.expirations ?? []).map(x => `${x.name} vence el ${fullDate(x.expires_on)}`),
  ].filter(Boolean)
  return parts.length ? `Se completó con AI: ${parts.join(' · ')}.` : ''
}

/** Suma al formulario abierto lo que se leyó, para que al guardar no se pierda. */
export function mergeFilled<T extends PersonDataForm>(form: T, f: PersonFilled): T {
  const read = new Map((f.expirations ?? []).map(x => [x.name.toLowerCase(), x]))
  const kept = form.expirations.map(x => {
    const r = read.get(x.name.trim().toLowerCase())
    if (!r) return x
    read.delete(x.name.trim().toLowerCase())
    return r.expires_on > x.expires_on ? { ...x, expires_on: r.expires_on } : x
  })
  return { ...form, birth_date: form.birth_date || f.birth_date || '', expirations: [...kept, ...read.values()] }
}

/** Lee con AI los archivos que se suben en la ficha de una persona: el servidor le completa la edad y los vencimientos. */
export function usePersonFiles({
  api,
  contractor,
  onChanged,
  onFilled,
}: {
  api: RosterApi
  contractor: Contractor
  onChanged: () => Promise<void>
  onFilled: (personId: string, filled: PersonFilled) => void
}) {
  const [reading, setReading] = useState<string[]>([])
  const [notice, setNotice] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)

  const read = async (person: { id: string; full_name: string }, file: File, stored: UploadedAs) => {
    if (!READABLE_NAME.test(file.name) || ('docKey' in stored && NOT_READ.includes(stored.docKey))) return
    setNotice(null)
    setReading(r => [...r, file.name])
    const r = await api.readPeople(contractor.id, file, stored, person.id)
    setReading(list => list.filter((_, i) => i !== list.indexOf(file.name)))
    if (!r.ok) {
      // Sin la AI configurada, subir un archivo funciona como siempre.
      if (r.code !== 'ai_not_configured') setNotice({ tone: 'error', text: `${file.name} se subió, pero no se pudo leer. ${r.error}` })
      return
    }
    const filled = r.data.filled
    if (!filled) return
    if (!filled.match) {
      setNotice({ tone: 'error', text: `${file.name} se subió, pero ${person.full_name} no figura ahí. No se completó ningún dato: fijate que sea el archivo correcto.` })
      return
    }
    const text = filledText(filled)
    if (!text) return
    onFilled(person.id, filled)
    await onChanged()
    setNotice({ tone: 'ok', text: `${person.full_name}. ${text}` })
  }

  const status = (reading.length > 0 || notice) && (
    <div className="space-y-2">
      {reading.length > 0 && (
        <p role="status" className="flex items-center gap-2 rounded-xl bg-gray-50 px-3.5 py-2.5 text-[12.5px] text-gray-600">
          <Loader2 size={14} className="shrink-0 animate-spin text-gray-400" aria-hidden />
          <span className="min-w-0 truncate">Leyendo {reading.join(', ')}…</span>
        </p>
      )}
      {notice && (
        <div
          role={notice.tone === 'error' ? 'alert' : 'status'}
          className={cn(
            'flex items-start justify-between gap-3 rounded-xl px-3.5 py-2.5 text-[12.5px]',
            notice.tone === 'error' ? 'bg-amber-50 text-amber-800' : 'bg-gray-50 text-gray-700',
          )}
        >
          <span className="min-w-0 break-words">{notice.text}</span>
          <button type="button" aria-label="Cerrar aviso" onClick={() => setNotice(null)} className="shrink-0 rounded p-0.5 hover:bg-black/5">
            <X size={14} aria-hidden />
          </button>
        </div>
      )}
    </div>
  )
  return { read, status, clear: () => setNotice(null) }
}
