'use client'

import { Check, ChevronRight, Download, FileUp, Search, UserPlus, X } from 'lucide-react'
import { type CSSProperties, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'

import { AnimatedCount } from '@/components/organizer/dashboard/AnimatedNumber'

import { useAccreditationEvent } from '@/components/accreditation/AccreditationEventContext'
import { Btn, ErrorNote, inputClass } from '@/components/accreditation/ui'
import { OrganizerToolHeading } from '@/components/organizer/OrganizerToolHeading'
import { AddAttendeeDrawer } from '@/components/accreditation/AddAttendeeDrawer'
import { ImportAttendeesDrawer } from '@/components/accreditation/ImportAttendeesDrawer'
import { AttendeeDetailSheet } from '@/components/accreditation/AttendeeDetailSheet'
import { ORGANIZER_MOTION_CSS } from '@/components/organizer/motionStyles'
import {
  type Attendee,
  type AttendeesPage,
  downloadAttendeesCsv,
  fetchAttendees,
  answerText,
  formatDocument,
  fullName,
} from '@/lib/accreditation'
import { attendeeListFor, filterAttendees } from '@/lib/attendeeList'
import { FilterMenu } from '@/components/organizer/orders/FilterMenu'
import { FaceAvatar } from '@/components/ui/FaceAvatar'
import { PaginationBar } from '@/components/ui/PaginationBar'
import { cn } from '@/lib/utils'
import { SkeletonRegion, TableSkeleton } from '@/components/organizer/skeletons'

const PAGE_SIZE = 50
/** Cada cuánto se actualiza la lista con la pantalla abierta; si es larga, menos seguido (baja entera). */
const MAX_AGE_MS = 30_000
const MAX_AGE_LONG_MS = 180_000
const LONG_LIST = 500
type StatusFilter = '' | 'checked_in' | 'pending'


/** Asistentes registrados: búsqueda, filtros por estado y por respuesta, detalle, CSV. */
export function AttendeesView() {
  const { event, reload } = useAccreditationEvent()
  const [q, setQ] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)
  const [debouncedQ, setDebouncedQ] = useState('')
  const [status, setStatus] = useState<StatusFilter>('')
  const [answerFilters, setAnswerFilters] = useState<Record<string, string>>({})
  const [page, setPage] = useState(1)
  const [searched, setSearched] = useState<{ key: string; data: AttendeesPage } | null>(null)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<Attendee | null>(null)
  const [exporting, setExporting] = useState(false)
  const [importing, setImporting] = useState(false)
  const [adding, setAdding] = useState(false)
  const list = useMemo(() => attendeeListFor(event.id), [event.id])
  const { page: loaded, complete, error: loadError } = useSyncExternalStore(list.subscribe, list.getState, list.getState)

  // Solo importa si busca el servidor (todavía no está la lista entera): espera a que se deje de escribir.
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q.trim()), 250)
    return () => clearTimeout(t)
  }, [q])

  // Al entrar se muestra lo que ya había y se actualiza atrás; también al volver a la pestaña y cada tanto.
  useEffect(() => {
    void list.refresh(5_000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        const total = list.getState().page?.pagination.total ?? 0
        void list.refresh(total > LONG_LIST ? MAX_AGE_LONG_MS : MAX_AGE_MS)
      }
    }
    const timer = setInterval(onVisible, MAX_AGE_MS)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [list])

  const searchText = complete ? q.trim() : debouncedQ
  const query = useMemo(() => {
    const p = new URLSearchParams()
    if (searchText) p.set('q', searchText)
    if (status) p.set('status', status)
    for (const [k, v] of Object.entries(answerFilters)) if (v) p.set(`f.${k}`, v)
    return p
  }, [searchText, status, answerFilters])

  const filtered = query.size > 0
  const localRows = useMemo(() => {
    if (!loaded || (filtered && !complete)) return null
    return filtered ? filterAttendees(loaded.attendees, loaded.fields, { q: searchText, status, answers: answerFilters }) : loaded.attendees
  }, [loaded, complete, filtered, searchText, status, answerFilters])
  const localTotal = filtered ? (localRows?.length ?? 0) : (loaded?.pagination.total ?? 0)
  const local = localRows && Math.min(page * PAGE_SIZE, localTotal) <= localRows.length

  // Lo que todavía no está en el dispositivo lo busca el servidor.
  const needsServer = Boolean(loaded) && !local
  const serverKey = `${query}&page=${page}`
  useEffect(() => {
    if (!needsServer) return
    let cancelled = false
    const p = new URLSearchParams(query)
    p.set('page', String(page))
    p.set('page_size', String(PAGE_SIZE))
    void fetchAttendees(event.id, p).then(r => {
      if (cancelled) return
      if (r.ok) {
        setSearched({ key: serverKey, data: r.data })
        setError('')
      } else setError(r.error)
    })
    return () => {
      cancelled = true
    }
  }, [event.id, query, page, needsServer, serverKey, loaded])

  // Mientras responde el servidor queda lo anterior a la vista, más claro.
  const waiting = needsServer && searched?.key !== serverKey
  const data = loaded ?? searched?.data
  const total = local ? localTotal : (searched?.data.pagination.total ?? loaded?.pagination.total ?? 0)
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  // Si al actualizar quedó menos gente, la última página puede ya no existir.
  const shownPage = Math.min(page, totalPages)
  const attendees = local
    ? localRows.slice((shownPage - 1) * PAGE_SIZE, shownPage * PAGE_SIZE)
    : (searched?.data.attendees ?? loaded?.attendees.slice(0, PAGE_SIZE) ?? [])

  // Las filas entran animadas solo al abrir: al buscar o pasar de página aparecen ya.
  const [settled, setSettled] = useState(false)
  const hasLoaded = Boolean(loaded)
  useEffect(() => {
    if (!hasLoaded) return
    const t = setTimeout(() => setSettled(true), 700)
    return () => clearTimeout(t)
  }, [hasLoaded])

  const changeStatus = (s: StatusFilter) => {
    setStatus(s)
    setPage(1)
  }
  const changeAnswerFilters = (next: Record<string, string>) => {
    setAnswerFilters(next)
    setPage(1)
  }

  const fields = data?.fields ?? event.config?.fields ?? []
  // Una columna que nadie tiene cargada no se muestra.
  const filled = data?.filled_fields
  const hasData = (key: string) => !filled || filled.includes(key)
  const visibleCustom = fields.filter(f => !f.builtin && !f.hidden && hasData(f.key))
  const filterable = fields.filter(f => !f.hidden && (f.type === 'choice' || f.type === 'checkbox'))
  const showDni = event.no_qr || fields.some(f => f.key === 'dni' && !f.hidden)
  const showDniColumn = showDni && hasData('dni')
  const showOrganization = hasData('organization')
  // Las columnas importadas se ven siempre; del formulario van las primeras (todas están en el detalle).
  const tableColumns = [...visibleCustom.filter(f => !f.list_only).slice(0, showDniColumn ? 2 : 3), ...visibleCustom.filter(f => f.list_only)]
  const counts = data?.counts ?? event.counts
  const activeFilters = Object.values(answerFilters).filter(Boolean).length + (status ? 1 : 0)

  const exportCsv = async () => {
    setExporting(true)
    const r = await downloadAttendeesCsv(event.id, query, `asistentes-${event.slug}.csv`)
    setExporting(false)
    if (!r.ok) setError(r.error)
  }

  return (
    <div className="mx-auto max-w-6xl pb-16">
      <style>{ORGANIZER_MOTION_CSS}</style>
      <OrganizerToolHeading
        title="Asistentes"
        actions={
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <Btn variant="secondary" className="max-sm:px-2.5" onClick={() => void exportCsv()} loading={exporting}>
              <Download size={14} strokeWidth={1.75} aria-hidden /> Exportar CSV
            </Btn>
            {event.no_qr && (
              <Btn variant="secondary" className="max-sm:px-2.5" onClick={() => setImporting(true)}>
                <FileUp size={14} strokeWidth={1.75} aria-hidden /> Importar Excel
              </Btn>
            )}
            {/* En el celular va solo el ícono, para que los tres botones entren en una fila. */}
            <Btn onClick={() => setAdding(true)} aria-label="Agregar asistente" className="max-sm:w-9 max-sm:shrink-0 max-sm:px-0">
              <UserPlus strokeWidth={1.75} className="size-4 sm:size-3.5" aria-hidden /> <span className="max-sm:hidden">Agregar asistente</span>
            </Btn>
          </div>
        }
      />

      <AttendanceStats registered={counts.registered} checkedIn={counts.checked_in} capacity={event.capacity ?? null} />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1">
          <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden />
          <input
            ref={searchRef}
            className={cn(inputClass, 'pl-10', q && 'pr-11')}
            value={q}
            onChange={e => {
              setQ(e.target.value)
              setPage(1)
            }}
            // Ya se busca al escribir: en el celular, Enter baja el teclado para ver los resultados.
            onKeyDown={e => {
              if (e.key === 'Enter' && window.matchMedia?.('(pointer: coarse)').matches) e.currentTarget.blur()
            }}
            enterKeyHint="search"
            autoComplete="off"
            placeholder={showDni ? 'Buscar por nombre, DNI, email, organización o Nº' : 'Buscar por nombre, email, organización, celular o Nº'}
            aria-label="Buscar asistentes"
          />
          {q && (
            <button
              type="button"
              aria-label="Borrar búsqueda"
              onClick={() => {
                setQ('')
                setPage(1)
                searchRef.current?.focus()
              }}
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-xl text-gray-400 hover:text-gray-900"
            >
              <X size={16} strokeWidth={2} aria-hidden />
            </button>
          )}
        </div>
        <div className="flex shrink-0 flex-wrap gap-1.5">
          {(
            [
              ['', 'Todos'],
              ['checked_in', 'Acreditados'],
              ['pending', 'Sin acreditar'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value || 'all'}
              type="button"
              onClick={() => changeStatus(value)}
              aria-pressed={status === value}
              className={cn(
                'inline-flex h-8 items-center rounded-lg border px-3 text-[12.5px] font-medium transition-colors',
                status === value ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 hover:text-gray-900',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {filterable.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {filterable.map(f => (
            <FilterMenu
              key={f.key}
              label={
                answerFilters[f.key]
                  ? `${f.label}: ${f.type === 'checkbox' ? (answerFilters[f.key] === '1' ? 'sí' : 'no') : answerFilters[f.key]}`
                  : f.label
              }
              hideCount
              options={
                f.type === 'checkbox'
                  ? [
                      { value: '1', label: 'Sí' },
                      { value: '0', label: 'No' },
                    ]
                  : (f.options ?? []).map(o => ({ value: o, label: o }))
              }
              selected={answerFilters[f.key] ? [answerFilters[f.key]] : []}
              onChange={([v]) => changeAnswerFilters({ ...answerFilters, [f.key]: v ?? '' })}
            />
          ))}
          {activeFilters > 0 && (
            <button
              type="button"
              onClick={() => {
                changeAnswerFilters({})
                changeStatus('')
              }}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-gray-500 hover:text-gray-900"
            >
              <X size={13} aria-hidden /> Limpiar filtros
            </button>
          )}
        </div>
      )}

      <ErrorNote>{error || loadError}</ErrorNote>

      <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
        {/* En celular entran solo nombre y estado; el resto se ve al tocar la fila. */}
        <div className="md:overflow-x-auto">
          <table className="w-full table-fixed text-left text-[13px] md:min-w-[720px] md:table-auto">
            <thead className="border-b border-gray-100 text-[12px] font-medium text-gray-500">
              <tr>
                <th className="px-4 py-3">Asistente</th>
                {showDniColumn && <th className="hidden px-4 py-3 md:table-cell">DNI</th>}
                {showOrganization && <th className="hidden px-4 py-3 md:table-cell">Organización</th>}
                {tableColumns.map(f => (
                  <th key={f.key} className="hidden max-w-[180px] truncate px-4 py-3 md:table-cell">{f.label}</th>
                ))}
                <th className="w-[106px] px-2 py-3 md:w-auto md:px-4">Estado</th>
                <th className="w-12 px-2 py-3" />
              </tr>
            </thead>
            <tbody aria-busy={waiting || undefined} className={cn(waiting && 'opacity-50 transition-opacity')}>
              {attendees.map((a, i) => (
                <tr
                  key={a.id}
                  style={settled ? undefined : { animationDelay: `${Math.min(i, 12) * 25}ms` }}
                  onClick={() => setSelected(a)}
                  aria-current={selected?.id === a.id || undefined}
                  className={cn(
                    'cursor-pointer border-b border-gray-100 transition-colors last:border-0',
                    selected?.id === a.id ? 'bg-gray-50' : 'hover:bg-gray-50',
                    !settled && 'nb-row',
                  )}
                >
                  <td className="relative px-4 py-3">
                    {selected?.id === a.id && <span className="absolute inset-y-0 left-0 w-0.5 bg-gray-900" aria-hidden />}
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="hidden shrink-0 md:block">
                        <FaceAvatar seed={a.email || fullName(a)} size={32} />
                      </span>
                      <div className="min-w-0">
                        <p className="line-clamp-2 break-words font-medium text-gray-900 md:line-clamp-none md:truncate">{fullName(a)}</p>
                        {a.checked_in && Boolean(a.entered_by?.length) && (
                          <p className="mt-0.5 break-words text-[12px] leading-snug text-gray-700">
                            <span className="text-gray-500">Entró en su lugar:</span> {a.entered_by?.join(', ')}
                          </p>
                        )}
                        <p className="hidden truncate text-[12px] text-gray-500 md:block">{a.email ?? 'Sin email'}</p>
                      </div>
                    </div>
                  </td>
                  {showDniColumn && <td className="hidden whitespace-nowrap px-4 py-3 tabular-nums text-gray-700 md:table-cell">{formatDocument(a.dni) || '—'}</td>}
                  {showOrganization && <td className="hidden px-4 py-3 text-gray-700 md:table-cell">{a.organization || '—'}</td>}
                  {tableColumns.map(f => (
                    <td key={f.key} className="hidden max-w-[180px] truncate px-4 py-3 text-gray-700 md:table-cell">{answerText(f, a.answers[f.key])}</td>
                  ))}
                  <td className="px-2 py-3 md:px-4">
                    {a.checked_in ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                        <Check size={12} aria-hidden /> Acreditado
                      </span>
                    ) : (
                      <span className="whitespace-nowrap rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-600">Sin acreditar</span>
                    )}
                  </td>
                  <td className="px-2 py-3">
                    {/* El clic sube a la fila; el botón deja abrir el detalle con teclado o lector de pantalla. */}
                    <button
                      type="button"
                      aria-label={`Ver datos de ${fullName(a)}`}
                      className="flex size-8 items-center justify-center rounded-full bg-gray-100 text-gray-600 md:bg-transparent md:text-gray-400"
                    >
                      <ChevronRight size={16} aria-hidden />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!data && !error && !loadError && (
          <SkeletonRegion label="Cargando asistentes">
            <TableSkeleton
              bare
              grid="md:grid-cols-[minmax(200px,1.4fr)_minmax(120px,1fr)_140px_110px_24px] md:gap-x-6"
              rows={6}
              cells={[
                { type: 'stack', w: ['w-28', 'w-36', 'w-24'], w2: ['w-40', 'w-32', 'w-44'] },
                { type: 'text', w: ['w-24', 'w-16', 'w-28'] },
                { type: 'text', w: 'w-24' },
                { type: 'pill', w: ['w-20', 'w-16'] },
                { type: 'dots' },
              ]}
            />
          </SkeletonRegion>
        )}
        {data && attendees.length === 0 && (
          <p className="px-4 py-12 text-center text-[13px] text-gray-500">
            {filtered ? 'Nadie coincide con la búsqueda.' : event.no_qr ? 'Todavía no hay nadie. Compartí el link del formulario, importá tu lista desde un Excel o agregá a alguien a mano.' : 'Todavía no se registró nadie. Compartí el link del formulario o agregá a alguien a mano.'}
          </p>
        )}
      </div>

      {totalPages > 1 && (
        <div className="mt-4 flex flex-col items-center justify-between gap-2 sm:flex-row">
          <span className="text-[12.5px] text-gray-500 tabular-nums">{total} asistentes</span>
          <PaginationBar page={shownPage} pageSize={PAGE_SIZE} total={total} onPageChange={setPage} />
        </div>
      )}

      <AddAttendeeDrawer
        open={adding}
        onClose={() => setAdding(false)}
        onAdded={() => {
          setPage(1)
          void list.reload()
          void reload()
        }}
      />

      <ImportAttendeesDrawer
        open={importing}
        onClose={() => setImporting(false)}
        onImported={() => {
          setPage(1)
          void list.reload()
          void reload()
        }}
      />

      {selected && (() => {
        const i = attendees.findIndex(x => x.id === selected.id)
        return (
          <AttendeeDetailSheet
            attendee={selected}
            fields={fields}
            eventId={event.id}
            onClose={() => setSelected(null)}
            onPrev={i > 0 ? () => setSelected(attendees[i - 1]) : undefined}
            onNext={i >= 0 && i < attendees.length - 1 ? () => setSelected(attendees[i + 1]) : undefined}
            onRemoved={() => {
              list.remove(selected.id)
              setSelected(null)
              void list.reload()
            }}
          />
        )
      })()}
    </div>
  )
}

