'use client'

import { AlertTriangle, ChevronLeft, ExternalLink } from 'lucide-react'
import Link from 'next/link'
import { useCallback, useState } from 'react'

import { countText } from '@/components/accreditation/roster/PeopleFromDocument'
import { PersonDataLine } from '@/components/accreditation/roster/PersonData'
import { Btn, ErrorNote, FieldLabel, formatDate, inputClass } from '@/components/accreditation/ui'
import { DateTimeField } from '@/components/organizer/DateTimeField'
import { SkeletonRegion } from '@/components/organizer/skeletons'
import { Skeleton } from '@/components/ui/Skeleton'
import { platformAccreditation, type AdminLoadDetail, type AdminLoadRow } from '@/lib/platformAccreditation'
import { cn } from '@/lib/utils'

import { ADMIN_ACCREDITATION, DOC_TYPE_LABEL, LoadStatusPill, cardClass, plural, shortDate, useLoaded } from './shared'

const digits = (s: string) => s.replace(/\D/g, '')
const OFFICE = /\.(xlsx?|csv|docx)$/i

/** Una carga con AI: el documento de un lado y los datos cargados del otro, para compararlos y decidir. */
export function LoadReviewView({ loadId }: { loadId: string }) {
  const { data, error, reload } = useLoaded(useCallback(() => platformAccreditation.load(loadId), [loadId]))
  return (
    <div className="pb-16">
      <Link href={`${ADMIN_ACCREDITATION}/aprobaciones`} className="-ml-1 mb-3 inline-flex h-8 items-center gap-1 text-[13px] font-medium text-gray-500 hover:text-gray-900">
        <ChevronLeft size={16} aria-hidden /> Aprobaciones
      </Link>
      <ErrorNote>{error}</ErrorNote>
      {data ? (
        <Review key={`${data.load.id}-${data.load.status}`} load={data.load} onReviewed={reload} />
      ) : (
        !error && (
          <SkeletonRegion label="Cargando la carga" className="grid gap-5 xl:grid-cols-2">
            <Skeleton className="h-[70vh] rounded-2xl" />
            <Skeleton className="h-[70vh] rounded-2xl" />
          </SkeletonRegion>
        )
      )}
    </div>
  )
}

function warningsOf(load: AdminLoadDetail): string[] {
  const out: string[] = []
  const declared = load.reading.declared_count
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date())
  if (load.reading.valid_to && load.reading.valid_to < today) out.push(`El documento venció el ${shortDate(load.reading.valid_to)}.`)
  if (declared !== null && declared !== load.read_count) out.push(`El documento dice cubrir a ${declared} y la AI leyó ${load.read_count}.`)
  const edited = load.rows.filter(r => !r.read).length
  if (edited > 0) out.push(`${plural(edited, 'persona tiene un DNI', 'personas tienen un DNI')} que la AI no leyó: lo escribió quien cargó.`)
  const plates = load.vehicle_rows.filter(v => !v.read).length
  if (plates > 0) out.push(`${plural(plates, 'patente no es', 'patentes no son')} de las que leyó la AI: la escribió quien cargó.`)
  return out
}

