'use client'

import { Check, Loader2, RotateCcw, Search, Users, UserX, X } from 'lucide-react'
import { memo, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'

import { useAccreditationEvent } from '@/components/accreditation/AccreditationEventContext'
import { RepresentativesMenu } from '@/components/accreditation/RepresentativesMenu'
import { Btn, ErrorNote } from '@/components/accreditation/ui'
import { OrganizerToolHeading } from '@/components/organizer/OrganizerToolHeading'
import { SkeletonRegion } from '@/components/organizer/skeletons'
import { PaginationBar } from '@/components/ui/PaginationBar'
import { Skeleton } from '@/components/ui/Skeleton'
import { type DoorAttendee, type FormField, answerText, formatDocument, fullName } from '@/lib/accreditation'
import { type DoorStatus, type FailedMark, doorRosterFor, searchPeople } from '@/lib/doorRoster'
import { representativeFields, representativesOf } from '@/lib/representatives'
import { cn } from '@/lib/utils'

const PAGE_SIZE = 50
/** Con varias puertas a la vez, la lista se pone al día sola. */
const REFRESH_MS = 10_000
const DOUBLE_TAP_MS = 400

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

function failedLabel(f: FailedMark): string {
  if (f.kind === 'guests') return 'No se guardó lo de los invitados'
  if (f.kind === 'representatives') return 'No se guardó quién entró en su lugar'
  return f.value ? 'No se registró el ingreso' : 'No se deshizo el ingreso'
}

/** Nombre y DNI van en el encabezado de cada persona. */
const HEADER_KEYS = ['first_name', 'last_name', 'dni']

function fieldValue(a: DoorAttendee, f: FormField): unknown {
  if (f.key === 'email' || f.key === 'phone' || f.key === 'organization') return a[f.key]
  return a.answers[f.key]
}

/** Lista de asistencia de la puerta (eventos sin QR): se busca por nombre, DNI u otro dato de la persona, se ven todos los datos de cada
 * persona (los del formulario y las columnas importadas) y se registra el ingreso. La lista vive en memoria
 * (`lib/doorRoster`): buscar no usa la red y el ingreso se ve al instante. */
export function DoorListView() {
  const { event } = useAccreditationEvent()
  const roster = doorRosterFor(event.id)
  const { people, fields: allFields, ready, error, saving, failed } = useSyncExternalStore(roster.subscribe, roster.getState)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<DoorStatus>('')
  const [page, setPage] = useState(1)
  /** Acreditados acá mientras se mira "Faltan": no se van de la lista, para poder marcar el resto. */
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set())
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') void roster.sync()
    }
    refresh()
    const t = setInterval(refresh, REFRESH_MS)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('online', refresh)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('online', refresh)
    }
  }, [roster])

  // En un celular no se enfoca solo: el teclado taparía la lista.
  useEffect(() => {
    if (window.matchMedia?.('(pointer: coarse)').matches) return
    inputRef.current?.focus()
  }, [])

  const lastMark = useRef(0)
  const onMark = useCallback(
    (id: string, entered: boolean) => {
      // Un doble toque: al primero el botón ya cambió (o subió la persona siguiente) y el segundo haría otra cosa.
      const now = Date.now()
      if (now - lastMark.current < DOUBLE_TAP_MS) return
      lastMark.current = now
      void roster.mark(id, entered)
      if (entered) setKept(k => new Set(k).add(id))
      // Listo para buscar al siguiente.
      if (entered && inputRef.current?.value) {
        inputRef.current.focus()
        inputRef.current.select()
      }
    },
    [roster],
  )

  const onGuests = useCallback(
    (id: string, withGuests: boolean) => {
      // El botón aparece donde estaba "Acreditar": el segundo toque de un doble toque no lo marca.
      if (Date.now() - lastMark.current >= DOUBLE_TAP_MS) void roster.setGuests(id, withGuests)
    },
    [roster],
  )

  const onRepresentatives = useCallback((id: string, names: string[]) => void roster.setRepresentatives(id, names), [roster])

  const query = q.trim()
  // Al buscar a alguien se mira en toda la lista: si ya entró, tiene que aparecer igual.
  const results = useMemo(() => searchPeople(people, query, status, kept), [people, query, status, kept])
  const fields = useMemo(() => allFields.filter(f => !HEADER_KEYS.includes(f.key)), [allFields])
  const repFields = useMemo(() => representativeFields(fields), [fields])
  const counts = useMemo(
    () => (ready ? { registered: people.length, checked_in: people.filter(p => p.checked_in).length } : event.counts),
    [ready, people, event.counts],
  )
  // Si la lista se achicó (p. ej. "Faltan"), no queda en una página vacía.
  const safePage = Math.min(page, Math.max(1, Math.ceil(results.length / PAGE_SIZE)))
  const visible = results.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)
  const filters = [
    ['', 'Todos', counts.registered],
    ['pending', 'Faltan', Math.max(0, counts.registered - counts.checked_in)],
    ['checked_in', 'Ingresaron', counts.checked_in],
  ] as const

  return (
    <div className="mx-auto max-w-5xl pb-16">
      <OrganizerToolHeading title="Lista de asistencia" inline />

      {/* El buscador queda a mano al recorrer la lista. */}
      <div className="sticky top-0 z-20 -mx-4 bg-white px-4 pb-3 pt-2 md:mx-0 md:px-0">
      <form
        onSubmit={e => {
          e.preventDefault()
          // En el celular, baja el teclado para ver el resultado.
          if (window.matchMedia?.('(pointer: coarse)').matches) inputRef.current?.blur()
        }}
        className="relative"
      >
        <Search size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden />
        <input
          ref={inputRef}
          value={q}
          onChange={e => {
            setQ(e.target.value)
            setPage(1)
          }}
          placeholder="Nombre, DNI o representante"
          aria-label="Buscar por nombre, DNI, representante u otro dato"
          autoComplete="off"
          enterKeyHint="search"
          className={cn(
            'w-full rounded-2xl border border-gray-200 bg-white py-3 pl-12 text-[17px] sm:py-4 sm:text-[20px] font-medium tracking-wide text-gray-900 shadow-card outline-none placeholder:font-normal placeholder:text-gray-400 focus:border-gray-900 focus:ring-4 focus:ring-gray-900/5',
            q ? 'pr-24' : 'pr-4',
          )}
        />
        {q && (
          <button
            type="button"
            onClick={() => {
              setQ('')
              setPage(1)
              inputRef.current?.focus()
            }}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-xl px-3 py-1.5 text-[13px] font-medium text-gray-500 hover:bg-gray-100"
          >
            Limpiar
          </button>
        )}
      </form>

      {!query && (
        <div className="mt-3 grid grid-cols-3 gap-1.5 sm:flex">
          {filters.map(([value, label, n]) => (
            <button
              key={value || 'all'}
              type="button"
              aria-pressed={status === value}
              onClick={() => {
                setStatus(value)
                setKept(new Set())
                setPage(1)
              }}
              className={cn(
                'inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border px-2 text-[13px] sm:h-9 sm:px-3 font-medium transition-colors',
                status === value ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 hover:text-gray-900',
              )}
            >
              {label} <span className={cn('tabular-nums', status === value ? 'text-white/70' : 'text-gray-400')}>{n}</span>
            </button>
          ))}
        </div>
      )}

      {/* Acá arriba se ven aunque se haya bajado en la lista. */}
      {failed.map(f => {
        const person = people.find(p => p.id === f.id)
        return (
          <div
            key={`${f.id}:${f.kind}`}
            role="alert"
            className={cn(
              'mt-3 flex items-center gap-3 rounded-2xl border px-4 py-3 text-[13px]',
              f.already ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-red-200 bg-red-50 text-red-800',
            )}
          >
            <p className="min-w-0 flex-1">
              <span className="block text-[15px] font-medium">{person ? fullName(person) : 'Asistente'}</span>
              {f.already ? f.error : `${failedLabel(f)}. ${f.error}`}
            </p>
            {!f.already && person && (
              <Btn variant="secondary" className="h-10 shrink-0" onClick={() => void roster.retry(f)}>
                Reintentar
              </Btn>
            )}
            <button
              type="button"
              aria-label="Cerrar aviso"
              onClick={() => roster.dismiss(f.id, f.kind)}
              className="-mr-1.5 flex size-10 shrink-0 items-center justify-center rounded-xl hover:bg-black/5"
            >
              <X size={16} aria-hidden />
            </button>
          </div>
        )
      })}
      </div>

      {error && (
        <div className="mb-4">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}

      {!ready && visible.length === 0 ? (
        error ? null : (
        <SkeletonRegion label="Cargando la lista" className="space-y-2.5">
          {['w-40', 'w-52', 'w-36', 'w-48'].map(w => (
            <div key={w} className="rounded-2xl border border-line bg-white p-4 shadow-card">
              <div className="flex items-center justify-between gap-3">
                <div className="space-y-2">
                  <Skeleton className={cn('h-4', w)} />
                  <Skeleton className="h-3 w-24" />
                </div>
                <Skeleton className="h-11 w-24 rounded-xl" />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[0, 1, 2, 3].map(i => (
                  <Skeleton key={i} className="h-8 w-full" />
                ))}
              </div>
            </div>
          ))}
        </SkeletonRegion>
        )
      ) : visible.length === 0 ? (
        query ? (
          <div className="flex items-center gap-4 rounded-2xl border border-red-200 bg-red-50 p-5 text-red-800">
            <UserX size={26} className="shrink-0" aria-hidden />
            <div>
              <p className="text-[17px] font-medium">No está en la lista</p>
              <p className="text-[13px]">No hay nadie con “{query}”. Probá solo con el apellido, el representante o el DNI.</p>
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
        <ul className="space-y-2.5">
          {visible.map(a => (
            <AttendeeCard key={a.id} attendee={a} fields={fields} repFields={repFields} saving={saving.has(a.id)} onMark={onMark} onGuests={onGuests} onRepresentatives={onRepresentatives} />
          ))}
        </ul>
      )}

      {results.length > PAGE_SIZE && (
        <div className="mt-4 flex justify-center">
          <PaginationBar page={safePage} pageSize={PAGE_SIZE} total={results.length} onPageChange={setPage} />
        </div>
      )}
    </div>
  )
}