const statCard = 'nb-rise flex min-h-[132px] flex-col rounded-2xl border border-line bg-white p-4 shadow-card'

/** Registrados, acreditados y asistencia, con su barra o anillo. Los números cuentan al cargar.
 * En el celular va solo asistencia, que ya dice los otros dos números. */
function AttendanceStats({ registered, checkedIn, capacity }: { registered: number; checkedIn: number; capacity: number | null }) {
  const pending = Math.max(0, registered - checkedIn)
  const pct = registered ? checkedIn / registered : 0
  const fill = capacity ? Math.min(1, registered / capacity) : null
  return (
    <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
      <style>{'@keyframes nb-bar { from { transform: scaleX(0) } } .nb-bar { transform-origin: left; animation: nb-bar 700ms cubic-bezier(0.16,1,0.3,1) both } @keyframes nb-ring { from { stroke-dashoffset: var(--nb-c) } } .nb-ring { animation: nb-ring 900ms cubic-bezier(0.16,1,0.3,1) 120ms both } @media (prefers-reduced-motion: reduce) { .nb-bar, .nb-ring { animation: none } }'}</style>

      <div className={cn(statCard, 'max-sm:hidden')}>
        <StatHead label="Registrados" />
        <AnimatedCount value={registered} className="mt-1 text-[26px] font-medium tabular-nums tracking-tight text-gray-900" />
        <div className="mt-auto pt-3">
          {fill !== null ? (
            <>
              <div className="h-1.5 overflow-hidden rounded-full bg-gray-100">
                <div
                  className={cn('nb-bar h-full rounded-full', fill >= 1 ? 'bg-red-500' : fill >= 0.85 ? 'bg-amber-500' : 'bg-gray-900')}
                  style={{ width: `${Math.max(fill * 100, registered ? 2 : 0)}%` }}
                />
              </div>
              <p className="mt-1.5 flex justify-between text-[12px] text-gray-500">
                <span>{fill >= 1 ? 'Cupo completo' : `Quedan ${new Intl.NumberFormat('es-AR').format(Math.max(0, capacity! - registered))} lugares`}</span>
                <span className="tabular-nums">de {new Intl.NumberFormat('es-AR').format(capacity!)}</span>
              </p>
            </>
          ) : (
            <p className="text-[12px] text-gray-500">Sin límite de cupo</p>
          )}
        </div>
      </div>

      <div className={cn(statCard, 'max-sm:hidden')} style={{ animationDelay: '60ms' }}>
        <StatHead label="Acreditados" />
        <AnimatedCount value={checkedIn} delay={60} className="mt-1 text-[26px] font-medium tabular-nums tracking-tight text-gray-900" />
        <div className="mt-auto pt-3">
          <div className="flex h-1.5 gap-[2px] overflow-hidden rounded-full bg-gray-100">
            {checkedIn > 0 && <div className="nb-bar h-full rounded-full bg-green-600" style={{ width: `${pct * 100}%` }} />}
          </div>
          <p className="mt-1.5 flex justify-between text-[12px] text-gray-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-green-600" aria-hidden /> Entraron
            </span>
            <span className="tabular-nums">{pending === 0 ? (registered ? 'Entraron todos' : '—') : `${new Intl.NumberFormat('es-AR').format(pending)} sin acreditar`}</span>
          </p>
        </div>
      </div>

      <div className={cn(statCard, 'flex-row items-center gap-4')} style={{ animationDelay: '120ms' }}>
        <div className="flex min-w-0 flex-1 flex-col self-stretch">
          <StatHead label="Asistencia" />
          {registered ? (
            <p className="mt-1 text-[26px] font-medium tabular-nums tracking-tight text-gray-900">
              <AnimatedCount value={checkedIn} delay={120} />
              <span className="text-gray-400"> de </span>
              <AnimatedCount value={registered} delay={120} />
            </p>
          ) : null}
          {registered ? (
            <p className="mt-auto pt-3 text-[12px] text-gray-500">
              {pending === 0 ? 'Asistencia completa' : `Faltan ${new Intl.NumberFormat('es-AR').format(pending)} para el 100%`}
            </p>
          ) : (
            <>
              <p className="mt-1 text-[26px] font-medium tracking-tight text-gray-300">—</p>
              <p className="mt-auto text-[12px] text-gray-500">Todavía no hay registros</p>
            </>
          )}
        </div>
        <div className="relative shrink-0">
          <Ring value={pct} />
          <span className="absolute inset-0 flex items-center justify-center">
            {registered ? (
              <AnimatedCount value={Math.round(pct * 100)} suffix="%" delay={120} className="text-[17px] font-medium tabular-nums tracking-tight text-gray-900" />
            ) : (
              <span className="text-[17px] font-medium text-gray-300">—</span>
            )}
          </span>
        </div>
      </div>
    </div>
  )
}

function StatHead({ label }: { label: string }) {
  return <p className="text-[12px] text-gray-500">{label}</p>
}

function Ring({ value }: { value: number }) {
  const size = 88
  const stroke = 8
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const len = Math.max(0, Math.min(1, value)) * c
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0 -rotate-90" aria-hidden>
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
  )
}

