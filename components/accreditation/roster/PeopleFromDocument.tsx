'use client'

import { AlertTriangle, Loader2, Sparkles, X } from 'lucide-react'
import { useState } from 'react'

import { inputClass } from '@/components/accreditation/ui'
import {
  formatDay,
  type Contractor,
  type DocumentReading,
  type RosterApi,
  type UploadedAs,
} from '@/lib/accreditationRoster'
import { cn } from '@/lib/utils'

import { PersonDataLine } from './PersonData'
import { RosterFormDrawer } from './shared'

/** Documentos globales que pueden traer personal o vehículos: se leen al subirlos. */
const READ_DOC_KEYS = [
  'cat',
  'f931',
  'art',
  'life_insurance',
  'ap_insurance',
  'afip',
  'hs_program',
  'work_notice',
  'hs_training',
  'epp',
  'food_handler',
]
/** Lo que se puede leer (sin HEIC ni .doc). */
export const READ_ACCEPT = 'application/pdf,image/jpeg,image/png,image/webp,.xlsx,.xls,.csv,.docx'
export const READABLE_NAME = /\.(pdf|jpe?g|png|webp|xlsx?|csv|docx)$/i

const TYPE_LABEL: Record<DocumentReading['document_type'], string | null> = {
  art: 'ART',
  ap: 'Accidentes personales',
  life_insurance: 'Seguro de vida',
  vehicle_insurance: 'Seguro de vehículos',
  other: null,
}

const fullDate = (iso: string) => iso.split('-').reverse().join('/')
const people = (n: number) => (n === 1 ? '1 persona' : `${n} personas`)
const vehicles = (n: number) => (n === 1 ? '1 vehículo' : `${n} vehículos`)
/** `3 personas y 1 vehículo`, sin lo que es cero. */
export const countText = (p: number, v: number) => [p > 0 && people(p), v > 0 && vehicles(v)].filter(Boolean).join(' y ')

type Kind = 'person' | 'vehicle'
/** `code` es el DNI o la patente; `name`, el nombre o la marca y el modelo. */
type Row = { kind: Kind; code: string; name: string; existing_in: string | null; on: boolean; index: number }
type Review = {
  id: string
  fileName: string
  /** Se subió en Documentación: aunque no haya nadie nuevo, su vencimiento se manda a aprobar. */
  fromDocs: boolean
  reading: DocumentReading
  rows: Row[]
}

const codeOf = (r: Pick<Row, 'kind' | 'code'>) =>
  r.kind === 'person' ? r.code.replace(/\D/g, '') : r.code.toUpperCase().replace(/[^A-Z0-9]/g, '')
const validCode = (r: Pick<Row, 'kind' | 'code'>) => codeOf(r).length >= (r.kind === 'person' ? 6 : 5)
/** Lista para agregar: un vehículo puede no tener marca. */
const complete = (r: Row) => validCode(r) && (r.kind === 'vehicle' || !!r.name.trim())
const count = (rows: Row[], kind: Kind) => rows.filter(r => r.kind === kind).length

function toRows(reading: DocumentReading): Row[] {
  const row = (kind: Kind, code: string, name: string, existing_in: string | null, index: number): Row => {
    const r = { kind, code, name, existing_in, index, on: true }
    return { ...r, on: complete(r) }
  }
  return [
    ...reading.people.map((p, i) => row('person', p.dni, p.full_name, p.existing_in, i)),
    ...reading.vehicles.map((v, i) => row('vehicle', v.plate, v.brand_model ?? '', v.existing_in, i)),
  ]
}

/** Dónde está cargado ya ese DNI o patente (también si se agregó recién, con otro documento). */
function loadedIn(row: Row, contractor: Contractor): string | null {
  const code = codeOf(row)
  const here =
    row.kind === 'person' ? contractor.people?.some(p => p.dni === code) : contractor.vehicles?.some(v => v.plate === code)
  return here ? contractor.business_name : row.existing_in
}

/** Cuando no hay nada nuevo: dónde está cargado y por qué no se agrega acá. */
function alreadyLoadedText(rows: Row[], contractor: Contractor, fileName: string): string {
  const total = countText(count(rows, 'person'), count(rows, 'vehicle'))
  const others = [...new Set(rows.map(r => loadedIn(r, contractor)))].filter(w => w && w !== contractor.business_name)
  if (others.length === 0) return `Lo que figura en ${fileName} ya estaba cargado en esta empresa (${total}).`
  return `No se agregó nada: lo que figura en ${fileName} (${total}) ya está cargado en ${others.join(', ')}. En un evento, cada DNI y cada patente puede estar en una sola empresa.`
}

