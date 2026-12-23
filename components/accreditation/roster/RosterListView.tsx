'use client'

import { Building2, ChevronRight, Plus, Search } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { type CSSProperties, useCallback, useEffect, useMemo, useState } from 'react'

import { useAccreditationEvent } from '@/components/accreditation/AccreditationEventContext'
import { StatCardsSkeleton } from '@/components/accreditation/skeletons'
import { Btn, ErrorNote } from '@/components/accreditation/ui'
import { AnimatedCount } from '@/components/organizer/dashboard/AnimatedNumber'
import { OrganizerToolHeading } from '@/components/organizer/OrganizerToolHeading'
import { ORGANIZER_MOTION_CSS } from '@/components/organizer/motionStyles'
import { SkeletonRegion, TableSkeleton } from '@/components/organizer/skeletons'
import { KIND_LABEL, rosterApi, type Contractor, type RosterTotals } from '@/lib/accreditationRoster'
import { ACCREDITATION_HOME } from '@/lib/modules'
import { cn } from '@/lib/utils'

import { ContractorFields, RosterFormDrawer, emptyContractor, type ContractorFormValue } from './shared'

/** Empresas del evento con su personal y vehículos: cada empresa se carga en la plataforma. */
export function RosterListView() {
  const { event } = useAccreditationEvent()
  const api = useMemo(() => rosterApi(event.id), [event.id])
  const router = useRouter()

  const [q, setQ] = useState('')
  const [rows, setRows] = useState<Contractor[] | null>(null)
  const [totals, setTotals] = useState<RosterTotals | null>(null)
  const [error, setError] = useState('')

  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState<ContractorFormValue>(emptyContractor())
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const load = useCallback(
    async (query: string) => {
      const r = await api.list(query.trim() || undefined)
      if (r.ok) {
        setRows(r.data.contractors)
        setTotals(r.data.totals)
        setError('')
      } else setError(r.error)
    },
    [api],
  )

  useEffect(() => {
    const t = setTimeout(() => void load(q), q ? 250 : 0)
    return () => clearTimeout(t)
  }, [q, load])

  const [filter, setFilter] = useState<'all' | 'pending' | 'complete'>('all')
  const visible = (rows ?? []).filter(c => filter === 'all' || (filter === 'complete') === c.docs_summary.complete)

  const openCreate = () => {
    setForm(emptyContractor())
    setFormError('')
    setCreating(true)
  }

  const create = async () => {
    setSaving(true)
    setFormError('')
    const r = await api.create(form)
    setSaving(false)
    if (!r.ok) {
      setFormError(r.error)
      return
    }
    router.push(`${ACCREDITATION_HOME}/${event.id}/personal/${r.data.contractor.id}`)
  }

  return (
    <div className="mx-auto max-w-5xl pb-16">
      <style>{ORGANIZER_MOTION_CSS}</style>
      <OrganizerToolHeading
        title="Empresas"
        inline
        actions={
          <Btn onClick={openCreate}>
            <Plus size={15} strokeWidth={2} aria-hidden /> Nueva empresa
          </Btn>
        }
      />

      {totals ? <RosterStats totals={totals} rows={q ? null : rows} /> : <div className="mb-6"><StatCardsSkeleton count={4} ring={[1]} /></div>}

      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
        <label className="relative flex-1 sm:max-w-sm">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden />
          <input
            type="search"
            className="h-11 w-full rounded-xl border border-gray-200 bg-white pl-9 pr-3 text-[16px] sm:h-9 sm:text-[13px] text-gray-900 outline-none placeholder:text-gray-400 focus:border-gray-900 focus:ring-4 focus:ring-gray-900/5"
            placeholder="Empresa, CUIT, nombre, DNI o patente"
            aria-label="Buscar empresas"
            value={q}
            onChange={e => setQ(e.target.value)}
          />
        </label>
        <div className="grid grid-cols-[auto_1fr_auto] gap-1.5 sm:flex sm:flex-wrap">
          {(
            [
              ['all', 'Todas', 'Todas'],
              ['pending', 'Documentación pendiente', 'Pendientes'],
              ['complete', 'Completas', 'Completas'],
            ] as const
          ).map(([key, label, short]) => {
            const n = key === 'all' ? rows?.length : rows?.filter(c => (key === 'complete') === c.docs_summary.complete).length
            return (
              <button
                key={key}
                type="button"
                aria-pressed={filter === key}
                onClick={() => setFilter(key)}
                className={cn(
                  'inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border px-3 text-[13px] font-medium transition-colors sm:h-8 sm:rounded-lg sm:text-[12.5px]',
                  filter === key
                    ? 'border-gray-900 bg-gray-900 text-white'
                    : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 hover:text-gray-900',
                )}
              >
                <span className="sm:hidden">{short}</span>
                <span className="hidden sm:inline">{label}</span>
                {n !== undefined && <span className="tabular-nums opacity-60">{n}</span>}
              </button>
            )
          })}
        </div>
      </div>

      <ErrorNote>{error}</ErrorNote>

      {rows === null ? (
        <SkeletonRegion label="Cargando empresas">
          <TableSkeleton
            grid="md:grid-cols-[minmax(0,1fr)_150px_80px_80px_20px] md:gap-x-4"
            rows={5}
            cells={[
              { type: 'stack', w: ['w-40', 'w-32', 'w-48'], w2: ['w-56', 'w-44', 'w-64'] },
              { type: 'text', w: 'w-24' },
              { type: 'text', w: 'w-8' },
              { type: 'text', w: 'w-8' },
              { type: 'empty' },
            ]}
          />
        </SkeletonRegion>
      ) : rows.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-line bg-white px-6 py-14 text-center shadow-card">
          <span className="flex size-11 items-center justify-center rounded-2xl bg-gray-100 text-gray-500">
            <Building2 size={20} strokeWidth={1.75} aria-hidden />
          </span>
          <p className="mt-3 text-[14px] font-medium text-gray-900">{q ? 'Ninguna empresa coincide' : 'Todavía no cargaste empresas'}</p>
          <p className="mx-auto mt-1 max-w-md text-[13px] text-gray-500">
            {q
              ? 'Probá con otro nombre, CUIT, DNI o patente.'
              : 'Creá la empresa con sus datos y después cargá su personal, sus vehículos y la documentación.'}
          </p>
          {!q && (
            <div className="mt-4">
              <Btn onClick={openCreate}>
                <Plus size={15} strokeWidth={2} aria-hidden /> Nueva empresa
              </Btn>
            </div>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
          <div className="hidden grid-cols-[minmax(0,1fr)_150px_80px_80px_20px] gap-4 border-b border-gray-100 px-5 py-2.5 text-[12px] text-gray-500 md:grid">
            <span>Empresa</span>
            <span>Documentación</span>
            <span className="text-right">Personal</span>
            <span className="text-right">Vehículos</span>
            <span />
          </div>
          {visible.length === 0 ? (
            <p className="px-5 py-10 text-center text-[13px] text-gray-500">
              {filter === 'complete'
                ? 'Ninguna empresa tiene la documentación completa todavía.'
                : 'Todas las empresas tienen la documentación completa.'}
            </p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {visible.map((c, i) => (
                <li key={c.id} className="nb-row" style={{ animationDelay: `${Math.min(i, 12) * 25}ms` }}>
                  <Link
                    href={`${ACCREDITATION_HOME}/${event.id}/personal/${c.id}`}
                    className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2.5 px-4 py-3.5 transition-colors hover:bg-gray-50 sm:px-5 md:grid-cols-[minmax(0,1fr)_150px_80px_80px_20px]"
                  >
                    <span className="col-span-2 flex min-w-0 items-center gap-3 md:col-span-1">
                      <span
                        className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gray-100 text-[12px] font-medium text-gray-600"
                        aria-hidden
                      >
                        {initials(c.business_name)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="line-clamp-2 break-words text-[15px] font-medium leading-snug text-gray-900 md:block md:truncate md:text-[13.5px]">{c.business_name}</span>
                          {c.risk_work && (
                            <span className="shrink-0 rounded-md bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-700">
                              Riesgo
                            </span>
                          )}
                        </span>
                        <span className="mt-0.5 line-clamp-2 text-[12.5px] text-gray-500 md:mt-0 md:block md:truncate md:text-[12px]">
                          {[c.cuit && `CUIT ${c.cuit}`, c.task, KIND_LABEL[c.kind], c.gastronomic && 'Gastronomía']
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </span>
                      <ChevronRight size={16} className="shrink-0 text-gray-300 md:hidden" aria-hidden />
                    </span>
                    <span className="order-last justify-self-end md:order-none md:justify-self-start">
                      <DocsMeter loaded={c.docs_summary.loaded} total={c.docs_summary.total} />
                    </span>
                    <span className="flex gap-3 pl-12 text-[12.5px] text-gray-500 md:contents md:pl-0">
                      <span className="tabular-nums md:text-right md:text-[13px] md:text-gray-900">
                        {c.counts.people}
                        <span className="text-gray-500 md:hidden"> {c.counts.people === 1 ? 'persona' : 'personas'}</span>
                      </span>
                      <span className="tabular-nums md:text-right md:text-[13px] md:text-gray-900">
                        {c.counts.vehicles}
                        <span className="text-gray-500 md:hidden"> {c.counts.vehicles === 1 ? 'vehículo' : 'vehículos'}</span>
                      </span>
                    </span>
                    <ChevronRight
                      size={15}
                      className="hidden text-gray-300 transition-colors group-hover:text-gray-500 md:block"
                      aria-hidden
                    />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <RosterFormDrawer
        open={creating}
        onClose={() => setCreating(false)}
        title="Nueva empresa"
        subtitle="Después cargás su personal, sus vehículos y la documentación."
        onSave={() => void create()}
        saving={saving}
        error={formError}
        saveLabel="Crear empresa"
        wide
      >
        <ContractorFields value={form} onChange={setForm} />
      </RosterFormDrawer>
    </div>
  )
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '·'
}

const fmt = new Intl.NumberFormat('es-AR')

function DocsMeter({ loaded, total }: { loaded: number; total: number }) {
  if (total === 0) return <span className="text-[12px] text-gray-400">Sin documentos</span>
  const done = loaded === total
  return (
    <span className="inline-flex items-center gap-2">
      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-gray-100">
        <span
          className={cn('block h-full rounded-full', done ? 'bg-green-600' : 'bg-amber-500')}
          style={{ width: `${(loaded / total) * 100}%` }}
        />
      </span>
      <span className={cn('text-[12px] tabular-nums', done ? 'text-green-700' : 'text-gray-500')}>
        {done ? 'Completa' : `${loaded}/${total}`}
      </span>
    </span>
  )
}

const statCard = 'nb-rise flex flex-col rounded-2xl border border-line bg-white p-3.5 shadow-card sm:min-h-[124px] sm:p-4'

/** Totales del evento. `rows` (sin búsqueda) suma los detalles que salen de la lista. */
function RosterStats({ totals, rows }: { totals: RosterTotals; rows: Contractor[] | null }) {
  const pending = Math.max(0, totals.contractors - totals.complete)
  const pct = totals.contractors ? totals.complete / totals.contractors : 0
  const empty = rows?.filter(c => c.counts.people === 0).length
  const withPeople = rows?.filter(c => c.counts.people > 0).length
  return (
    <div className="mb-6 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
      <style>
        {
          '@keyframes nb-ring { from { stroke-dashoffset: var(--nb-c) } } .nb-ring { animation: nb-ring 900ms cubic-bezier(0.16,1,0.3,1) 120ms both } @media (prefers-reduced-motion: reduce) { .nb-ring { animation: none } }'
        }
      </style>
      <div className={statCard}>
        <p className="text-[12px] text-gray-500">Empresas</p>
        <AnimatedCount value={totals.contractors} className="mt-1 text-[22px] font-medium sm:text-[26px] tabular-nums tracking-tight text-gray-900" />
        <p className="mt-auto pt-1 text-[12px] sm:pt-3 text-gray-500">
          {totals.contractors === 0
            ? 'Todavía no cargaste ninguna'
            : empty
              ? `${fmt.format(empty)} sin personal cargado`
              : 'Todas con personal cargado'}
        </p>
      </div>

      <div className={cn(statCard, 'flex-row items-center gap-3')} style={{ animationDelay: '60ms' }}>
        <div className="flex min-w-0 flex-1 flex-col self-stretch">
          <p className="text-[12px] text-gray-500">
            Documentación<span className="hidden sm:inline"> completa</span>
          </p>
          <p className="mt-1 text-[22px] font-medium sm:text-[26px] tabular-nums tracking-tight text-gray-900">
            <AnimatedCount value={totals.complete} delay={60} />
            <span className="text-gray-400"> de </span>
            <AnimatedCount value={totals.contractors} delay={60} />
          </p>
          <p className="mt-auto pt-1 text-[12px] sm:pt-3 text-gray-500">
            {totals.contractors === 0
              ? '—'
              : pending
                ? `Faltan ${fmt.format(pending)} ${pending === 1 ? 'empresa' : 'empresas'}`
                : 'Todas al día'}
          </p>
        </div>
        <span className="hidden sm:block">
          <Ring value={pct} />
        </span>
      </div>

      <div className={statCard} style={{ animationDelay: '120ms' }}>
        <p className="text-[12px] text-gray-500">Personal</p>
        <AnimatedCount
          value={totals.people}
          delay={120}
          className="mt-1 text-[22px] font-medium sm:text-[26px] tabular-nums tracking-tight text-gray-900"
        />
        <p className="mt-auto pt-1 text-[12px] sm:pt-3 text-gray-500">
          {withPeople ? `En ${fmt.format(withPeople)} ${withPeople === 1 ? 'empresa' : 'empresas'}` : 'Personas autorizadas a entrar'}
        </p>
      </div>

      <div className={statCard} style={{ animationDelay: '180ms' }}>
        <p className="text-[12px] text-gray-500">Vehículos</p>
        <AnimatedCount
          value={totals.vehicles}
          delay={180}
          className="mt-1 text-[22px] font-medium sm:text-[26px] tabular-nums tracking-tight text-gray-900"
        />
        <p className="mt-auto pt-1 text-[12px] sm:pt-3 text-gray-500">Autorizados a entrar al predio</p>
      </div>
    </div>
  )
}

function Ring({ value }: { value: number }) {
  const size = 64
  const stroke = 7
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const len = Math.max(0, Math.min(1, value)) * c
  return (
    // En bloque y con el tamaño del anillo: si no, el porcentaje no queda centrado dentro del círculo.
    <span className="relative block shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="block -rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#F3F4F6" strokeWidth={stroke} />
        {len > 0 && (
          <circle
            className="nb-ring"
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={value >= 1 ? '#16A34A' : '#F59E0B'}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c - len}
            style={{ '--nb-c': `${c}px` } as CSSProperties}
          />
        )}
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[13px] font-medium tabular-nums text-gray-900">
        {Math.round(value * 100)}%
      </span>
    </span>
  )
}
