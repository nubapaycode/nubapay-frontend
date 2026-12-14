'use client'

import { Check, RotateCcw, Search, UserX } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { useAccreditationEvent } from '@/components/accreditation/AccreditationEventContext'
import { Btn, ErrorNote } from '@/components/accreditation/ui'
import { OrganizerToolHeading } from '@/components/organizer/OrganizerToolHeading'
import { SkeletonRegion } from '@/components/organizer/skeletons'
import { PaginationBar } from '@/components/ui/PaginationBar'
import { Skeleton } from '@/components/ui/Skeleton'
import { type DoorAttendee, type DoorPage, fetchDoorList, formatDocument, fullName, setDoorCheckIn } from '@/lib/accreditation'
import { cn } from '@/lib/utils'

const PAGE_SIZE = 50
/** Con varias puertas a la vez, la lista se pone al día sola. */
const REFRESH_MS = 20_000
type StatusFilter = '' | 'pending' | 'checked_in'

function enteredAt(iso: string | null): string {
  const d = iso ? new Date(iso) : null
  if (!d || isNaN(d.getTime())) return 'Ingresó'
  const today = d.toDateString() === new Date().toDateString()
  const when = new Intl.DateTimeFormat('es-AR', {
    ...(today ? {} : { day: 'numeric', month: 'short' }),
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(d)
  return `Ingresó ${today ? 'a las ' : ''}${when}`
}

/** Lista de asistencia de la puerta (eventos sin QR): se busca por DNI o nombre y se registra el ingreso. */
export function DoorListView() {
  const { event } = useAccreditationEvent()
  const [q, setQ] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [status, setStatus] = useState<StatusFilter>('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState<DoorPage | null>(null)
  /** Búsqueda a la que corresponde `data` (para no decir "no está" mientras todavía busca). */
  const [loadedQ, setLoadedQ] = useState('')
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const seq = useRef(0)

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(q.trim())
      setPage(1)
    }, 200)
    return () => clearTimeout(t)
  }, [q])

  const load = useCallback(async () => {
    const id = ++seq.current
    const p = new URLSearchParams({ page: String(page), page_size: String(PAGE_SIZE) })
    if (debouncedQ) p.set('q', debouncedQ)
    // Al buscar a alguien se mira en toda la lista: si ya entró, tiene que aparecer igual.
    else if (status) p.set('status', status)
    const r = await fetchDoorList(event.id, p)
    if (id !== seq.current) return
    if (r.ok) {
      setData(r.data)
      setLoadedQ(debouncedQ)
      setError('')
    } else setError(r.error)
  }, [event.id, debouncedQ, status, page])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga de datos
    void load()
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') void load()
    }, REFRESH_MS)
    return () => clearInterval(t)
  }, [load])

  useEffect(() => inputRef.current?.focus(), [])

  const mark = async (a: DoorAttendee, entered: boolean) => {
    setBusyId(a.id)
    setError('')
    const r = await setDoorCheckIn(event.id, a.id, entered)
    setBusyId(null)
    // Si otra puerta se adelantó (`already`), se avisa y se muestra como quedó.
    await load()
    if (!r.ok) {
      setError(r.code === 'already' ? `${fullName(a)}: ${r.error.charAt(0).toLowerCase()}${r.error.slice(1)}.` : r.error)
      return
    }
    // Listo para buscar al siguiente.
    if (entered && q) {
      inputRef.current?.focus()
      inputRef.current?.select()
    }
  }

  const counts = data?.counts ?? event.counts
  const total = data?.pagination.total ?? 0
  const searching = q.trim() !== loadedQ
  const filters = [
    ['', 'Todos', counts.registered],
    ['pending', 'Faltan', Math.max(0, counts.registered - counts.checked_in)],
    ['checked_in', 'Ingresaron', counts.checked_in],
  ] as const

  return (
    <div className="mx-auto max-w-3xl pb-16">
      <OrganizerToolHeading
        title="Lista de asistencia"
        actions={
          <span className="inline-flex h-8 items-center rounded-full bg-gray-100 px-3 text-[12.5px] font-medium tabular-nums text-gray-700">
            {counts.checked_in} de {counts.registered} ingresaron
          </span>
        }
      />

      <form
        onSubmit={e => {
          e.preventDefault()
          setDebouncedQ(q.trim())
          setPage(1)
        }}
        className="relative mb-4"
      >
        <Search size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden />
        <input
          ref={inputRef}
          value={q}
          onChange={e => setQ(e.target.value)}
          placeholder="DNI o nombre"
          aria-label="Buscar por DNI o nombre"
          autoComplete="off"
          enterKeyHint="search"
          className="w-full rounded-2xl border border-gray-200 bg-white py-4 pl-12 pr-24 text-[20px] font-medium tracking-wide text-gray-900 shadow-card outline-none placeholder:font-normal placeholder:text-gray-400 focus:border-gray-900 focus:ring-4 focus:ring-gray-900/5"
        />
        {q && (
          <button
            type="button"
            onClick={() => {
              setQ('')
              inputRef.current?.focus()
            }}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-xl px-3 py-1.5 text-[13px] font-medium text-gray-500 hover:bg-gray-100"
          >
            Limpiar
          </button>
        )}
      </form>

      {!q.trim() && (
        <div className="mb-4 flex flex-wrap gap-1.5">
          {filters.map(([value, label, n]) => (
            <button
              key={value || 'all'}
              type="button"
              aria-pressed={status === value}
              onClick={() => {
                setStatus(value)
                setPage(1)
              }}
              className={cn(
                'inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-[13px] font-medium transition-colors',
                status === value ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 hover:text-gray-900',
              )}
            >
              {label} <span className={cn('tabular-nums', status === value ? 'text-white/70' : 'text-gray-400')}>{n}</span>
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="mb-4">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}

      {!data && !error ? (
        <SkeletonRegion label="Cargando la lista" className="space-y-2">
          {['w-40', 'w-52', 'w-36', 'w-48'].map(w => (
            <div key={w} className="flex items-center justify-between rounded-2xl border border-line bg-white px-4 py-4">
              <div className="space-y-2">
                <Skeleton className={cn('h-4', w)} />
                <Skeleton className="h-3 w-24" />
              </div>
              <Skeleton className="h-10 w-28 rounded-xl" />
            </div>
          ))}
        </SkeletonRegion>
      ) : data && data.attendees.length === 0 ? (
        searching ? null : loadedQ ? (
          <div className="flex items-center gap-4 rounded-2xl border border-red-200 bg-red-50 p-5 text-red-800">
            <UserX size={26} className="shrink-0" aria-hidden />
            <div>
              <p className="text-[17px] font-medium">No está en la lista</p>
              <p className="text-[13px]">No hay nadie con “{loadedQ}”. Revisá el número o probá con el apellido.</p>
            </div>
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-gray-300 px-4 py-12 text-center text-[13px] text-gray-500">
            {counts.registered === 0
              ? 'Todavía no hay nadie en la lista. Se suman al completar el formulario, o importalos desde un Excel en Asistentes.'
              : status === 'pending'
                ? 'Ya ingresaron todos.'
                : 'Todavía no ingresó nadie.'}
          </p>
        )
      ) : (
        <ul className={cn('divide-y divide-gray-100 overflow-hidden rounded-2xl border border-line bg-white shadow-card transition-opacity', searching && 'opacity-60')}>
          {data?.attendees.map(a => (
            <li key={a.id} className={cn('flex items-center gap-3 px-4 py-3.5', a.checked_in && 'bg-emerald-50/50')}>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[16px] font-medium text-gray-900">
                  {a.last_name}, {a.first_name}
                </p>
                <p className="truncate text-[13px] text-gray-500">
                  <span className="tabular-nums">{a.dni ? `DNI ${formatDocument(a.dni)}` : 'Sin DNI'}</span>
                  {a.organization && ` · ${a.organization}`}
                </p>
              </div>
              {a.checked_in ? (
                <div className="flex shrink-0 items-center gap-1">
                  <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-emerald-800">
                    <Check size={16} strokeWidth={2.4} aria-hidden /> {enteredAt(a.checked_in_at)}
                  </span>
                  <button
                    type="button"
                    onClick={() => void mark(a, false)}
                    disabled={busyId !== null}
                    aria-label={`Deshacer el ingreso de ${fullName(a)}`}
                    title="Deshacer el ingreso"
                    className="flex size-10 items-center justify-center rounded-xl text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900 disabled:opacity-50"
                  >
                    <RotateCcw size={15} aria-hidden />
                  </button>
                </div>
              ) : (
                <Btn
                  className="h-11 shrink-0 px-4 text-[14px]"
                  onClick={() => void mark(a, true)}
                  loading={busyId === a.id}
                  disabled={busyId !== null}
                  aria-label={`Acreditar a ${fullName(a)}`}
                >
                  Acreditar
                </Btn>
              )}
            </li>
          ))}
        </ul>
      )}

      {total > PAGE_SIZE && (
        <div className="mt-4 flex justify-center">
          <PaginationBar page={page} pageSize={PAGE_SIZE} total={total} onPageChange={setPage} />
        </div>
      )}
    </div>
  )
}