/** Los que no se agregan porque ya están en otra empresa del evento; vacío si no hay. */
function elsewhereText(rows: Row[], contractor: Contractor): string {
  const list = rows.filter(r => ![null, contractor.business_name].includes(loadedIn(r, contractor)))
  if (list.length === 0) return ''
  const where = [...new Set(list.map(r => loadedIn(r, contractor)))].join(', ')
  const one = list.length === 1
  return `${countText(count(list, 'person'), count(list, 'vehicle'))} no se ${one ? 'agrega' : 'agregan'} acá: ya ${one ? 'está' : 'están'} en ${where}.`
}

/** Lo que conviene mirar antes de confirmar. */
export function readingWarnings(reading: DocumentReading, contractor: Contractor, today: string): string[] {
  const out: string[] = []
  const last = Object.keys(contractor.day_phases).sort().at(-1)
  if (reading.valid_to && reading.valid_to < today) out.push(`El documento venció el ${fullDate(reading.valid_to)}.`)
  else if (reading.valid_to && last && reading.valid_to < last)
    out.push(`Vence el ${fullDate(reading.valid_to)}, antes del último día de la empresa (${formatDay(last)}).`)
  if (reading.declared_count !== null && reading.declared_count !== reading.people.length)
    out.push(`El documento dice cubrir a ${people(reading.declared_count)} y se leyeron ${reading.people.length}. Revisá si falta alguien.`)
  return out
}

/**
 * Lee con AI el personal y los vehículos de un archivo y los muestra para confirmar el alta, que queda pendiente
 * hasta que la aprueba Nubapay. `readUploaded`: un archivo recién subido en Documentación. `readNew`: uno elegido
 * desde Personal o Vehículos, que se guarda al confirmar.
 */
