'use client'

import { AlertTriangle, Check, Loader2, RotateCcw, Search, Users, UserX, X } from 'lucide-react'
import { memo, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'

import { useAccreditationEvent } from '@/components/accreditation/AccreditationEventContext'
import { RepresentativesMenu } from '@/components/accreditation/RepresentativesMenu'
import { Btn, ErrorNote } from '@/components/accreditation/ui'
import { OrganizerToolHeading } from '@/components/organizer/OrganizerToolHeading'
import { SkeletonRegion } from '@/components/organizer/skeletons'
import { PaginationBar } from '@/components/ui/PaginationBar'
import { FaceAvatar } from '@/components/ui/FaceAvatar'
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

  const percent = counts.registered > 0 ? Math.round((counts.checked_in / counts.registered) * 100) : 0

  return (
    <div className="mx-auto max-w-4xl pb-16">
      <OrganizerToolHeading title="Lista de asistencia" inline />

      {/* Avance de la noche: cuántos entraron de cuántos hay en la lista. */}
      <section aria-label="Avance del ingreso" className="mb-4">
        <div className="flex items-end justify-between gap-4">
          <p className="flex items-baseline gap-1.5 text-gray-500">
            <span className="text-[28px] font-medium leading-none tracking-tight text-gray-900 tabular-nums">{counts.checked_in}</span>
            <span className="text-[14px] tabular-nums">de {counts.registered} ingresaron</span>
          </p>
          <span className="text-[12.5px] font-medium tabular-nums text-gray-900">{percent}%</span>
        </div>
        <div
          className="mt-3 h-1.5 overflow-hidden rounded-full bg-gray-100"
          role="progressbar"
          aria-label="Porcentaje de ingreso"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
        >
          <div className="h-full rounded-full bg-emerald-500 transition-[width] duration-500 ease-out" style={{ width: `${percent}%` }} />
        </div>
      </section>

      {/* El buscador y los filtros quedan a mano al recorrer la lista. */}
      <div className="sticky top-0 z-20 -mx-4 bg-white/95 px-4 pb-3 pt-2 backdrop-blur supports-[backdrop-filter]:bg-white/80 md:mx-0 md:px-0">
        <form
          role="search"
          onSubmit={e => {
            e.preventDefault()
            // En el celular, baja el teclado para ver el resultado.
            if (window.matchMedia?.('(pointer: coarse)').matches) inputRef.current?.blur()
          }}
          className="relative"
        >
          <Search size={20} strokeWidth={1.75} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden />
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
              'h-14 w-full rounded-2xl border border-transparent bg-gray-100/80 pl-12 text-[17px] font-medium text-gray-900 outline-none transition-[background-color,border-color,box-shadow] placeholder:font-normal placeholder:text-gray-400 hover:bg-gray-100 focus:border-gray-900 focus:bg-white focus:ring-4 focus:ring-gray-900/5 sm:h-[60px] sm:text-[19px]',
              q ? 'pr-14' : 'pr-4',
            )}
          />
          {q && (
            <button
              type="button"
              aria-label="Borrar la búsqueda"
              onClick={() => {
                setQ('')
                setPage(1)
                inputRef.current?.focus()
              }}
              className="absolute right-2.5 top-1/2 flex size-10 -translate-y-1/2 touch-manipulation items-center justify-center rounded-xl text-gray-400 transition-colors hover:bg-gray-200/70 hover:text-gray-900"
            >
              <X size={18} aria-hidden />
            </button>
          )}
        </form>

        {query ? (
          <p className="mt-2.5 px-1 text-[12.5px] text-gray-500" aria-live="polite">
            {results.length === 0 ? 'Sin resultados' : results.length === 1 ? '1 persona' : `${results.length} personas`} en toda la lista
          </p>
        ) : (
          <div role="group" aria-label="Filtrar la lista" className="mt-3 grid grid-cols-3 gap-1 rounded-xl bg-gray-100/80 p-1 sm:inline-grid sm:w-auto">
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
                  'inline-flex h-9 touch-manipulation items-center justify-center gap-1.5 rounded-lg px-3 text-[13px] font-medium transition-[background-color,color,box-shadow] sm:px-4',
                  status === value ? 'bg-white text-gray-900 shadow-[0_1px_2px_rgba(16,24,40,0.08),0_0_0_1px_rgba(16,24,40,0.04)]' : 'text-gray-500 hover:text-gray-900',
                )}
              >
                {label} <span className={cn('tabular-nums', status === value ? 'text-gray-400' : 'text-gray-400/80')}>{n}</span>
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
                'mt-3 flex items-center gap-3 rounded-2xl border py-2.5 pl-3 pr-2 text-[13px]',
                f.already ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-red-200 bg-red-50 text-red-800',
              )}
            >
              <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-full', f.already ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-600')}>
                <AlertTriangle size={15} aria-hidden />
              </span>
              <p className="min-w-0 flex-1">
                <span className="block text-[14px] font-medium">{person ? fullName(person) : 'Asistente'}</span>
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
                className="flex size-10 shrink-0 items-center justify-center rounded-xl hover:bg-black/5"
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
            {['w-40', 'w-52', 'w-36', 'w-48', 'w-44'].map(w => (
              <div key={w} className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-4">
                <Skeleton className="size-10 shrink-0 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className={cn('h-4', w)} />
                  <Skeleton className="h-3 w-24" />
                </div>
                <Skeleton className="h-11 w-28 rounded-xl" />
              </div>
            ))}
          </SkeletonRegion>
        )
      ) : visible.length === 0 ? (
        query ? (
          <div className="flex items-center gap-4 rounded-2xl border border-red-200 bg-red-50 p-5 text-red-800">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
              <UserX size={22} aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-[17px] font-medium">No está en la lista</p>
              <p className="mt-0.5 text-[13px] text-red-700">
                No hay nadie con “{query}”. Probá solo con el apellido, el representante o el DNI.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center rounded-2xl border border-dashed border-gray-200 px-6 py-14 text-center">
            <span className="mb-3 flex size-11 items-center justify-center rounded-full bg-gray-100 text-gray-500">
              {counts.registered > 0 && status === 'pending' ? <Check size={20} aria-hidden /> : <Users size={20} strokeWidth={1.75} aria-hidden />}
            </span>
            <p className="max-w-sm text-[13.5px] text-gray-500">
              {counts.registered === 0
                ? 'Todavía no hay nadie en la lista. Se suman al completar el formulario, o importalos desde un Excel en Asistentes.'
                : status === 'pending'
                  ? 'Ya ingresaron todos.'
                  : 'Todavía no ingresó nadie.'}
            </p>
          </div>
        )
      ) : (
        <ul className="space-y-2.5">
          {visible.map(a => (
            <AttendeeRow key={a.id} attendee={a} fields={fields} repFields={repFields} saving={saving.has(a.id)} onMark={onMark} onGuests={onGuests} onRepresentatives={onRepresentatives} />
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

/** Una persona: avatar, nombre, DNI e ingreso arriba y, debajo, todos los datos que cargó. */
const AttendeeRow = memo(function AttendeeRow({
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
    <li
      className={cn(
        'rounded-2xl border px-4 py-3.5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors sm:px-5',
        a.checked_in ? 'border-emerald-200 bg-emerald-50/50' : 'border-gray-200 bg-white',
      )}
    >
      {/* Con representantes son dos botones: en el celular van debajo del nombre. */}
      <div className={cn('flex items-center gap-3', hasRepresentatives && 'flex-wrap sm:flex-nowrap')}>
        {/* El mismo avatar que en Asistentes (sale del nombre); al entrar suma un tilde verde. */}
        <span className="relative shrink-0">
          <FaceAvatar seed={fullName(a)} size={40} className={cn('transition-opacity', a.checked_in && 'ring-2 ring-emerald-500 ring-offset-2 ring-offset-emerald-50')} />
          {saving ? (
            // Se guarda atrás: solo se avisa si está tardando, sin mover nada.
            <span aria-hidden className="door-slow absolute -bottom-1 -right-1 flex size-[18px] items-center justify-center rounded-full bg-white text-gray-500 shadow-[0_0_0_1px_rgba(16,24,40,0.08)]">
              <Loader2 size={11} className="animate-spin" />
            </span>
          ) : (
            a.checked_in && (
              <span aria-hidden className="absolute -bottom-1 -right-1 flex size-[18px] items-center justify-center rounded-full bg-emerald-500 text-white ring-2 ring-white">
                <Check size={11} strokeWidth={3} />
              </span>
            )
          )}
        </span>
        {saving && <span role="status" aria-label="Guardando" className="sr-only" />}

        <div className="min-w-0 flex-1">
          <p className="break-words text-[15.5px] font-medium leading-snug text-gray-900">
            {[a.last_name, a.first_name].filter(Boolean).join(', ')}
          </p>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-gray-500">
            {a.dni && <span className="tabular-nums">DNI {formatDocument(a.dni)}</span>}
            {a.checked_in && (
              <>
                {a.dni && <span className="text-gray-300" aria-hidden>·</span>}
                <span className="font-medium text-emerald-700">{enteredAt(a.checked_in_at)}</span>
                <button
                  type="button"
                  onClick={() => onMark(a.id, false)}
                  aria-label={`Deshacer el ingreso de ${fullName(a)}`}
                  className="-my-1 inline-flex h-8 touch-manipulation items-center gap-1 rounded-lg px-1.5 text-[12.5px] font-medium text-gray-500 transition-colors hover:bg-gray-900/5 hover:text-gray-900 active:bg-gray-900/10"
                >
                  <RotateCcw size={13} aria-hidden /> Deshacer
                </button>
              </>
            )}
          </div>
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
                'inline-flex h-11 shrink-0 touch-manipulation items-center justify-center gap-1.5 rounded-xl border px-3 text-[13px] font-medium transition-colors active:scale-[0.97]',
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
          <Btn
            className="h-11 shrink-0 touch-manipulation rounded-xl px-5 text-[14px] active:brightness-90"
            onClick={() => onMark(a.id, true)}
            aria-label={`Acreditar a ${fullName(a)}`}
          >
            Acreditar
          </Btn>
        )}
      </div>

      {(enteredBy.length > 0 && a.checked_in) || details.length > 0 ? (
        <div className="mt-2.5 sm:pl-[52px]">
          {a.checked_in && enteredBy.length > 0 && (
            <p className="mb-2 break-words text-[13.5px] text-gray-900">
              <span className="text-gray-500">Entró en su lugar:</span> {enteredBy.join(', ')}
            </p>
          )}
          {details.length > 0 && (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-[repeat(auto-fill,minmax(220px,1fr))]">
              {details.map(({ field, value }) => (
                <div key={field.key} className={cn('min-w-0', value.length > 60 ? 'col-span-full' : value.length > 20 && 'col-span-2 sm:col-span-1')}>
                  <dt className="truncate text-[11.5px] text-gray-400" title={field.label}>
                    {field.label}
                  </dt>
                  <dd className="whitespace-pre-line break-words text-[13.5px] leading-snug text-gray-800">{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      ) : null}
    </li>
  )
})
