'use client'

import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { useCallback, useState } from 'react'

import { ErrorNote, formatDate } from '@/components/accreditation/ui'
import { countText } from '@/components/accreditation/roster/PeopleFromDocument'
import { OrganizerToolHeading } from '@/components/organizer/OrganizerToolHeading'
import { SkeletonRegion, TableSkeleton } from '@/components/organizer/skeletons'
import { platformAccreditation, type AdminLoad } from '@/lib/platformAccreditation'
import { cn } from '@/lib/utils'

import { ADMIN_ACCREDITATION, DOC_TYPE_LABEL, Empty, LoadStatusPill, cardClass, useLoaded } from './shared'

const FILTERS = [
  ['pending', 'Pendientes'],
  ['reviewed', 'Revisadas'],
] as const

type Filter = (typeof FILTERS)[number][0]

/** Con el filtro pedido, para no mostrar la lista de uno bajo el otro mientras carga. */
async function fetchLoads(filter: Filter) {
  const r = await platformAccreditation.loads(filter)
  return r.ok ? { ok: true as const, data: { ...r.data, filter } } : r
}

/** Lo cargado con AI que espera la aprobación de Nubapay. */
export function LoadsView() {
  const [filter, setFilter] = useState<Filter>('pending')
  const { data, error } = useLoaded(useCallback(() => fetchLoads(filter), [filter]))
  const current = data?.filter === filter ? data : null
  return (
    <div className="mx-auto max-w-5xl pb-16">
      <OrganizerToolHeading title="Aprobaciones" description="Personal y vehículos leídos con AI. No quedan habilitados en la puerta hasta que los aprobás." />
      <div className="mb-3 flex gap-1.5">
        {FILTERS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
            className={cn(
              'inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-[12.5px] font-medium transition-colors sm:h-8',
              filter === key ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50',
            )}
          >
            {label}
            {key === 'pending' && data && <span className="tabular-nums opacity-60">{data.pending}</span>}
          </button>
        ))}
      </div>
      <ErrorNote>{error}</ErrorNote>
      {current ? (
        current.loads.length === 0 ? (
          <Empty>{filter === 'pending' ? 'No hay nada para aprobar.' : 'Todavía no se revisó ninguna carga.'}</Empty>
        ) : (
          <LoadList loads={current.loads} />
        )
      ) : (
        !error && (
          <SkeletonRegion label="Cargando aprobaciones">
            <TableSkeleton grid="md:grid-cols-[minmax(0,1fr)_150px_80px]" rows={4} cells={[{ type: 'stack', w: ['w-40'], w2: ['w-56'] }, { type: 'text', w: 'w-24' }, { type: 'text', w: 'w-12' }]} />
          </SkeletonRegion>
        )
      )}
    </div>
  )
}

export function LoadList({ loads, showEvent = true }: { loads: AdminLoad[]; showEvent?: boolean }) {
  return (
    <ul className={cn(cardClass, 'divide-y divide-gray-100')}>
      {loads.map(l => (
        <li key={l.id}>
          <Link
            href={`${ADMIN_ACCREDITATION}/aprobaciones/${l.id}`}
            className="group flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-gray-50 sm:px-5"
          >
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-[13.5px] font-medium text-gray-900">{l.contractor}</span>
                <LoadStatusPill status={l.status} />
              </span>
              <span className="mt-0.5 block text-[12px] text-gray-500">
                {[showEvent && l.event_name, DOC_TYPE_LABEL[l.document_type], l.insurer].filter(Boolean).join(' · ')}
              </span>
              <span className="mt-0.5 block text-[12px] text-gray-400">
                {l.reviewed_at
                  ? `Revisó ${l.reviewed_by ?? 'el admin'} · ${formatDate(l.reviewed_at)}`
                  : `Cargó ${l.created_by ?? 'el organizador'} · ${formatDate(l.created_at)}`}
              </span>
            </span>
            <span className="shrink-0 text-[13px] tabular-nums text-gray-700">
              {countText(l.people, l.vehicles) || 'Solo vencimiento'}
            </span>
            <ChevronRight size={15} className="shrink-0 text-gray-300 group-hover:text-gray-500" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  )
}