export function usePeopleFromDocument({
  api,
  contractor,
  onChanged,
}: {
  api: RosterApi
  contractor: Contractor | null
  onChanged: () => Promise<void>
}) {
  const [reading, setReading] = useState<string[]>([])
  const [queue, setQueue] = useState<Review[]>([])
  const [notice, setNotice] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const isNew = (r: Row) => !!contractor && !loadedIn(r, contractor)
  // Dos documentos con la misma gente: cuando se confirma el primero, el segundo ya no tiene nada nuevo.
  const current = queue.find(q => q.rows.some(isNew))

  const read = async (file: File, stored: UploadedAs | null) => {
    if (!contractor) return
    const fromDocs = !!stored && 'docKey' in stored
    setNotice(null)
    setReading(r => [...r, file.name])
    const r = await api.readPeople(contractor.id, file, stored)
    setReading(list => list.filter((_, i) => i !== list.indexOf(file.name)))
    if (!r.ok) {
      // Sin la AI configurada, subir un documento funciona como siempre.
      if (stored && r.code === 'ai_not_configured') return
      setNotice({ tone: 'error', text: stored ? `El archivo se subió, pero no se pudo leer. ${r.error}` : r.error })
      return
    }
    const rows = toRows(r.data)
    if (!rows.some(isNew)) {
      const sent = fromDocs && (await sendExpiry(r.data))
      // Un adjunto puede ser cualquier cosa: que no traiga personal no es para avisar.
      if (rows.length === 0 && stored && !fromDocs) return
      const elsewhere = rows.some(x => loadedIn(x, contractor) !== contractor.business_name)
      // A quien ya estaba, el servidor le completa la edad y los vencimientos que trajo el documento.
      if (!sent && r.data.people.some(p => p.existing_in && (p.birth_date || p.age || p.expirations?.length))) await onChanged()
      setNotice({
        tone: elsewhere ? 'error' : 'ok',
        text: [
          rows.length === 0
            ? `No encontramos personal ni vehículos en ${file.name}.`
            : alreadyLoadedText(rows, contractor, file.name),
          sent ? `Su vencimiento (${fullDate(r.data.valid_to!)}) queda pendiente de aprobación.` : '',
        ].join(' ').trim(),
      })
      return
    }
    setError('')
    setQueue(q => [...q, { id: r.data.load_id, fileName: file.name, fromDocs, reading: r.data, rows }])
  }

  /** Un documento sin nada nuevo: solo queda por aprobar la fecha que se leyó. */
  const sendExpiry = async (reading: DocumentReading): Promise<boolean> => {
    if (!reading.valid_to) return false
    const r = await api.confirmLoad(reading.load_id, { people: [], vehicles: [] })
    if (r.ok) await onChanged()
    return r.ok
  }

  const save = async () => {
    if (!current || !contractor) return
    const chosen = current.rows.filter(r => r.on && isNew(r))
    if (chosen.length === 0) return setError('Elegí al menos una persona o un vehículo.')
    if (!chosen.every(complete)) return setError('Completá el nombre y el DNI de las personas marcadas, y la patente de los vehículos.')
    setSaving(true)
    setError('')
    const { reading: doc } = current
    const r = await api.confirmLoad(doc.load_id, {
      people: chosen
        .filter(x => x.kind === 'person')
        .map(x => {
          const { role, insurance_type, insurer, birth_date, age, expirations } = doc.people[x.index]
          return { full_name: x.name, dni: codeOf(x), role, insurance_type, insurer, birth_date, age, expirations }
        }),
      vehicles: chosen
        .filter(x => x.kind === 'vehicle')
        .map(x => {
          const { color, insurer } = doc.vehicles[x.index]
          return { plate: codeOf(x), brand_model: x.name, color, insurer }
        }),
    })
    if (!r.ok) {
      setSaving(false)
      setError(r.error)
      return
    }
    // Otro documento en espera con lo mismo ya no tiene nada para agregar: se manda solo su vencimiento.
    const updated = r.data.contractor
    const done = queue.filter(q => q.id !== current.id && q.rows.every(x => loadedIn(x, updated)))
    for (const q of done) if (q.fromDocs) await sendExpiry(q.reading)
    await onChanged()
    setQueue(q => q.filter(x => x.id !== current.id && !done.some(d => d.id === x.id)))
    setSaving(false)
    const { added, skipped } = r.data
    const total = added.people + added.vehicles
    const elsewhere = elsewhereText(current.rows, contractor)
    setNotice({
      tone: skipped.length || elsewhere ? 'error' : 'ok',
      text: [
        total > 0 ? `Se ${total === 1 ? 'agregó' : 'agregaron'} ${countText(added.people, added.vehicles)}. Pendiente de aprobación de Nubapay.` : 'No se agregó nada.',
        elsewhere,
        ...skipped,
      ].filter(Boolean).join(' '),
    })
  }

  const setRow = (index: number, patch: Partial<Row>) =>
    setQueue(q =>
      q.map(x => (x.id === current?.id ? { ...x, rows: x.rows.map((r, i) => (i === index ? { ...r, ...patch } : r)) } : x)),
    )

  const chosen = current?.rows.filter(r => r.on && isNew(r)) ?? []
  const info = current?.reading
  const summary = info
    ? [
        TYPE_LABEL[info.document_type],
        info.insurer,
        info.policy_number && `Póliza ${info.policy_number}`,
        info.valid_to && `Vigencia ${info.valid_from ? `${fullDate(info.valid_from)} al ` : 'hasta el '}${fullDate(info.valid_to)}`,
      ].filter(Boolean)
    : []
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date())
  const warnings =
    current && info && contractor ? [elsewhereText(current.rows, contractor), ...readingWarnings(info, contractor, today)].filter(Boolean) : []

  const ui = (
    <>
      {reading.length > 0 && (
        <p role="status" className="mt-4 flex items-center gap-2 rounded-xl bg-gray-50 px-3.5 py-2.5 text-[12.5px] text-gray-600">
          <Loader2 size={14} className="shrink-0 animate-spin text-gray-400" aria-hidden />
          <span className="min-w-0 truncate">Leyendo {reading.join(', ')}…</span>
        </p>
      )}
      {notice && (
        <div
          role={notice.tone === 'error' ? 'alert' : 'status'}
          className={cn(
            'mt-4 flex items-start justify-between gap-3 rounded-xl px-3.5 py-2.5 text-[12.5px]',
            notice.tone === 'error' ? 'bg-amber-50 text-amber-800' : 'bg-gray-50 text-gray-600',
          )}
        >
          <span className="min-w-0 break-words">{notice.text}</span>
          <button type="button" aria-label="Cerrar aviso" onClick={() => setNotice(null)} className="shrink-0 rounded p-0.5 hover:bg-black/5">
            <X size={14} aria-hidden />
          </button>
        </div>
      )}
      <RosterFormDrawer
        open={!!current}
        onClose={() => {
          if (!saving) setQueue(q => q.filter(x => x.id !== current?.id))
        }}
        title="Datos del documento"
        subtitle={current?.fileName}
        onSave={() => void save()}
        saving={saving}
        error={error}
        saveLabel={`Agregar ${countText(count(chosen, 'person'), count(chosen, 'vehicle'))}`.trim()}
        wide
      >
        {current && contractor && (
          <>
            <div className="rounded-xl bg-gray-50 px-3.5 py-3 text-[12.5px] text-gray-600">
              <p className="flex items-center gap-1.5 font-medium text-gray-900">
                <Sparkles size={14} aria-hidden /> Leído con AI: revisá los datos antes de agregar
              </p>
              {summary.length > 0 && <p className="mt-1">{summary.join(' · ')}</p>}
              {info?.holder && <p className="mt-0.5">A nombre de {info.holder}</p>}
              <p className="mt-1">Quedan pendientes: no figuran habilitados en el control de acceso hasta que Nubapay los apruebe.</p>
            </div>
            {warnings.map(w => (
              <p key={w} className="flex items-start gap-2 rounded-xl bg-amber-50 px-3.5 py-2.5 text-[12.5px] text-amber-800">
                <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden /> {w}
              </p>
            ))}
            {(['person', 'vehicle'] as const).map(kind => (
              <RowList key={kind} kind={kind} rows={current.rows} data={current.reading.people} contractor={contractor} onChange={setRow} />
            ))}
          </>
        )}
      </RosterFormDrawer>
    </>
  )

  return {
    ui,
    busy: reading.length > 0,
    readNew: (file: File) => void read(file, null),
    readUploaded: (file: File, stored: UploadedAs) => {
      if ('docKey' in stored ? READ_DOC_KEYS.includes(stored.docKey) : READABLE_NAME.test(file.name)) void read(file, stored)
    },
  }
}

