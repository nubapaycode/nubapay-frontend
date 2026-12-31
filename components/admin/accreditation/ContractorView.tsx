'use client'

import { ChevronLeft, ExternalLink } from 'lucide-react'
import Link from 'next/link'
import { useCallback, useState, type ReactNode } from 'react'

import { ApprovalTag } from '@/components/accreditation/roster/ContractorDetailView'
import { PersonDataLine } from '@/components/accreditation/roster/PersonData'
import { DayChips, DocStatePill } from '@/components/accreditation/roster/shared'
import { ErrorNote } from '@/components/accreditation/ui'
import { SkeletonRegion, TableSkeleton } from '@/components/organizer/skeletons'
import { KIND_LABEL, formatDni, openSignedFile } from '@/lib/accreditationRoster'
import { platformAccreditation } from '@/lib/platformAccreditation'

import { ADMIN_ACCREDITATION, cardClass, shortDate, useLoaded } from './shared'

type FileRef = Parameters<typeof platformAccreditation.contractorFile>[2]

function Section({ title, empty, children }: { title: string; empty: string | false; children: ReactNode }) {
  return (
    <section className="mt-7">
      <h2 className="mb-2.5 text-[14px] font-medium">{title}</h2>
      <div className={cardClass}>
        {empty ? <p className="px-5 py-6 text-[13px] text-gray-500">{empty}</p> : <ul className="divide-y divide-gray-100">{children}</ul>}
      </div>
    </section>
  )
}

/** Una empresa del evento, de solo lectura: personal, vehículos y documentación con sus archivos. */
export function AdminContractorView({ eventId, contractorId }: { eventId: string; contractorId: string }) {
  const { data, error } = useLoaded(useCallback(() => platformAccreditation.contractor(eventId, contractorId), [eventId, contractorId]))
  const [fileError, setFileError] = useState('')
  const c = data?.contractor
  const fileButton = (label: string, ref: FileRef) => (
    <button
      type="button"
      onClick={async () => setFileError((await openSignedFile(() => platformAccreditation.contractorFile(eventId, contractorId, ref))) ?? '')}
      className="inline-flex max-w-full items-center gap-1 text-left text-[12px] text-gray-500 underline-offset-2 hover:underline"
    >
      <span className="truncate">{label}</span> <ExternalLink size={11} className="shrink-0" aria-hidden />
    </button>
  )
  return (
    <div className="mx-auto max-w-5xl pb-16">
      <Link href={`${ADMIN_ACCREDITATION}/eventos/${eventId}`} className="-ml-1 mb-3 inline-flex h-8 items-center gap-1 text-[13px] font-medium text-gray-500 hover:text-gray-900">
        <ChevronLeft size={16} aria-hidden /> {data?.event.name ?? 'Evento'}
      </Link>
      <ErrorNote>{error || fileError}</ErrorNote>
      {!c ? (
        !error && (
          <SkeletonRegion label="Cargando la empresa">
            <TableSkeleton grid="md:grid-cols-[minmax(0,1fr)_120px]" rows={5} cells={[{ type: 'stack', w: ['w-40'], w2: ['w-56'] }, { type: 'text', w: 'w-16' }]} />
          </SkeletonRegion>
        )
      ) : (
        <>
          <h1 className="text-[22px] font-medium tracking-tight">{c.business_name}</h1>
          <p className="mb-2 mt-1 text-[13px] text-gray-500">
            {[c.cuit && `CUIT ${c.cuit}`, c.task, KIND_LABEL[c.kind], c.manager_name && `Responsable: ${[c.manager_name, c.manager_phone].filter(Boolean).join(' ')}`]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <DayChips value={c.day_phases} />

          <Section title={`Personal (${c.people?.length ?? 0})`} empty={!c.people?.length && 'Sin personal cargado.'}>
            {c.people?.map(p => (
              <li key={p.id} className="px-4 py-3 text-[13px] sm:px-5">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{p.full_name}</span>
                  <span className="tabular-nums text-gray-500">DNI {formatDni(p.dni)}</span>
                  <ApprovalTag approval={p.approval} />
                  {p.blocked && <span className="text-[12px] text-red-600">Bloqueado</span>}
                </span>
                <span className="mt-0.5 block text-[12px] text-gray-500">
                  {[p.role, [p.insurance_type, p.insurer].filter(Boolean).join(' ')].filter(Boolean).join(' · ') || 'Sin seguro informado'}
                </span>
                <PersonDataLine person={p} all />
                <span className="flex flex-wrap gap-x-3">
                  {p.documents.filter(d => d.source === 'person').map(d => <span key={d.key}>{fileButton(d.label, { doc: d.key, person: p.id })}</span>)}
                  {p.files?.map(f => <span key={f.id}>{fileButton(f.label || f.file_name || 'Archivo', { attachment: f.id })}</span>)}
                </span>
              </li>
            ))}
          </Section>

          <Section title="Documentos de empresa" empty={!c.documents.some(d => d.has_file) && 'No se subió ningún archivo de empresa.'}>
            {c.documents.filter(d => d.has_file).map(d => (
              <li key={d.key} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 sm:px-5">
                <span className="min-w-0">
                  <span className="block text-[13px]">{d.label}</span>
                  {fileButton(d.file_name ?? 'Archivo', { doc: d.key })}
                </span>
                <span className="flex items-center gap-2 text-[12px] text-gray-500">
                  {d.expires_on && `Vence ${shortDate(d.expires_on)}`} <DocStatePill state={d.state} />
                </span>
              </li>
            ))}
          </Section>

          <Section title={`Vehículos (${c.vehicles?.length ?? 0})`} empty={!c.vehicles?.length && 'Sin vehículos cargados.'}>
            {c.vehicles?.map(v => (
              <li key={v.id} className="px-4 py-3 text-[13px] sm:px-5">
                <span className="font-medium">{v.plate}</span>{' '}
                <span className="text-gray-500">{[v.brand_model, v.color, v.insurer].filter(Boolean).join(' · ')}</span>
                <span className="ml-2">
                  <ApprovalTag approval={v.approval} />
                </span>
                {v.insurance_doc.has_file && <span className="block">{fileButton('Ver seguro', { vehicle: v.id })}</span>}
              </li>
            ))}
          </Section>

          {!!c.files?.length && (
            <Section title="Otros archivos" empty={false}>
              {c.files.map(f => (
                <li key={f.id} className="px-4 py-3 sm:px-5">
                  {fileButton([f.label, f.file_name].filter(Boolean).join(' · ') || 'Archivo', { attachment: f.id })}
                </li>
              ))}
            </Section>
          )}
        </>
      )}
    </div>
  )
}
