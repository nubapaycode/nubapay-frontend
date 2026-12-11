'use client'

import { Car, CheckCircle2, CircleDashed, RefreshCw, Search, User } from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { Btn, ErrorNote, inputClass } from '@/components/accreditation/ui'
import { Spinner } from '@/components/ui/Spinner'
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

  if (rows === null) {
    return error ? (
      <ErrorNote>{error}</ErrorNote>
    ) : (
      <div className="flex min-h-[30vh] items-center justify-center">
        <Spinner size="lg" className="text-gray-900" />
      </div>
    )
  }

  const tabs: [Show, string, number][] = [
    ['all', 'Todos', matches.length],
    ['yes', 'Asistieron', attended],
    ['no', 'No asistieron', matches.length - attended],
  ]
  const selectClass = `${inputClass} sm:w-auto`

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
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
              'rounded-xl border px-3.5 py-2 text-[13px] font-semibold',
              show === key ? 'border-[#0A0A0F] bg-[#0A0A0F] text-white' : 'border-black/10 bg-white text-[#55555F] hover:bg-gray-50',
            )}
          >
            {label} <span className="tabular-nums opacity-70">{n}</span>
          </button>
        ))}
        <Btn variant="secondary" className="ml-auto" onClick={() => void refresh()} loading={refreshing}>
          <RefreshCw size={14} aria-hidden /> Actualizar
        </Btn>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <div className="relative sm:min-w-[220px] sm:flex-1">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A8A8B3]" aria-hidden />
          <input className={`${inputClass} pl-10`} placeholder="Nombre, DNI, patente o empresa" value={q} onChange={e => setQ(e.target.value)} />
        </div>
        <select
          aria-label="Etapa"
          className={selectClass}
          value={phase}
          onChange={e => {
            const next = e.target.value as '' | Phase
            setPhase(next)
            if (next && day && !attendanceDays(rows, next).includes(day)) setDay('')
          }}
        >
          <option value="">Todas las etapas</option>
          {PHASES.map(p => (
            <option key={p} value={p}>
              {PHASE_LABEL[p]}
            </option>
          ))}
        </select>
        <select aria-label="Día" className={selectClass} value={day} onChange={e => setDay(e.target.value)}>
          <option value="">Cualquier día</option>
          {/* Hoy se puede elegir siempre, aunque nadie lo tenga cargado. */}
          {Array.from(new Set(phase || !today ? days : [...days, today]))
            .sort()
            .map(d => (
              <option key={d} value={d}>
                {formatDay(d)}
                {d === today ? ' (hoy)' : ''}
              </option>
            ))}
        </select>
        <select aria-label="Tipo" className={selectClass} value={type} onChange={e => setType(e.target.value as typeof type)}>
          <option value="">Personas y vehículos</option>
          <option value="person">Personas</option>
          <option value="vehicle">Vehículos</option>
        </select>
        {companies.length > 1 && (
          <select aria-label="Empresa" className={selectClass} value={contractorId} onChange={e => setContractorId(e.target.value)}>
            <option value="">Todas las empresas</option>
            {companies.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        )}
      </div>

      <ErrorNote>{error}</ErrorNote>

      {visible.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-black/10 px-6 py-12 text-center text-[13px] text-[#8A8A96]">
          {rows.length === 0 ? 'Todavía no hay personal ni vehículos cargados.' : 'Nadie coincide con estos filtros.'}
        </p>
      ) : (
        <ul className="divide-y divide-black/[0.06] overflow-hidden rounded-2xl border border-black/[0.07] bg-white">
          {visible.slice(0, limit).map(r => {
            const last = r.matched[r.matched.length - 1]
            const count = r.matched.reduce((n, e) => n + e.count, 0)
            return (
              <li key={`${r.type}-${r.id}`} className="flex items-center gap-3 px-4 py-3">
                {r.type === 'person' ? (
                  <User size={16} className="shrink-0 text-[#A8A8B3]" aria-label="Persona" />
                ) : (
                  <Car size={16} className="shrink-0 text-[#A8A8B3]" aria-label="Vehículo" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-medium text-[#0A0A0F]">
                    {r.label}
                    {r.detail && (
                      <span className="font-normal tabular-nums text-[#8A8A96]"> · {r.type === 'person' ? `DNI ${formatDni(r.detail)}` : r.detail}</span>
                    )}
                  </p>
                  <p className="truncate text-[12px] text-[#8A8A96]">
                    <Link href={`${ACCREDITATION_HOME}/${eventId}/personal/${r.contractor_id}`} className="underline-offset-2 hover:underline">
                      {r.contractor}
                    </Link>
                    {r.extra && ` · ${r.extra}`}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold',
                      r.attended ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-600',
                    )}
                  >
                    {r.attended ? <CheckCircle2 size={12} aria-hidden /> : <CircleDashed size={12} aria-hidden />}
                    {r.attended ? 'Asistió' : 'No asistió'}
                  </span>
                  {last && (
                    <p className="mt-0.5 text-[11px] text-[#8A8A96]">
                      {formatDay(last.day)}, {timeFmt.format(new Date(last.last_at))}
                      {count > 1 && ` · ${count} ingresos`}
                    </p>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {visible.length > limit && (
        <div className="text-center">
          <Btn variant="secondary" onClick={() => setLimit(n => n + PAGE)}>
            Mostrar más ({visible.length - limit})
          </Btn>
        </div>
      )}
      <p className="text-[12px] text-[#8A8A96]">Cuenta como asistencia el ingreso registrado en Control de acceso.</p>
    </div>
  )
}