const TEXT = {
  person: { title: 'Personal', add: (n: string) => `Agregar a ${n || 'esta persona'}`, name: 'Apellido y nombre', code: 'DNI' },
  vehicle: { title: 'Vehículos', add: (n: string) => `Agregar ${n || 'este vehículo'}`, name: 'Marca y modelo', code: 'Patente' },
}

function RowList({
  kind,
  rows,
  data,
  contractor,
  onChange,
}: {
  kind: Kind
  rows: Row[]
  /** Lo leído de cada persona; `Row.index` es su posición. */
  data: DocumentReading['people']
  contractor: Contractor
  onChange: (index: number, patch: Partial<Row>) => void
}) {
  const text = TEXT[kind]
  const total = count(rows, kind)
  if (total === 0) return null
  return (
    <section>
      <h3 className="mb-2 text-[13px] font-medium text-gray-900">
        {text.title} <span className="tabular-nums text-gray-400">{total}</span>
      </h3>
      <ul className="divide-y divide-gray-100 rounded-xl border border-line">
        {rows.map((r, i) => {
          if (r.kind !== kind) return null
          const where = loadedIn(r, contractor)
          if (where)
            return (
              <li key={i} className="px-3.5 py-2.5 text-[13px] text-gray-400">
                {[r.name, r.code].filter(Boolean).join(' · ')}
                <span className="block text-[12px]">Ya está en {where}</span>
                {r.kind === 'person' && <PersonDataLine person={data[r.index]} all />}
              </li>
            )
          return (
            <li key={i} className="flex flex-wrap items-center gap-x-2.5 gap-y-1 px-3.5 py-2.5">
              <input
                type="checkbox"
                checked={r.on}
                onChange={e => onChange(i, { on: e.target.checked })}
                aria-label={text.add(kind === 'person' ? r.name : r.code)}
                className="size-4 shrink-0 accent-gray-900"
              />
              <input
                className={cn(inputClass, 'min-w-0 flex-1')}
                value={r.name}
                onChange={e => onChange(i, { name: e.target.value })}
                placeholder={text.name}
                aria-label={`${text.name}, fila ${r.index + 1}`}
              />
              <div className="w-[120px] shrink-0">
                <input
                  className={cn(inputClass, kind === 'vehicle' && 'uppercase', !validCode(r) && 'border-amber-400')}
                  inputMode={kind === 'person' ? 'numeric' : 'text'}
                  value={r.code}
                  onChange={e => onChange(i, { code: e.target.value })}
                  placeholder={text.code}
                  aria-label={`${text.code}, fila ${r.index + 1}`}
                />
              </div>
              {r.kind === 'person' && <PersonDataLine person={data[r.index]} all className="w-full pl-6" />}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
