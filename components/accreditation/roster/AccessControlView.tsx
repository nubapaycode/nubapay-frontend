'use client'

import {
  AlertTriangle,
  Ban,
  CalendarDays,
  Car,
  CheckCircle2,
  ChevronDown,
  Clock,
  CloudOff,
  ExternalLink,
  FileText,
  Loader2,
  Phone,
  ScanSearch,
  Search,
  ShieldAlert,
  StickyNote,
  X,
  XCircle,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'

import { Btn, ErrorNote } from '@/components/accreditation/ui'
import { OrganizerToolHeading } from '@/components/organizer/OrganizerToolHeading'
import { SkeletonRegion } from '@/components/organizer/skeletons'
import { FaceAvatar } from '@/components/ui/FaceAvatar'
import { Skeleton } from '@/components/ui/Skeleton'
import {
  KIND_LABEL,
  formatDay,
  formatDni,
  openSignedFile,
  rosterApi,
  type AccessLogRow,
  type CheckResult,
  type Verdict,
} from '@/lib/accreditationRoster'
import { EMPTY_QUEUE, accessQueueFor, withPending, type PendingLog } from '@/lib/accessQueue'
import { MIN_QUERY, accessRosterFor, searchAccess, toResult } from '@/lib/accessRoster'
import { AR_TIME_ZONE } from '@/lib/dateTime'
import { cn } from '@/lib/utils'

import { AttachmentList } from './Attachments'
import { personDataText } from './PersonData'
import { DayChips, DocStatePill } from './shared'

/** Con varias puertas a la vez, la nómina se pone al día sola. */
const REFRESH_MS = 10_000
const MAX_SHOWN = 20
/** Tras registrar se ignoran los toques por un momento: un doble toque no cuenta dos ingresos. */
const TAP_GUARD_MS = 700
/** Sin la demora del celular por si es un doble toque para agrandar, y con respuesta al apretar. */
const TAP = 'touch-manipulation active:scale-[0.97] active:brightness-90'

const VERDICT: Record<Verdict, { label: string; band: string; badge: string; Icon: typeof CheckCircle2 }> = {
  allowed: {
    label: 'Habilitado',
    band: 'bg-emerald-50 text-emerald-900',
    badge: 'bg-emerald-500 text-white',
    Icon: CheckCircle2,
  },
  warning: {
    label: 'Habilitado con observaciones',
    band: 'bg-amber-50 text-amber-900',
    badge: 'bg-amber-500 text-white',
    Icon: AlertTriangle,
  },
  denied: {
    label: 'No habilitado',
    band: 'bg-red-50 text-red-900',
    badge: 'bg-red-500 text-white',
    Icon: XCircle,
  },
}

function timeAgo(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(d)
}

const timeOnly = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat('es-AR', { timeZone: AR_TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso)) : ''

/** Día en Argentina, como el `today` del servidor. */
const arDay = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: AR_TIME_ZONE }).format(new Date(iso))

/** Patente con el aspecto de una chapa. */
function Plate({ plate, size = 'lg' }: { plate: string; size?: 'sm' | 'lg' }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md border-2 border-gray-900 bg-white font-medium tabular-nums tracking-[0.12em] text-gray-900',
        size === 'lg' ? 'px-2.5 py-0.5 text-[20px]' : 'px-1.5 text-[11px]',
      )}
    >
      {plate}
    </span>
  )
}

/**
 * Control de acceso en la puerta: se busca por DNI o patente (también por nombre) y se ve si la persona o el
 * vehículo está habilitado hoy. La nómina vive en memoria (`lib/accessRoster`): buscar no usa la red. Se ve con sus datos, su empresa y la documentación. Se puede registrar el ingreso,
 * también sin señal: queda en el celular y se manda solo (`lib/accessQueue`).
 * La usan el dueño (panel de acreditaciones) y el equipo con permiso de escáner (workspace del evento).
 */
