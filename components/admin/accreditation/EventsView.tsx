'use client'

import { ChevronLeft, ChevronRight, Search } from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'

import { ErrorNote, formatDate } from '@/components/accreditation/ui'
import { OrganizerToolHeading } from '@/components/organizer/OrganizerToolHeading'
import { SkeletonRegion, TableSkeleton } from '@/components/organizer/skeletons'
import { platformAccreditation } from '@/lib/platformAccreditation'

import { ADMIN_ACCREDITATION, Empty, cardClass, plural, useLoaded } from './shared'
import { LoadList } from './LoadsView'

function PendingTag({ children }: { children: string }) {
  return <span className="shrink-0 rounded-md bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-700">{children}</span>
}

function ListSkeleton({ label }: { label: string }) {
  return (
    <SkeletonRegion label={label}>
      <TableSkeleton grid="md:grid-cols-[minmax(0,1fr)_120px]" rows={5} cells={[{ type: 'stack', w: ['w-40'], w2: ['w-56'] }, { type: 'text', w: 'w-16' }]} />
    </SkeletonRegion>
  )
}

/** Eventos de acreditación de todas las cuentas. */
export function AdminEventsView() {
  const [q, setQ] = useState('')
  const [query, setQuery] = useState('')
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 250)
    return () => clearTimeout(t)
  }, [q])
  const { data, error } = useLoaded(useCallback(() => platformAccreditation.events(query), [query]))
  return (
    <div className="mx-auto max-w-5xl pb-16">
      <OrganizerToolHeading title="Eventos" description="Los eventos de acreditación de todas las cuentas." />
      <label className="relative mb-3 block sm:max-w-sm">
        <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden />
        <input
          type="search"
          value={q}
          onChange={e => setQ(e.target.value)}
          placeholder="Evento u organizador"
          aria-label="Buscar eventos"
          className="h-11 w-full rounded-xl border border-gray-200 bg-white pl-9 pr-3 text-[16px] outline-none placeholder:text-gray-400 focus:border-gray-900 focus:ring-4 focus:ring-gray-900/5 sm:h-9 sm:text-[13px]"
        />
      </label>
      <ErrorNote>{error}</ErrorNote>
      {!data ? (
        !error && <ListSkeleton label="Cargando eventos" />
      ) : data.events.length === 0 ? (
        <Empty>{query ? 'Ningún evento coincide.' : 'Todavía no hay eventos de acreditación.'}</Empty>
      ) : (
        <ul className={`${cardClass} divide-y divide-gray-100`}>
          {data.events.map(e => (
            <li key={e.id}>
              <Link href={`${ADMIN_ACCREDITATION}/eventos/${e.id}`} className="group flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-gray-50 sm:px-5">
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-[13.5px] font-medium">{e.name}</span>
                    {e.counts.pending_loads > 0 && <PendingTag>{`${e.counts.pending_loads} por aprobar`}</PendingTag>}
                  </span>
                  <span className="mt-0.5 block truncate text-[12px] text-gray-500">
                    {[formatDate(e.starts_at), e.owner?.name || e.owner?.email].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <span className="hidden shrink-0 text-right text-[12.5px] tabular-nums text-gray-500 sm:block">
                  {plural(e.counts.contractors, 'empresa', 'empresas')} · {plural(e.counts.people, 'persona', 'personas')}
                </span>
                <ChevronRight size={15} className="shrink-0 text-gray-300 group-hover:text-gray-500" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Un evento: sus números, lo que hay para aprobar y sus empresas. */
export function AdminEventView({ eventId }: { eventId: string }) {
  const { data, error } = useLoaded(useCallback(() => platformAccreditation.event(eventId), [eventId]))
  const back = (
    <Link href={`${ADMIN_ACCREDITATION}/eventos`} className="-ml-1 mb-3 inline-flex h-8 items-center gap-1 text-[13px] font-medium text-gray-500 hover:text-gray-900">
      <ChevronLeft size={16} aria-hidden /> Eventos
    </Link>
  )
  if (!data)
    return (
      <div className="mx-auto max-w-5xl">
        {back}
        {error ? <ErrorNote>{error}</ErrorNote> : <ListSkeleton label="Cargando el evento" />}
      </div>
    )
  const { event, contractors, loads } = data
  const stats: [string, number][] = [
    ['Empresas', event.counts.contractors],
    ['Personal', event.counts.people],
    ['Vehículos', event.counts.vehicles],
    ['Asistentes registrados', event.counts.attendees],
  ]
  return (
    <div className="mx-auto max-w-5xl pb-16">
      {back}
      <h1 className="text-[22px] font-medium tracking-tight">{event.name}</h1>
      <p className="mt-1 text-[13px] text-gray-500">
        {[formatDate(event.starts_at), event.owner?.name, event.owner?.email].filter(Boolean).join(' · ')}
      </p>
      <dl className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(([label, value]) => (
          <div key={label} className={`${cardClass} p-4`}>
            <dt className="text-[12px] text-gray-500">{label}</dt>
            <dd className="mt-1 text-[22px] font-medium tabular-nums tracking-tight">{value}</dd>
          </div>
        ))}
      </dl>
      <h2 className="mb-2.5 mt-8 text-[14px] font-medium">Cargas con AI</h2>
      {loads.length === 0 ? <Empty>En este evento no se cargó nada con AI.</Empty> : <LoadList loads={loads} showEvent={false} />}
      <h2 className="mb-2.5 mt-8 text-[14px] font-medium">Empresas</h2>
      {contractors.length === 0 ? (
        <Empty>Todavía no cargaron empresas.</Empty>
      ) : (
        <ul className={`${cardClass} divide-y divide-gray-100`}>
          {contractors.map(c => (
            <li key={c.id}>
              <Link href={`${ADMIN_ACCREDITATION}/eventos/${event.id}/${c.id}`} className="group flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-gray-50 sm:px-5">
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-[13.5px] font-medium">{c.business_name}</span>
                    {c.pending_approvals > 0 && <PendingTag>{`${c.pending_approvals} por aprobar`}</PendingTag>}
                  </span>
                  <span className="mt-0.5 block truncate text-[12px] text-gray-500">{[c.cuit && `CUIT ${c.cuit}`, c.task].filter(Boolean).join(' · ')}</span>
                </span>
                <span className="shrink-0 text-right text-[12.5px] tabular-nums text-gray-500">
                  {plural(c.counts.people, 'persona', 'personas')}
                  <span className="block text-[12px]">
                    {plural(c.docs_summary.global + c.docs_summary.individual, 'documento', 'documentos')}
                  </span>
                </span>
                <ChevronRight size={15} className="shrink-0 text-gray-300 group-hover:text-gray-500" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
