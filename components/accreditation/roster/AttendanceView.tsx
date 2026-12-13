'use client'

import { Ban, Car, ClipboardCheck, RefreshCw, Search } from 'lucide-react'
import Link from 'next/link'
import { type CSSProperties, useCallback, useEffect, useMemo, useState } from 'react'

import { AttendancePageSkeleton } from '@/components/accreditation/skeletons'
import { Btn, ErrorNote } from '@/components/accreditation/ui'
import { AnimatedCount } from '@/components/organizer/dashboard/AnimatedNumber'
import { ORGANIZER_MOTION_CSS } from '@/components/organizer/motionStyles'
import { FilterMenu } from '@/components/organizer/orders/FilterMenu'
import { attendanceDays, filterAttendance, type AttendanceRow } from '@/lib/accreditationAttendance'
import { PHASES, PHASE_LABEL, formatDay, formatDni, rosterApi, type Phase } from '@/lib/accreditationRoster'
import { ACCREDITATION_HOME } from '@/lib/modules'
import { cn } from '@/lib/utils'

const PAGE = 100
type Show = 'all' | 'yes' | 'no'

const timeFmt = new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Argentina/Buenos_Aires' })

/** Quién ingresó y quién no, según lo que se registró en el control de acceso. */
export function AttendanceView({ eventId }: { eventId: string }) {
  const api = useMemo(() => rosterApi(eventId), [eventId])
  const [rows, setRows] = useState<AttendanceRow[] | null>(null)
  const [today, setToday] = useState('')
  const [error, setError] = useState('')
  const [refreshing, setRefreshing] = useState(false)

  const [show, setShow] = useState<Show>('all')
  const [type, setType] = useState<'' | AttendanceRow['type']>('')
  const [phase, setPhase] = useState<'' | Phase>('')
  const [day, setDay] = useState('')
  const [contractorId, setContractorId] = useState('')
  const [q, setQ] = useState('')
  const [limit, setLimit] = useState(PAGE)

  useEffect(() => {
    let cancelled = false
    void api.attendance().then(r => {
      if (cancelled) return
      if (r.ok) {
        setRows(r.data.rows)
        setToday(r.data.today)
      } else setError(r.error)
    })
    return () => {
      cancelled = true
    }
  }, [api])

  const refresh = useCallback(async () => {
    setRefreshing(true)
    const r = await api.attendance()
    setRefreshing(false)
    if (r.ok) {
      setRows(r.data.rows)
      setToday(r.data.today)
      setError('')
    } else setError(r.error)
  }, [api])

  const days = useMemo(() => attendanceDays(rows ?? [], phase || undefined), [rows, phase])
  const companies = useMemo(() => {
    const map = new Map((rows ?? []).map(r => [r.contractor_id, r.contractor ?? '']))
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1], 'es'))
  }, [rows])
  const matches = useMemo(
    () =>
      filterAttendance(rows ?? [], {
        type: type || undefined,
        phase: phase || undefined,
        day: day || undefined,
        contractorId: contractorId || undefined,
        q,
      }),
    [rows, type, phase, day, contractorId, q],
  )
  const attended = matches.filter(r => r.attended).length
  const visible = show === 'all' ? matches : matches.filter(r => r.attended === (show === 'yes'))

  const people = matches.filter(r => r.type === 'person')
  const vehicles = matches.filter(r => r.type === 'vehicle')
  const hasFilters = Boolean(type || phase || day || contractorId || q)
  const clearFilters = () => {
    setType('')
    setPhase('')
    setDay('')
    setContractorId('')
    setQ('')
    setLimit(PAGE)
  }

  if (rows === null) {
    return error ? (
      <ErrorNote>{error}</ErrorNote>
    ) : (
      <AttendancePageSkeleton />
    )
  }

  const tabs: [Show, string, number][] = [
    ['all', 'Todos', matches.length],
    ['yes', 'Asistieron', attended],
    ['no', 'No asistieron', matches.length - attended],
  ]
  const scope = day
    ? `el ${formatDay(day)}${day === today ? ' (hoy)' : ''}`
    : phase
      ? `en ${PHASE_LABEL[phase].toLowerCase()}`
      : 'en todo el evento'

  return (
    <div className="space-y-5">
      <style>{ORGANIZER_MOTION_CSS}</style>
      <style>
        {
          '@keyframes nb-bar { from { transform: scaleX(0) } } .nb-bar { transform-origin: left; animation: nb-bar 700ms cubic-bezier(0.16,1,0.3,1) both } @keyframes nb-ring { from { stroke-dashoffset: var(--nb-c) } } .nb-ring { animation: nb-ring 900ms cubic-bezier(0.16,1,0.3,1) 120ms both } @media (prefers-reduced-motion: reduce) { .nb-bar, .nb-ring { animation: none } }'
        }
      </style>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className={cn(statCard, 'flex-row items-center gap-4')}>
          <div className="flex min-w-0 flex-1 flex-col self-stretch">
            <p className="text-[12px] text-gray-500">Asistieron</p>
            <p className="mt-1 text-[26px] font-medium tabular-nums tracking-tight text-gray-900">
              <AnimatedCount value={attended} />
              <span className="text-gray-400"> de </span>
              <AnimatedCount value={matches.length} />
            </p>
            <p className="mt-auto pt-3 text-[12px] text-gray-500">{matches.length ? `Ingresos ${scope}` : 'Sin personal ni vehículos'}</p>
          </div>
          <Ring value={matches.length ? attended / matches.length : 0} />
        </div>
        <SplitStat
          label="Personal"
          done={people.filter(r => r.attended).length}
          total={people.length}
          noun={['persona', 'personas']}
          delay={60}
        />
        <SplitStat
          label="Vehículos"
          done={vehicles.filter(r => r.attended).length}
          total={vehicles.length}
          noun={['vehículo', 'vehículos']}
          delay={120}
        />
      </div>

      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <label className="relative flex-1 lg:max-w-xs">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden />
          <input
            type="search"
            className="h-9 w-full rounded-xl border border-gray-200 bg-white pl-9 pr-3 text-[13px] text-gray-900 outline-none placeholder:text-gray-400 focus:border-gray-900 focus:ring-4 focus:ring-gray-900/5"
            placeholder="Nombre, DNI, patente o empresa"
            aria-label="Buscar en la asistencia"
            value={q}
            onChange={e => setQ(e.target.value)}
          />
        </label>
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <FilterMenu
            label={phase ? PHASE_LABEL[phase] : 'Etapa'}
            hideCount
            options={PHASES.map(p => ({ value: p, label: PHASE_LABEL[p] }))}
            selected={phase ? [phase] : []}
            onChange={([v]) => {
              const next = (v ?? '') as '' | Phase
              setPhase(next)
              if (next && day && !attendanceDays(rows, next).includes(day)) setDay('')
            }}
          />
          <FilterMenu
            label={day ? `${formatDay(day)}${day === today ? ' (hoy)' : ''}` : 'Día'}
            hideCount
            // Hoy se puede elegir siempre, aunque nadie lo tenga cargado.
            options={Array.from(new Set(phase || !today ? days : [...days, today]))
              .sort()
              .map(d => ({ value: d, label: `${formatDay(d)}${d === today ? ' (hoy)' : ''}` }))}
            selected={day ? [day] : []}
            onChange={([v]) => setDay(v ?? '')}
          />
          <FilterMenu
            label={type === 'person' ? 'Personas' : type === 'vehicle' ? 'Vehículos' : 'Tipo'}
            hideCount
            options={[
              { value: 'person', label: 'Personas' },
              { value: 'vehicle', label: 'Vehículos' },
            ]}
            selected={type ? [type] : []}
            onChange={([v]) => setType((v ?? '') as typeof type)}
          />
          {companies.length > 1 && (
            <FilterMenu
              label={contractorId ? (companies.find(([id]) => id === contractorId)?.[1] ?? 'Empresa') : 'Empresa'}
              hideCount
              options={companies.map(([id, name]) => ({ value: id, label: name }))}
              selected={contractorId ? [contractorId] : []}
              onChange={([v]) => setContractorId(v ?? '')}
            />
          )}
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="h-9 rounded-xl px-2.5 text-[12.5px] font-medium text-gray-500 hover:bg-gray-100 hover:text-gray-900"
            >
              Limpiar
            </button>
          )}
        </div>
        <Btn variant="secondary" onClick={() => void refresh()} loading={refreshing}>
          {!refreshing && <RefreshCw size={14} strokeWidth={1.75} aria-hidden />} Actualizar
        </Btn>
      </div>

      <ErrorNote>{error}</ErrorNote>

      <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
        <div className="flex flex-wrap items-center gap-1.5 border-b border-gray-100 px-4 py-3">
          {tabs.map(([key, label, n]) => (
            <button
              key={key}
              type="button"
              aria-pressed={show === key}
              onClick={() => {
                setShow(key)
                setLimit(PAGE)
              }}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[12.5px] font-medium transition-colors',
                show === key
                  ? 'border-gray-900 bg-gray-900 text-white'
                  : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 hover:text-gray-900',
              )}
            >
              {label} <span className={cn('tabular-nums', show === key ? 'text-white/60' : 'text-gray-400')}>{n}</span>
            </button>
          ))}
        </div>

        {visible.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <span className="flex size-11 items-center justify-center rounded-2xl bg-gray-100 text-gray-500">
              <ClipboardCheck size={20} strokeWidth={1.75} aria-hidden />
            </span>
            <p className="mt-3 text-[14px] font-medium text-gray-900">
              {rows.length === 0
                ? 'Todavía no hay personal ni vehículos'
                : show === 'yes' && !hasFilters
                  ? 'Todavía no entró nadie'
                  : 'Nadie coincide con estos filtros'}
            </p>
            <p className="mt-1 max-w-sm text-[13px] text-gray-500">
              {rows.length === 0
                ? 'Cargá las empresas con su personal y sus vehículos en Empresas.'
                : show === 'yes' && !hasFilters
                  ? 'Los ingresos aparecen acá apenas los registran en Control de acceso.'
                  : 'Probá con otra etapa, otro día u otra búsqueda.'}
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 h-9 rounded-xl border border-gray-200 bg-white px-3.5 text-[13px] font-medium text-gray-700 hover:bg-gray-50"
              >
                Limpiar filtros
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="hidden grid-cols-[minmax(0,1.6fr)_110px_minmax(0,1fr)_150px_110px] gap-4 border-b border-gray-100 px-4 py-2.5 text-[12px] text-gray-500 md:grid">
              <span>Persona o vehículo</span>
              <span>DNI</span>
              <span>Empresa</span>
              <span>Último ingreso</span>
              <span className="text-right">Estado</span>
            </div>
            <ul className="divide-y divide-gray-100">
              {visible.slice(0, limit).map((r, i) => {
                const last = r.matched[r.matched.length - 1]
                const count = r.matched.reduce((n, e) => n + e.count, 0)
                return (
                  <li
                    key={`${r.type}-${r.id}`}
                    className={cn(
                      'nb-row grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 md:grid-cols-[minmax(0,1.6fr)_110px_minmax(0,1fr)_150px_110px]',
                      r.blocked && 'bg-red-50/40',
                    )}
                    style={{ animationDelay: `${Math.min(i, 12) * 25}ms` }}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      {r.type === 'person' ? (
                        <span
                          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-gray-100 text-[11.5px] font-medium text-gray-600"
                          aria-label="Persona"
                        >
                          {initials(r.label)}
                        </span>
                      ) : (
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-500">
                          <Car size={15} strokeWidth={1.75} aria-label="Vehículo" />
                        </span>
                      )}
                      <span className="min-w-0">
                        <span className="flex items-center gap-2">
                          {r.type === 'person' ? (
                            <span className="truncate text-[13px] font-medium text-gray-900">{r.label}</span>
                          ) : (
                            <span className="rounded-md border-[1.5px] border-gray-900 px-1.5 text-[12px] font-medium uppercase tabular-nums tracking-wider text-gray-900">
                              {r.label}
                            </span>
                          )}
                          {r.blocked && (
                            <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-red-600">
                              <Ban size={11} aria-hidden /> Bloqueado
                            </span>
                          )}
                        </span>
                        <span className="block truncate text-[12px] tabular-nums text-gray-500">
                          {r.type === 'person' && r.detail && (
                            <span className="md:hidden">
                              DNI {formatDni(r.detail)}
                              {r.extra ? ' · ' : ''}
                            </span>
                          )}
                          {r.type === 'person' ? r.extra || (r.detail ? '' : '—') : [r.detail, r.extra].filter(Boolean).join(' · ') || '—'}
                          <span className="md:hidden"> · {r.contractor}</span>
                        </span>
                      </span>
                    </span>
                    <span className="hidden text-[13px] tabular-nums text-gray-700 md:block">
                      {r.type === 'person' && r.detail ? formatDni(r.detail) : <span className="text-gray-400">—</span>}
                    </span>
                    <span className="hidden min-w-0 md:block">
                      <Link
                        href={`${ACCREDITATION_HOME}/${eventId}/personal/${r.contractor_id}`}
                        className="block truncate text-[13px] text-gray-700 underline-offset-2 hover:text-gray-900 hover:underline"
                      >
                        {r.contractor}
                      </Link>
                    </span>
                    <span className="hidden text-[13px] text-gray-700 md:block">
                      {last ? (
                        <>
                          <span className="capitalize">{formatDay(last.day)}</span>, {timeFmt.format(new Date(last.last_at))}
                          {count > 1 && <span className="block text-[12px] text-gray-500">{count} ingresos</span>}
                        </>
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </span>
                    <span className="flex flex-col items-end gap-0.5">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[12px] font-medium',
                          r.attended ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-500',
                        )}
                      >
                        <span className={cn('size-1.5 rounded-full', r.attended ? 'bg-green-600' : 'bg-gray-400')} aria-hidden />
                        {r.attended ? 'Asistió' : 'No asistió'}
                      </span>
                      {last && (
                        <span className="text-[11px] text-gray-500 md:hidden">
                          {formatDay(last.day)}, {timeFmt.format(new Date(last.last_at))}
                        </span>
                      )}
                    </span>
                  </li>
                )
              })}
            </ul>
            {visible.length > limit && (
              <div className="border-t border-gray-100 px-4 py-3 text-center">
                <Btn variant="ghost" onClick={() => setLimit(n => n + PAGE)}>
                  Mostrar {Math.min(PAGE, visible.length - limit)} más
                </Btn>
              </div>
            )}
          </>
        )}
      </div>
      <p className="text-[12px] text-gray-500">Cuenta como asistencia el ingreso registrado en Control de acceso.</p>
    </div>
  )
}