export function AccessControlView({ eventId }: { eventId: string }) {
  const api = useMemo(() => rosterApi(eventId), [eventId])
  const roster = accessRosterFor(eventId)
  const { entries, lastAccess, today, ready, error } = useSyncExternalStore(roster.subscribe, roster.getState, roster.getState)
  const queue = accessQueueFor(eventId)
  const { items: pending, problem, stuck, sent } = useSyncExternalStore(queue.subscribe, queue.getState, () => EMPTY_QUEUE)
  const [q, setQ] = useState('')
  const [recent, setRecent] = useState<AccessLogRow[]>([])
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== 'visible') return
      void queue.flush()
      void roster.sync()
    }
    refresh()
    const timer = setInterval(refresh, REFRESH_MS)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('online', refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('online', refresh)
    }
  }, [roster, queue])

  // Al abrir y cada vez que se manda un registro.
  useEffect(() => {
    let cancelled = false
    void api.recent().then(r => {
      if (!cancelled && r.ok) setRecent(r.data.logs)
    })
    return () => {
      cancelled = true
    }
  }, [api, sent])

  useEffect(() => {
    // En un celular no se enfoca solo: el teclado taparía la pantalla.
    if (!window.matchMedia?.('(pointer: coarse)').matches) inputRef.current?.focus()
  }, [])

  const reset = () => {
    setQ('')
    inputRef.current?.focus()
  }

  const query = q.trim()
  const active = query.replace(/[^\p{L}\p{N}]/gu, '').length >= MIN_QUERY
  const found = useMemo(() => searchAccess(entries, q), [entries, q])
  const shown = found.slice(0, MAX_SHOWN)
  const missing = active && ready && found.length === 0

  // Quizás lo acaban de cargar: se fija ya, sin esperar a la próxima actualización.
  useEffect(() => {
    if (!missing) return
    const t = setTimeout(() => void roster.sync(), 300)
    return () => clearTimeout(t)
  }, [missing, query, roster])

  const waiting = pending.filter(i => !i.error)
  const failed = pending.filter(i => i.error)
  const logs = [
    ...waiting
      .filter(i => !recent.some(l => l.id === i.id))
      .map(i => ({ ...i, at: new Date(i.at).toISOString(), waiting: true }))
      .reverse(),
    ...recent.map(l => ({ ...l, waiting: false })),
  ]
  const allowedCount = logs.filter(l => l.decision === 'allowed').length

  return (
    <div className="mx-auto max-w-3xl pb-16">
      <OrganizerToolHeading
        title="Control de acceso"
        inline
        actions={
          today ? (
            <span className="inline-flex h-8 items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3 text-[12.5px] font-medium text-gray-700">
              <CalendarDays size={14} strokeWidth={1.75} className="text-gray-400" aria-hidden />
              <span>Hoy, {formatDay(today)}</span>
            </span>
          ) : undefined
        }
      />

      {/* El buscador queda a mano en el celular. */}
      <form
        role="search"
        onSubmit={e => {
          e.preventDefault()
          // En el celular, baja el teclado para ver el resultado.
          if (window.matchMedia?.('(pointer: coarse)').matches) inputRef.current?.blur()
        }}
        className="sticky top-0 z-20 -mx-4 bg-white/95 px-4 pb-3 pt-2 backdrop-blur supports-[backdrop-filter]:bg-white/80 md:static md:mx-0 md:bg-transparent md:px-0 md:pt-0 md:backdrop-blur-none"
      >
        <div className="relative">
          <Search size={20} strokeWidth={1.75} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden />
          <input
            ref={inputRef}
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder="DNI, patente o nombre"
            aria-label="DNI, patente o nombre"
            autoComplete="off"
            autoCapitalize="characters"
            enterKeyHint="search"
            className={cn(
              'h-14 w-full rounded-2xl border border-transparent bg-gray-100/80 pl-12 text-[17px] font-medium tracking-wide text-gray-900 outline-none transition-[background-color,border-color,box-shadow] placeholder:font-normal placeholder:tracking-normal placeholder:text-gray-400 hover:bg-gray-100 focus:border-gray-900 focus:bg-white focus:ring-4 focus:ring-gray-900/5 sm:h-[60px] sm:text-[19px]',
              q ? 'pr-24' : 'pr-4',
            )}
          />
          {q && (
            <div className="absolute right-2.5 top-1/2 flex -translate-y-1/2 items-center gap-1">
              {active && !ready && !error && <Loader2 size={16} className="animate-spin text-gray-400" aria-label="Cargando la nómina" />}
              <button
                type="button"
                aria-label="Borrar la búsqueda"
                onClick={reset}
                className="flex size-10 touch-manipulation items-center justify-center rounded-xl text-gray-400 transition-colors hover:bg-gray-200/70 hover:text-gray-900"
              >
                <X size={18} aria-hidden />
              </button>
            </div>
          )}
        </div>
        {q && !active && <p className="mt-2 px-1 text-[12.5px] text-gray-500">Escribí al menos 3 caracteres.</p>}
        {active && shown.length > 1 && (
          <p className="mt-2 px-1 text-[12.5px] text-gray-500" aria-live="polite">
            {found.length} coincidencias{found.length > MAX_SHOWN && `, se ven las primeras ${MAX_SHOWN}`}<span className="sm:hidden">. Tocá una para ver sus datos.</span>
          </p>
        )}
      </form>

      <ErrorNote>{error && (ready ? `${error} Se busca en la última nómina que se bajó.` : error)}</ErrorNote>

      {stuck && waiting.length > 0 && (
        <div role="status" className="mb-3 mt-2 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12.5px] text-amber-900">
          <CloudOff size={16} strokeWidth={1.75} className="mt-px shrink-0" aria-hidden />
          <span>
            <span className="font-medium">
              {waiting.length === 1 ? '1 registro guardado en este dispositivo.' : `${waiting.length} registros guardados en este dispositivo.`}
            </span>{' '}
            {problem ? `Todavía no se pudo mandar: ${problem.replace(/\.$/, '')}. Se reintenta solo.` : `${waiting.length === 1 ? 'Se manda solo' : 'Se mandan solos'} cuando vuelva la señal. No cierres esta pantalla hasta entonces.`}
          </span>
        </div>
      )}
      {failed.length > 0 && (
        <div role="alert" className="mb-3 mt-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12.5px] text-red-700">
          <p className="font-medium">No se pudo registrar:</p>
          <ul>
            {failed.map(i => (
              <li key={i.id}>
                {i.label} ({i.decision === 'allowed' ? 'ingreso' : 'rechazo'}, {timeAgo(new Date(i.at).toISOString())}): {i.error}
              </li>
            ))}
          </ul>
          <button type="button" onClick={queue.discardFailed} className="mt-1 font-medium underline underline-offset-2">
            Entendido
          </button>
        </div>
      )}

      {!active ? (
        !q && (
          <div className="mt-1 flex items-center gap-4 rounded-2xl border border-dashed border-gray-200 px-5 py-5">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-500">
              <ScanSearch size={20} strokeWidth={1.75} aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-[14px] font-medium text-gray-900">Buscá a quien llega a la puerta</p>
              <p className="mt-0.5 text-[13px] text-gray-500">Con el DNI de la persona o la patente del vehículo ves si está habilitado hoy y registrás el ingreso.</p>
            </div>
          </div>
        )
      ) : shown.length === 0 && !ready ? (
        error ? null : (
        <SkeletonRegion label="Buscando" className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
          <Skeleton className="h-[68px] w-full rounded-none" />
          <div className="p-5">
            <div className="flex items-center gap-4">
              <Skeleton className="size-14 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-5 w-48" />
                <Skeleton className="h-3.5 w-32" />
              </div>
            </div>
            <Skeleton className="mt-5 h-12 w-full rounded-xl" />
          </div>
        </SkeletonRegion>
        )
      ) : missing ? (
        <div className="flex items-center gap-4 rounded-2xl border border-red-200 bg-red-50 p-5 text-red-800">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
            <ShieldAlert size={22} aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-[17px] font-medium">No está en la nómina</p>
            <p className="mt-0.5 text-[13px] text-red-700">No hay ninguna persona ni vehículo cargado con “{query}”. No tiene acreditación para ingresar.</p>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {shown.map(x => (
            <ResultCard
              key={x.id}
              result={withLast(toResult(x, lastAccess), pending)}
              collapsible={shown.length > 1}
              today={today}
              onLog={decision => {
                const r = toResult(x, lastAccess)
                const subject =
                  r.type === 'person'
                    ? { label: r.person.full_name, detail: `DNI ${r.person.dni}` }
                    : { label: r.vehicle.plate, detail: r.vehicle.brand_model ?? '' }
                void queue.add({ subject_type: r.type, subject_id: x.id, decision, contractor: r.contractor.business_name, ...subject })
              }}
              api={api}
            />
          ))}
        </div>
      )}

      {logs.length > 0 && (
        <section aria-label="Últimos registros" className="mt-10">
          <div className="mb-2.5 flex items-baseline justify-between gap-3 px-1">
            <h2 className="text-[14px] font-medium text-gray-900">Últimos registros</h2>
            <p className="text-[12.5px] tabular-nums text-gray-500">
              {allowedCount} {allowedCount === 1 ? 'ingreso' : 'ingresos'} · {logs.length - allowedCount} {logs.length - allowedCount === 1 ? 'rechazo' : 'rechazos'}
            </p>
          </div>
          <ul className="divide-y divide-gray-100 rounded-2xl border border-gray-200 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
            {logs.map(l => (
              <li key={l.id} className="flex items-center gap-3 px-4 py-3">
                <span className="relative shrink-0">
                  {l.subject_type === 'person' ? (
                    <FaceAvatar seed={l.label} size={34} />
                  ) : (
                    <span className="flex size-[34px] items-center justify-center rounded-full bg-gray-100 text-gray-500">
                      <Car size={16} strokeWidth={1.75} aria-hidden />
                    </span>
                  )}
                  <span
                    className={cn(
                      'absolute -bottom-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full ring-2 ring-white',
                      l.decision === 'allowed' ? 'bg-emerald-500 text-white' : 'bg-red-500 text-white',
                    )}
                    role="img"
                    aria-label={l.decision === 'allowed' ? 'Ingresó' : 'Rechazado'}
                  >
                    {l.decision === 'allowed' ? <CheckCircle2 size={10} strokeWidth={3} aria-hidden /> : <Ban size={9} strokeWidth={3} aria-hidden />}
                  </span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-medium text-gray-900">{l.label}</span>
                  <span className="block truncate text-[12.5px] text-gray-500">{[l.detail, l.contractor].filter(Boolean).join(' · ')}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className={cn('block text-[12px] font-medium', l.decision === 'allowed' ? 'text-emerald-700' : 'text-red-600')}>
                    {l.decision === 'allowed' ? 'Ingresó' : 'Rechazado'}
                  </span>
                  <span className="block text-[12px] tabular-nums text-gray-500">{timeAgo(l.at)}</span>
                  {l.waiting && stuck && <span className="block text-[11.5px] text-amber-700">Por enviar</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

const withLast = (r: CheckResult, pending: PendingLog[]): CheckResult => ({
  ...r,
  last_access: withPending(r.last_access, pending, r.type === 'person' ? r.person.id : r.vehicle.id),
})

function ResultCard({
  result: r,
  collapsible,
  today,
  onLog,
  api,
}: {
  result: CheckResult
  /** Hay varios resultados: en el celular cada uno arranca plegado. */
  collapsible: boolean
  today?: string
  onLog: (decision: 'allowed' | 'denied') => void
  api: ReturnType<typeof rosterApi>
}) {
  const [error, setError] = useState('')
  const tappedAt = useRef(0)
  const [showDocs, setShowDocs] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const folded = collapsible && !expanded
  const openFile = async (get: Parameters<typeof openSignedFile>[0]) => {
    const err = await openSignedFile(get)
    if (err) setError(err)
  }
  const v = VERDICT[r.verdict]
  const c = r.contractor
  const personId = r.type === 'person' ? r.person.id : ''
  const docs = r.type === 'person' ? r.person.documents.filter(d => d.has_file) : []
  const notes = r.type === 'person' ? r.person.notes : r.vehicle.notes
  const blocks = r.issues.filter(i => i.level === 'block')
  const warnings = r.issues.filter(i => i.level !== 'block')

  /** Lo último que se registró hoy, en esta puerta o en otra. */
  const done = r.last_access?.at && arDay(r.last_access.at) === today ? r.last_access : null

  /** No espera al servidor: se guarda en el dispositivo y la pantalla cambia en el momento. */
  const log = (decision: 'allowed' | 'denied') => {
    if (Date.now() - tappedAt.current < TAP_GUARD_MS) return
    tappedAt.current = Date.now()
    setError('')
    onLog(decision)
  }

  return (
    <article className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      {/* Con varios resultados, en el celular arranca plegado: solo quién es y el veredicto. */}
      {collapsible && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded(x => !x)}
          className="flex w-full items-center gap-3 px-4 py-3 text-left sm:hidden"
        >
          <span className="relative shrink-0">
            {r.type === 'person' ? (
              <FaceAvatar seed={r.person.full_name} size={38} />
            ) : (
              <span className="flex size-[38px] items-center justify-center rounded-full bg-gray-100 text-gray-500">
                <Car size={17} strokeWidth={1.75} aria-hidden />
              </span>
            )}
            <span className={cn('absolute -bottom-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full ring-2 ring-white', v.badge)}>
              <v.Icon size={10} strokeWidth={3} aria-hidden />
            </span>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-medium text-gray-900">{r.type === 'person' ? r.person.full_name : r.vehicle.plate}</span>
            <span className="block truncate text-[12.5px] text-gray-500">
              {v.label} · {c.business_name}
            </span>
          </span>
          <ChevronDown size={16} className={cn('shrink-0 text-gray-400 transition-transform', expanded && 'rotate-180')} aria-hidden />
        </button>
      )}

      {/* El veredicto, grande: es lo primero que se mira en la puerta. */}
      <div className={cn('flex items-center gap-3 px-4 py-3.5 sm:px-5 sm:py-4', v.band, folded && 'max-sm:hidden')}>
        <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-full', v.badge)}>
          <v.Icon size={22} strokeWidth={2} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[18px] font-medium leading-tight sm:text-[19px]">{v.label}</p>
          {r.last_access ? (
            <p className="mt-0.5 flex items-center gap-1 text-[12.5px] opacity-75">
              <Clock size={12} aria-hidden />
              {r.last_access.decision === 'allowed' ? 'Último ingreso' : 'Rechazado'} {timeAgo(r.last_access.at)}
              {r.last_access.entries > 1 && ` · ${r.last_access.entries} ingresos`}
            </p>
          ) : (
            r.issues.length > 0 && (
              <p className="mt-0.5 text-[12.5px] opacity-75">
                {r.issues.length === 1 ? '1 motivo para revisar' : `${r.issues.length} motivos para revisar`}
              </p>
            )
          )}
        </div>
      </div>

      <div className={cn('p-4 sm:p-5', folded && 'max-sm:hidden')}>
        {/* Quién es */}
        <div className="flex items-center gap-4">
          {r.type === 'person' ? (
            <>
              <FaceAvatar seed={r.person.full_name} size={56} />
              <div className="min-w-0">
                <p className="break-words text-[20px] font-medium leading-tight text-gray-900">{r.person.full_name}</p>
                <p className="mt-1 text-[14px] text-gray-500">
                  <span className="tabular-nums">DNI {formatDni(r.person.dni)}</span>
                  {r.person.role && <span> · {r.person.role}</span>}
                </p>
              </div>
            </>
          ) : (
            <>
              <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-500">
                <Car size={24} strokeWidth={1.75} aria-hidden />
              </span>
              <div className="min-w-0">
                <Plate plate={r.vehicle.plate} />
                <p className="mt-1.5 text-[14px] text-gray-500">{[r.vehicle.brand_model, r.vehicle.color].filter(Boolean).join(' · ') || 'Vehículo'}</p>
              </div>
            </>
          )}
        </div>

        {/* Motivos: primero lo que impide entrar, después las observaciones. */}
        {(blocks.length > 0 || warnings.length > 0) && (
          <div className="mt-4 space-y-1.5">
            <IssueList issues={blocks} />
            <IssueList issues={warnings} />
          </div>
        )}

        {notes && (
          <p className="mt-3 flex items-start gap-2 rounded-xl bg-gray-50 px-3.5 py-2.5 text-[13px] text-gray-700">
            <StickyNote size={15} className="mt-0.5 shrink-0 text-gray-400" aria-hidden />
            <span>{notes}</span>
          </p>
        )}

        {error && (
          <div className="mt-3">
            <ErrorNote>{error}</ErrorNote>
          </div>
        )}

        {/* Las acciones arriba de los datos: es lo que se usa en la puerta. Una vez registrado, en su lugar queda el resultado. */}
        {done ? (
          <div className="mt-4">
            <p
              role="status"
              className={cn(
                'flex h-12 items-center justify-center gap-2 rounded-xl text-[15px] font-medium',
                done.decision === 'allowed' ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700',
              )}
            >
              {done.decision === 'allowed' ? <CheckCircle2 size={17} aria-hidden /> : <Ban size={17} aria-hidden />}
              {done.decision === 'allowed' ? 'Ingreso registrado' : 'Ingreso no permitido'}
              <span className="font-normal tabular-nums opacity-75">{timeOnly(done.at)}</span>
            </p>
            {/* Para corregir un toque equivocado o si salió y vuelve a entrar. */}
            <div className="mt-1 flex flex-wrap justify-center gap-x-2">
              {done.decision === 'allowed' ? (
                <>
                  <Btn variant="ghost" className={TAP} onClick={() => log('allowed')}>
                    Registrar otro ingreso
                  </Btn>
                  <Btn variant="ghost" className={TAP} onClick={() => log('denied')}>
                    No permitir
                  </Btn>
                </>
              ) : (
                <Btn variant="ghost" className={TAP} onClick={() => log('allowed')}>
                  Dejar pasar
                </Btn>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <Btn className={cn(TAP, 'h-12 rounded-xl text-[15px]')} onClick={() => log('allowed')} variant={r.verdict === 'denied' ? 'secondary' : 'primary'}>
              <CheckCircle2 size={17} aria-hidden /> {r.verdict === 'denied' ? 'Dejar pasar igual' : 'Registrar ingreso'}
            </Btn>
            <Btn className={cn(TAP, 'h-12 rounded-xl text-[15px]')} variant="danger" onClick={() => log('denied')}>
              <Ban size={17} aria-hidden /> No permitir ingreso
            </Btn>
          </div>
        )}

        {/* Datos */}
        <dl className="mt-5 grid gap-x-6 gap-y-4 border-t border-gray-100 pt-4 sm:grid-cols-2">
          <div className="min-w-0">
            <dt className="text-[11.5px] text-gray-400">Empresa</dt>
            <dd className="mt-0.5 text-[14px] font-medium text-gray-900">{c.business_name}</dd>
            <dd className="text-[12.5px] text-gray-500">{[c.cuit && `CUIT ${c.cuit}`, c.task, KIND_LABEL[c.kind]].filter(Boolean).join(' · ')}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[11.5px] text-gray-400">Seguro</dt>
            <dd className="mt-0.5 text-[14px] font-medium text-gray-900">
              {r.type === 'person' ? [r.person.insurance_type, r.person.insurer].filter(Boolean).join(' · ') || '—' : r.vehicle.insurer || '—'}
            </dd>
            {r.type === 'vehicle' && r.vehicle.insurance_doc.has_file && (
              <dd>
                <button
                  type="button"
                  onClick={() => void openFile(() => api.vehicleInsuranceUrl(r.vehicle.id))}
                  className="inline-flex items-center gap-1 text-[12.5px] text-gray-500 underline-offset-2 hover:text-gray-900 hover:underline"
                >
                  Ver póliza <ExternalLink size={11} aria-hidden />
                </button>
              </dd>
            )}
          </div>
          <div className="min-w-0">
            <dt className="mb-1 text-[11.5px] text-gray-400">Entrada válida</dt>
            <dd>
              <DayChips value={r.type === 'person' ? r.person.day_phases : r.vehicle.day_phases} size="lg" today={today} />
            </dd>
          </div>
          {r.type === 'person' && personDataText(r.person, true) && (
            <div className="min-w-0">
              <dt className="text-[11.5px] text-gray-400">Datos personales</dt>
              <dd className="mt-0.5 break-words text-[14px] font-medium text-gray-900">{personDataText(r.person, true)}</dd>
            </div>
          )}
          {(c.manager_name || c.manager_phone) && (
            <div className="min-w-0">
              <dt className="text-[11.5px] text-gray-400">Responsable de la empresa</dt>
              <dd className="mt-0.5 text-[14px] font-medium text-gray-900">{c.manager_name || '—'}</dd>
              {c.manager_phone && (
                <dd>
                  <a
                    href={`tel:${c.manager_phone}`}
                    className="inline-flex items-center gap-1 text-[12.5px] tabular-nums text-gray-500 underline-offset-2 hover:text-gray-900 hover:underline"
                  >
                    <Phone size={11} aria-hidden /> {c.manager_phone}
                  </a>
                </dd>
              )}
            </div>
          )}
        </dl>

        {r.type === 'person' && docs.length > 0 && (
          <div className="mt-4 rounded-xl border border-gray-100">
            <button
              type="button"
              aria-expanded={showDocs}
              onClick={() => setShowDocs(s => !s)}
              className="flex w-full items-center gap-2.5 px-3.5 py-3 text-left text-[13px] font-medium text-gray-700 hover:text-gray-900"
            >
              <FileText size={15} strokeWidth={1.75} className="shrink-0 text-gray-400" aria-hidden />
              <span className="flex-1">Documentos subidos</span>
              <span className="tabular-nums text-gray-500">{docs.length}</span>
              <ChevronDown size={15} className={cn('shrink-0 text-gray-400 transition-transform', showDocs && 'rotate-180')} aria-hidden />
            </button>
            {showDocs && (
              <ul className="divide-y divide-gray-100 border-t border-gray-100">
                {docs.map(d => (
                  <li key={d.key} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-[13px]">
                    <span className="min-w-0 text-gray-700">
                      <button
                        type="button"
                        onClick={() => void openFile(() => (d.source === 'contractor' ? api.docUrl(c.id, d.key) : api.personDocUrl(personId, d.key)))}
                        className="inline-flex items-center gap-1 text-left underline-offset-2 hover:underline"
                        title="Abrir para revisar"
                      >
                        {d.label} <ExternalLink size={11} className="shrink-0 text-gray-400" aria-hidden />
                      </button>
                      <span className="block text-[12px] text-gray-500">
                        {[d.source === 'contractor' ? 'De empresa' : 'Individual', d.expires_on && `Vence ${d.expires_on.split('-').reverse().join('/')}`]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </span>
                    <DocStatePill state={d.state} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {(r.files.length > 0 || r.contractor_files.length > 0) && (
          <div className="mt-4 space-y-2">
            <p className="text-[11.5px] text-gray-400">Archivos para revisar</p>
            <AttachmentList files={r.files} api={api} compact />
            {r.contractor_files.length > 0 && (
              <div>
                <p className="mb-1 text-[12px] text-gray-500">De la empresa</p>
                <AttachmentList files={r.contractor_files} api={api} compact />
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  )
}

type Issue = CheckResult['issues'][number]

/** Motivos de rechazo u observaciones, en un solo recuadro por tipo. */
function IssueList({ issues }: { issues: Issue[] }) {
  if (issues.length === 0) return null
  const block = issues[0].level === 'block'
  return (
    <ul className={cn('rounded-xl px-3.5 py-2 text-[13px]', block ? 'bg-red-50 text-red-800' : 'bg-amber-50 text-amber-800')}>
      {issues.map(i => (
        <li key={i.text} className="flex items-start gap-2 py-1">
          {block ? <XCircle size={15} className="mt-0.5 shrink-0" aria-hidden /> : <AlertTriangle size={15} className="mt-0.5 shrink-0" aria-hidden />}
          {i.text}
        </li>
      ))}
    </ul>
  )
}