function Review({ load, onReviewed }: { load: AdminLoadDetail; onReviewed: () => void }) {
  const pending = load.status === 'pending'
  const [rows, setRows] = useState(() => load.rows.map(r => ({ ...r, on: true })))
  const [cars, setCars] = useState(() => load.vehicle_rows.map(v => ({ ...v, brand_model: v.brand_model ?? '', on: true })))
  const [validTo, setValidTo] = useState(load.reading.valid_to ?? '')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState<'approve' | 'reject' | null>(null)
  const [error, setError] = useState('')

  const chosen = rows.filter(r => r.on)
  const chosenCars = cars.filter(v => v.on)
  const total = rows.length + cars.length
  const left = total - chosen.length - chosenCars.length
  const setCar = (id: string, patch: Partial<(typeof cars)[number]>) =>
    setCars(list => list.map(v => (v.id === id ? { ...v, ...patch } : v)))
  const set = (id: string, patch: Partial<AdminLoadRow & { on: boolean }>) =>
    setRows(list => list.map(r => (r.id === id ? { ...r, ...patch } : r)))

  const send = async (decision: 'approve' | 'reject') => {
    setSaving(decision)
    setError('')
    const r = await platformAccreditation.review(load.id, {
      decision,
      approve: decision === 'approve' ? chosen.map(x => ({ id: x.id, full_name: x.full_name, dni: digits(x.dni) })) : [],
      approve_vehicles: decision === 'approve' ? chosenCars.map(v => ({ id: v.id, plate: v.plate, brand_model: v.brand_model })) : [],
      valid_to: validTo || null,
      note,
    })
    setSaving(null)
    if (r.ok) onReviewed()
    else setError(r.error)
  }

  const info = [
    DOC_TYPE_LABEL[load.document_type],
    load.insurer,
    load.reading.policy_number && `Póliza ${load.reading.policy_number}`,
    load.reading.holder && `A nombre de ${load.reading.holder}`,
  ].filter(Boolean)

  return (
    <>
      <header className="mb-5">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-[22px] font-medium tracking-tight">{load.contractor}</h1>
          <LoadStatusPill status={load.status} />
        </div>
        <p className="mt-1 text-[13px] text-gray-500">
          <Link href={`${ADMIN_ACCREDITATION}/eventos/${load.event_id}`} className="font-medium text-gray-700 hover:underline">
            {load.event_name}
          </Link>{' '}
          · Cargó {load.created_by ?? 'el organizador'} · {formatDate(load.created_at)}
        </p>
      </header>
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <DocumentViewer load={load} />
        <section className={cardClass}>
          <div className="space-y-3 border-b border-gray-100 px-4 py-4 sm:px-5">
            <p className="text-[13px] text-gray-600">{info.join(' · ')}</p>
            {pending &&
              warningsOf(load).map(w => (
                <p key={w} className="flex items-start gap-2 rounded-xl bg-amber-50 px-3.5 py-2.5 text-[12.5px] text-amber-800">
                  <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden /> {w}
                </p>
              ))}
            {!pending && (
              <p className="text-[12.5px] text-gray-500">
                Revisó {load.reviewed_by ?? 'el admin'} · {formatDate(load.reviewed_at)}
                {load.review_note && ` · ${load.review_note}`}
              </p>
            )}
          </div>
          {total === 0 && (
            <p className="px-5 py-6 text-[13px] text-gray-500">Todo lo que figura ya estaba cargado: solo hay que aprobar el vencimiento.</p>
          )}
          {rows.length > 0 && (
            <ul className="divide-y divide-gray-100">
              {rows.map((r, i) =>
                pending ? (
                  <li key={r.id} className={cn('px-4 py-2.5 sm:px-5', !r.on && 'bg-gray-50')}>
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={r.on}
                        onChange={e => set(r.id, { on: e.target.checked })}
                        aria-label={`Aprobar a ${r.full_name}`}
                        className="size-4 shrink-0 accent-gray-900"
                      />
                      <input className={inputClass} value={r.full_name} disabled={!r.on} onChange={e => set(r.id, { full_name: e.target.value })} aria-label={`Nombre, fila ${i + 1}`} />
                      <div className="w-[120px] shrink-0">
                        <input className={cn(inputClass, !r.read && 'border-amber-400')} inputMode="numeric" value={r.dni} disabled={!r.on} onChange={e => set(r.id, { dni: e.target.value })} aria-label={`DNI, fila ${i + 1}`} />
                      </div>
                    </div>
                    {r.read_name && r.read_name !== load.rows[i].full_name && (
                      <p className="mt-1 pl-7 text-[12px] text-amber-700">La AI leyó: {r.read_name}</p>
                    )}
                    <PersonDataLine person={r} all className="mt-1 pl-7" />
                  </li>
                ) : (
                  <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3 text-[13px] sm:px-5">
                    <span className="min-w-0">
                      {r.full_name} <span className="tabular-nums text-gray-500">· {r.dni}</span>
                      <PersonDataLine person={r} all />
                    </span>
                    {r.approval && <LoadStatusPill status={r.approval} />}
                  </li>
                ),
              )}
            </ul>
          )}
          {cars.length > 0 && (
            <>
              <h2 className={cn('border-gray-100 px-4 pb-2 pt-4 text-[13px] font-medium sm:px-5', rows.length > 0 && 'border-t')}>Vehículos</h2>
              <ul className="divide-y divide-gray-100">
                {cars.map((v, i) =>
                  pending ? (
                    <li key={v.id} className={cn('flex items-center gap-2.5 px-4 py-2.5 sm:px-5', !v.on && 'bg-gray-50')}>
                      <input
                        type="checkbox"
                        checked={v.on}
                        onChange={e => setCar(v.id, { on: e.target.checked })}
                        aria-label={`Aprobar ${v.plate}`}
                        className="size-4 shrink-0 accent-gray-900"
                      />
                      <input className={inputClass} value={v.brand_model} disabled={!v.on} onChange={e => setCar(v.id, { brand_model: e.target.value })} aria-label={`Marca y modelo, fila ${i + 1}`} />
                      <div className="w-[120px] shrink-0">
                        <input className={cn(inputClass, 'uppercase', !v.read && 'border-amber-400')} value={v.plate} disabled={!v.on} onChange={e => setCar(v.id, { plate: e.target.value })} aria-label={`Patente, fila ${i + 1}`} />
                      </div>
                    </li>
                  ) : (
                    <li key={v.id} className="flex items-center justify-between gap-3 px-4 py-3 text-[13px] sm:px-5">
                      <span className="min-w-0">
                        {v.plate} <span className="text-gray-500">{[v.brand_model, v.color].filter(Boolean).map(x => `· ${x}`).join(' ')}</span>
                      </span>
                      {v.approval && <LoadStatusPill status={v.approval} />}
                    </li>
                  ),
                )}
              </ul>
            </>
          )}
          {pending && (
            <div className="space-y-4 border-t border-gray-100 px-4 py-4 sm:px-5">
              {(load.doc_key || (load.document_type === 'vehicle_insurance' && cars.length > 0)) && (
                <div className="max-w-[220px]">
                  <FieldLabel>Vencimiento del documento</FieldLabel>
                  <DateTimeField mode="date" value={validTo} onChange={setValidTo} placeholder="Sin fecha" ariaLabel="Vencimiento del documento" />
                </div>
              )}
              <div>
                <FieldLabel htmlFor="review-note" optional>Nota para el organizador</FieldLabel>
                <input id="review-note" className={inputClass} maxLength={500} value={note} onChange={e => setNote(e.target.value)} placeholder="Por qué se rechaza o qué se corrigió" />
              </div>
              {left > 0 && (
                <p className="text-[12.5px] text-amber-800">
                  Lo que no está marcado queda rechazado ({countText(rows.length - chosen.length, cars.length - chosenCars.length)}).
                </p>
              )}
              <ErrorNote>{error}</ErrorNote>
              <div className="flex justify-end gap-2">
                <Btn variant="danger" onClick={() => void send('reject')} loading={saving === 'reject'} disabled={saving !== null}>
                  Rechazar todo
                </Btn>
                <Btn onClick={() => void send('approve')} loading={saving === 'approve'} disabled={saving !== null || (total > 0 && left === total)}>
                  {total === 0 ? 'Aprobar vencimiento' : `Aprobar ${countText(chosen.length, chosenCars.length)}`.trim()}
                </Btn>
              </div>
            </div>
          )}
        </section>
      </div>
    </>
  )
}