const statCard = 'nb-rise flex min-h-[124px] flex-col rounded-2xl border border-line bg-white p-4 shadow-card'
const fmt = new Intl.NumberFormat('es-AR')

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '·'
}

function SplitStat({
  label,
  done,
  total,
  noun,
  delay,
}: {
  label: string
  done: number
  total: number
  noun: [string, string]
  delay: number
}) {
  const missing = total - done
  return (
    <div className={statCard} style={{ animationDelay: `${delay}ms` }}>
      <p className="text-[12px] text-gray-500">{label}</p>
      <p className="mt-1 text-[26px] font-medium tabular-nums tracking-tight text-gray-900">
        <AnimatedCount value={done} delay={delay} />
        <span className="text-gray-400"> de </span>
        <AnimatedCount value={total} delay={delay} />
      </p>
      <div className="mt-auto pt-3">
        <div className="h-1.5 overflow-hidden rounded-full bg-gray-100">
          {done > 0 && (
            <div
              className="nb-bar h-full rounded-full bg-green-600"
              style={{ width: `${(done / total) * 100}%`, animationDelay: `${delay}ms` }}
            />
          )}
        </div>
        <p className="mt-1.5 text-[12px] text-gray-500">
          {total === 0
            ? `Sin ${noun[1]}`
            : missing === 0
              ? 'Entraron todos'
              : `Faltan ${fmt.format(missing)} ${missing === 1 ? noun[0] : noun[1]}`}
        </p>
      </div>
    </div>
  )
}

function Ring({ value }: { value: number }) {
  const size = 72
  const stroke = 8
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const len = Math.max(0, Math.min(1, value)) * c
  return (
    <span className="relative shrink-0">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#F3F4F6" strokeWidth={stroke} />
        {len > 0 && (
          <circle
            className="nb-ring"
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="#16A34A"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c - len}
            style={{ '--nb-c': `${c}px` } as CSSProperties}
          />
        )}
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[14px] font-medium tabular-nums text-gray-900">
        {Math.round(value * 100)}%
      </span>
    </span>
  )
}