/** Una persona: nombre, DNI e ingreso arriba y, debajo, todos los datos que cargó. */
const AttendeeCard = memo(function AttendeeCard({
  attendee: a,
  fields,
  repFields,
  saving,
  onMark,
  onGuests,
  onRepresentatives,
}: {
  attendee: DoorAttendee
  fields: FormField[]
  /** Columnas con sus representantes (puede no haber). */
  repFields: FormField[]
  /** Ya se ve como quedó, pero todavía se está guardando. */
  saving: boolean
  onMark: (id: string, entered: boolean) => void
  onGuests: (id: string, withGuests: boolean) => void
  onRepresentatives: (id: string, names: string[]) => void
}) {
  // Los datos que no completó no ocupan lugar.
  const details = fields.map(f => ({ field: f, value: answerText(f, fieldValue(a, f)) })).filter(d => d.value !== '—')
  const representatives = a.checked_in ? representativesOf(a, repFields) : []
  // Con la columna en el evento, el botón está aunque esta persona no tenga ninguno cargado: se puede escribir el nombre.
  const hasRepresentatives = a.checked_in && (repFields.length > 0 || representatives.length > 0)
  const enteredBy = a.entered_by ?? []
  return (
    <li className={cn('relative rounded-2xl border bg-white p-4 shadow-card', a.checked_in ? 'border-emerald-200 bg-emerald-50/40' : 'border-line')}>
      {/* Con representantes son dos botones: en el celular van debajo del nombre. */}
      <div className={cn('flex items-start justify-between gap-3', hasRepresentatives && 'flex-col sm:flex-row')}>
        <div className="min-w-0 flex-1">
          <p className="break-words text-[16px] font-medium leading-snug text-gray-900">
            {[a.last_name, a.first_name].filter(Boolean).join(', ')}
          </p>
          {a.dni && <p className="mt-0.5 text-[14px] tabular-nums text-gray-600">DNI {formatDocument(a.dni)}</p>}
        </div>
        {a.checked_in ? (
          // Ocupa el lugar de "Acreditar". Solo informativo: no cambia el cupo ni el porcentaje de asistencia.
          <div className={cn('flex shrink-0 gap-2', hasRepresentatives && 'w-full sm:w-auto')}>
          <button
            type="button"
            aria-pressed={Boolean(a.with_guests)}
            aria-label={`${fullName(a)} viene con invitados`}
            onClick={() => onGuests(a.id, !a.with_guests)}
            className={cn(
              'inline-flex h-11 shrink-0 touch-manipulation items-center justify-center gap-1.5 rounded-xl border px-3 text-[13px] font-medium active:scale-[0.97]',
              hasRepresentatives && 'flex-auto whitespace-nowrap px-2.5 sm:flex-none sm:px-3',
              a.with_guests ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50 hover:text-gray-900',
            )}
          >
            {a.with_guests ? <Check size={15} strokeWidth={2.4} aria-hidden /> : <Users size={15} aria-hidden />}
            Con invitados
          </button>
          {hasRepresentatives && (
            <RepresentativesMenu
              className="flex-auto sm:flex-none"
              person={fullName(a)}
              options={representatives}
              selected={enteredBy}
              onChange={names => onRepresentatives(a.id, names)}
            />
          )}
          </div>
        ) : (
          <Btn className="h-11 shrink-0 touch-manipulation px-4 text-[14px] active:brightness-90" onClick={() => onMark(a.id, true)} aria-label={`Acreditar a ${fullName(a)}`}>
            Acreditar
          </Btn>
        )}
      </div>
      {/* Se guarda atrás: solo se avisa si está tardando, sin mover nada. */}
      {saving && (
        <span role="status" aria-label="Guardando" title="Guardando" className="door-slow pointer-events-none absolute right-4 top-[68px] text-gray-400">
          <Loader2 size={13} className="animate-spin" aria-hidden />
        </span>
      )}
      {a.checked_in && (
        <div className="mt-1.5 flex items-center gap-1">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100/70 px-2.5 py-1 text-[12.5px] font-medium text-emerald-800">
            <Check size={14} strokeWidth={2.4} aria-hidden />
            {enteredAt(a.checked_in_at)}
          </p>
          <button
            type="button"
            onClick={() => onMark(a.id, false)}
            aria-label={`Deshacer el ingreso de ${fullName(a)}`}
            className="inline-flex h-10 touch-manipulation items-center gap-1.5 rounded-xl px-2.5 text-[12.5px] font-medium text-gray-500 hover:bg-gray-100 hover:text-gray-900 active:bg-gray-200"
          >
            <RotateCcw size={14} aria-hidden /> Deshacer
          </button>
        </div>
      )}
      {a.checked_in && enteredBy.length > 0 && (
        <p className="mt-1 break-words text-[14px] text-gray-900">
          <span className="text-gray-500">Entró en su lugar:</span> {enteredBy.join(', ')}
        </p>
      )}
      {details.length > 0 && (
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-gray-100 pt-3 sm:grid-cols-[repeat(auto-fill,minmax(180px,1fr))]">
          {details.map(({ field, value }) => (
            <div key={field.key} className={cn('min-w-0', value.length > 60 ? 'col-span-full' : value.length > 20 && 'col-span-2 sm:col-span-1')}>
              <dt className="truncate text-[12px] text-gray-500" title={field.label}>
                {field.label}
              </dt>
              <dd className="whitespace-pre-line break-words text-[14px] leading-snug text-gray-900">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </li>
  )
})