function DocumentViewer({ load }: { load: AdminLoadDetail }) {
  const { data, error } = useLoaded(useCallback(() => platformAccreditation.loadFile(load.id), [load.id]))
  return (
    <section className={cn(cardClass, 'xl:sticky xl:top-0')}>
      <div className="flex items-center justify-between gap-3 border-b border-gray-100 px-4 py-3 text-[13px]">
        <span className="min-w-0 truncate font-medium">{load.file_name ?? 'Documento'}</span>
        {data && (
          <a href={data.url} target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-1 text-gray-500 hover:text-gray-900">
            Abrir <ExternalLink size={12} aria-hidden />
          </a>
        )}
      </div>
      {error ? (
        <div className="p-4">
          <ErrorNote>{error}</ErrorNote>
        </div>
      ) : !data ? (
        <Skeleton className="h-[60vh] rounded-none xl:h-[75vh]" />
      ) : load.content_type === 'application/pdf' ? (
        <>
          <iframe src={data.url} title={load.file_name ?? 'Documento'} className="hidden h-[60vh] w-full md:block xl:h-[75vh]" />
          {/* Los navegadores del celular no muestran un PDF incrustado. */}
          <p className="px-4 py-3 text-[12.5px] text-gray-500 md:hidden">Abrí el PDF para compararlo con los datos.</p>
        </>
      ) : OFFICE.test(load.file_name ?? '') ? (
        <p className="px-4 py-3 text-[12.5px] text-gray-500">Abrí el archivo para compararlo con los datos.</p>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- URL firmada temporal
        <img src={data.url} alt={load.file_name ?? 'Documento'} className="max-h-[75vh] w-full object-contain" />
      )}
    </section>
  )
}
