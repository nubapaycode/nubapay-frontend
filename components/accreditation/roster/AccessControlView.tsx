'use client'

import { AlertTriangle, Ban, Car, CheckCircle2, ChevronDown, Clock, ExternalLink, Search, ShieldAlert, User, XCircle } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { Btn, ErrorNote } from '@/components/accreditation/ui'
import { OrganizerToolHeading } from '@/components/organizer/OrganizerToolHeading'
import { SkeletonRegion } from '@/components/organizer/skeletons'
import { Skeleton } from '@/components/ui/Skeleton'
import {
  KIND_LABEL,
  formatDay,
  formatDni,
  openSignedFile,
  rosterApi,
  type AccessLogRow,
  type CheckResponse,
  type CheckResult,
  type Verdict,
} from '@/lib/accreditationRoster'
import { cn } from '@/lib/utils'

import { AttachmentList } from './Attachments'
import { DayChips, DocStatePill } from './shared'

const VERDICT: Record<Verdict, { label: string; box: string; icon: React.ReactNode }> = {
  allowed: {
    label: 'Habilitado',
    box: 'border-green-200 bg-green-50 text-green-800',
    icon: <CheckCircle2 size={28} aria-hidden />,
  },
  warning: {
    label: 'Habilitado con observaciones',
    box: 'border-amber-200 bg-amber-50 text-amber-800',
    icon: <AlertTriangle size={28} aria-hidden />,
  },
  denied: {
    label: 'No habilitado',
    box: 'border-red-200 bg-red-50 text-red-800',
    icon: <XCircle size={28} aria-hidden />,
  },
}

function timeAgo(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(d)
}

/**
 * Control de acceso en la puerta: se busca por DNI o patente (también por nombre) y se ve si la persona o el
 * vehículo está habilitado hoy, con sus datos, su empresa y la documentación. Se puede registrar el ingreso.
 * La usan el dueño (panel de acreditaciones) y el equipo con permiso de escáner (workspace del evento).
 */
export function AccessControlView({ eventId }: { eventId: string }) {
  const api = useMemo(() => rosterApi(eventId), [eventId])
  const [q, setQ] = useState('')
  const [data, setData] = useState<CheckResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [recent, setRecent] = useState<AccessLogRow[]>([])
  const inputRef = useRef<HTMLInputElement>(null)
  const seq = useRef(0)

  const loadRecent = useCallback(async () => {
    const r = await api.recent()
    if (r.ok) setRecent(r.data.logs)
  }, [api])

  const search = useCallback(
    async (query: string) => {
      const id = ++seq.current
      setLoading(true)
      const r = await api.check(query.trim())
      if (id !== seq.current) return
      setLoading(false)
      if (r.ok) {
        setData(r.data)
        setError('')
      } else setError(r.error)
    },
    [api],
  )

  useEffect(() => {
    // Sin búsqueda: trae solo qué etapa es hoy, y los últimos registros.
    let cancelled = false
    void api.check('').then(r => {
      if (!cancelled && r.ok) setData(r.data)
    })
    void api.recent().then(r => {
      if (!cancelled && r.ok) setRecent(r.data.logs)
    })
    // En un celular no se enfoca solo: el teclado taparía la pantalla.
    if (!window.matchMedia?.('(pointer: coarse)').matches) inputRef.current?.focus()
    return () => {
      cancelled = true
    }
  }, [api])

  useEffect(() => {
    if (q.trim().length < 3) return
    const t = setTimeout(() => void search(q), 300)
    return () => clearTimeout(t)
  }, [q, search])

  const reset = () => {
    setQ('')
    inputRef.current?.focus()
  }

  const results = q.trim().length >= 3 ? (data?.results ?? []) : []
  const exact = results.filter(r => r.exact)
  const shown = exact.length > 0 ? exact : results

  return (
    <div className="mx-auto max-w-3xl">
      <OrganizerToolHeading
        title="Control de acceso"
        inline
        actions={
          data?.today ? (
            <span className="inline-flex h-8 items-center rounded-full bg-gray-100 px-3 text-[12.5px] font-medium text-gray-600">Hoy: {formatDay(data.today)}</span>
          ) : undefined
        }
      />

      <form
        onSubmit={e => {
          e.preventDefault()
          if (q.trim().length >= 3) void search(q)
        }}
        className="sticky top-0 z-20 -mx-4 mb-2 bg-white px-4 py-2 md:static md:mx-0 md:mb-5 md:p-0"
      >
        <div className="relative">
        <Search size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden />
        <input
          ref={inputRef}
          value={q}
          onChange={e => setQ(e.target.value)}
          placeholder="DNI o patente"
          aria-label="DNI o patente"
          autoComplete="off"
          autoCapitalize="characters"
          className="w-full rounded-2xl border border-gray-200 bg-white py-3 pl-12 pr-24 text-[17px] sm:py-4 sm:text-[20px] font-medium tracking-wide text-gray-900 shadow-card outline-none placeholder:font-normal placeholder:text-gray-400 focus:border-gray-900 focus:ring-4 focus:ring-gray-900/5"
        />
        {q && (
          <button
            type="button"
            onClick={reset}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-xl px-3 py-1.5 text-[13px] font-medium text-gray-500 hover:bg-gray-100"
          >
            Limpiar
          </button>
        )}
        </div>
      </form>

      <ErrorNote>{error}</ErrorNote>

      {q.trim().length >= 3 &&
        (loading && !data?.results.length ? (
          <SkeletonRegion label="Buscando" className="rounded-2xl border border-line bg-white p-5 shadow-card">
            <div className="flex items-start gap-4">
              <Skeleton className="size-14 shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-5 w-48" />
                <Skeleton className="h-3.5 w-64" />
                <Skeleton className="h-3.5 w-40" />
              </div>
            </div>
            <Skeleton className="mt-5 h-12 w-full rounded-xl" />
          </SkeletonRegion>
        ) : shown.length === 0 && !loading ? (
          <div className="flex items-center gap-4 rounded-2xl border border-red-200 bg-red-50 p-5 text-red-800">
            <ShieldAlert size={28} aria-hidden />
            <div>
              <p className="text-[17px] font-medium">No está en la nómina</p>
              <p className="text-[13px]">No hay ninguna persona ni vehículo cargado con “{q.trim()}”. No tiene acreditación para ingresar.</p>
            </div>
          </div>
        ) : (
          <div className="space-y-3 sm:space-y-4">
            {shown.length > 1 && <p className="text-[13px] text-gray-500 sm:hidden">{shown.length} coincidencias. Tocá una para ver sus datos.</p>}
            {shown.map(r => (
              <ResultCard
                key={r.type === 'person' ? r.person.id : r.vehicle.id}
                result={r}
                collapsible={shown.length > 1}
                today={data?.today}
                onLogged={async () => {
                  await search(q)
                  await loadRecent()
                }}
                api={api}
              />
            ))}
          </div>
        ))}

      {recent.length > 0 && (
        <div className="mt-10">
          <p className="mb-2 text-[13px] font-medium text-gray-900">Últimos registros</p>
          <ul className="divide-y divide-gray-100 rounded-2xl border border-line bg-white">
            {recent.map(l => (
              <li key={l.id} className="flex items-center gap-3 px-4 py-2.5 text-[13px]">
                {l.decision === 'allowed' ? (
                  <CheckCircle2 size={16} className="shrink-0 text-green-600" aria-label="Ingresó" />
                ) : (
                  <Ban size={16} className="shrink-0 text-red-600" aria-label="Rechazado" />
                )}
                <span className="min-w-0 flex-1 sm:truncate">
                  <span className="block truncate font-medium text-gray-900 sm:inline">{l.label}</span>
                  <span className="hidden text-gray-500 sm:inline"> · </span>
                  <span className="block truncate text-[12px] text-gray-500 sm:inline sm:text-[13px]">{[l.detail, l.contractor].filter(Boolean).join(' · ')}</span>
                </span>
                <span className="shrink-0 text-[12px] text-gray-500">{timeAgo(l.at)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function ResultCard({
  result: r,
  collapsible,
  today,
  onLogged,
  api,
}: {
  result: CheckResult
  /** Hay varios resultados: en el celular cada uno arranca plegado. */
  collapsible: boolean
  today?: string
  onLogged: () => Promise<void>
  api: ReturnType<typeof rosterApi>
}) {
  const [busy, setBusy] = useState<'allowed' | 'denied' | null>(null)
  const [error, setError] = useState('')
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
  const docs = r.type === 'person' ? r.person.documents : []

  const log = async (decision: 'allowed' | 'denied') => {
    setBusy(decision)
    setError('')
    const res = await api.log({
      subject_type: r.type,
      subject_id: r.type === 'person' ? r.person.id : r.vehicle.id,
      decision,
    })
    setBusy(null)
    if (res.ok) await onLogged()
    else setError(res.error)
  }

  return (
    <article className="overflow-hidden rounded-2xl border border-line bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      {collapsible && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded(x => !x)}
          className="flex w-full items-center gap-3 px-4 py-3 text-left sm:hidden"
        >
          <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-full border [&_svg]:size-[18px]', v.box)}>{v.icon}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-medium text-gray-900">{r.type === 'person' ? r.person.full_name : r.vehicle.plate}</span>
            <span className="block truncate text-[12.5px] text-gray-500">
              {[r.type === 'person' ? `DNI ${formatDni(r.person.dni)}` : r.vehicle.brand_model, c.business_name].filter(Boolean).join(' · ')}
            </span>
          </span>
          <ChevronDown size={16} className={cn('shrink-0 text-gray-400 transition-transform', expanded && 'rotate-180')} aria-hidden />
        </button>
      )}
      <div className={cn('flex items-center gap-3 border-b px-4 py-3.5 sm:px-5 sm:py-4', v.box, folded && 'max-sm:hidden', collapsible && 'max-sm:border-t')}>
        <span className="shrink-0">{v.icon}</span>
        <div className="min-w-0">
          <p className="text-[17px] font-medium leading-tight sm:text-[18px]">{v.label}</p>
          {r.issues.length > 0 && (
            <p className="mt-0.5 text-[12.5px] opacity-80 sm:hidden">
              {r.issues.length === 1 ? '1 motivo para revisar' : `${r.issues.length} motivos para revisar`}
            </p>
          )}
          {r.last_access && (
            <p className="mt-0.5 flex items-center gap-1 text-[12px] opacity-80">
              <Clock size={12} aria-hidden />
              {r.last_access.decision === 'allowed' ? 'Último ingreso' : 'Rechazado'} {timeAgo(r.last_access.at)}
              {r.last_access.entries > 1 && ` · ${r.last_access.entries} ingresos`}
            </p>
          )}
        </div>
      </div>

      {/* En el celular los motivos y los botones van arriba de los datos: es lo que se usa en la puerta. */}
      <div className={cn('flex flex-col gap-4 p-4 sm:p-5', folded && 'max-sm:hidden')}>
        {r.type === 'person' ? (
          <div className="flex items-start gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-500">
              <User size={20} aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-[20px] font-medium leading-tight text-gray-900">{r.person.full_name}</p>
              <p className="mt-0.5 text-[15px] tabular-nums text-gray-500">DNI {formatDni(r.person.dni)}</p>
              {r.person.role && <p className="text-[13px] text-gray-500">{r.person.role}</p>}
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-500">
              <Car size={20} aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="inline-block rounded-md border-2 border-gray-900 px-2.5 py-0.5 tabular-nums tracking-wider text-[20px] font-medium tracking-widest">{r.vehicle.plate}</p>
              <p className="mt-1 text-[14px] text-gray-500">{[r.vehicle.brand_model, r.vehicle.color].filter(Boolean).join(' · ')}</p>
            </div>
          </div>
        )}

        <dl className="order-4 grid gap-x-6 gap-y-3 border-t border-gray-100 pt-4 text-[14px] sm:order-none sm:grid-cols-2 sm:border-0 sm:pt-0 sm:text-[13px]">
          <div>
            <dt className="text-gray-500">Empresa</dt>
            <dd className="font-medium text-gray-900">
              {c.business_name}
              {c.cuit && <span className="font-normal text-gray-500"> · CUIT {c.cuit}</span>}
            </dd>
            <dd className="text-[12px] text-gray-500">{[c.task, KIND_LABEL[c.kind]].filter(Boolean).join(' · ')}</dd>
          </div>
          <div>
            <dt className="text-gray-500">Seguro</dt>
            <dd className="font-medium text-gray-900">
              {r.type === 'person'
                ? [r.person.insurance_type, r.person.insurer].filter(Boolean).join(' · ') || '—'
                : r.vehicle.insurer || '—'}
            </dd>
            {r.type === 'vehicle' && r.vehicle.insurance_doc.has_file && (
              <dd>
                <button
                  type="button"
                  onClick={() => void openFile(() => api.vehicleInsuranceUrl(r.vehicle.id))}
                  className="inline-flex items-center gap-1 text-[12px] text-gray-500 underline-offset-2 hover:underline"
                >
                  Ver póliza <ExternalLink size={11} aria-hidden />
                </button>
              </dd>
            )}
          </div>
          <div>
            <dt className="mb-1 text-gray-500">Entrada válida</dt>
            <dd>
              <DayChips value={r.type === 'person' ? r.person.day_phases : r.vehicle.day_phases} size="lg" today={today} />
            </dd>
          </div>
          {(c.manager_name || c.manager_phone) && (
            <div>
              <dt className="text-gray-500">Responsable de la empresa</dt>
              <dd className="font-medium text-gray-900">
                {c.manager_name}
                {c.manager_phone && (
                  <a href={`tel:${c.manager_phone}`} className="ml-1 font-normal text-gray-500 underline">
                    {c.manager_phone}
                  </a>
                )}
              </dd>
            </div>
          )}
        </dl>

        {(r.type === 'person' ? r.person.notes : r.vehicle.notes) && (
          <p className="order-1 rounded-xl bg-gray-50 px-3.5 py-2.5 text-[13px] text-gray-700 sm:order-none">
            <span className="font-medium">Nota: </span>
            {r.type === 'person' ? r.person.notes : r.vehicle.notes}
          </p>
        )}

        <IssueList issues={r.issues.filter(i => i.level === 'block')} className="order-1" />
        <IssueList issues={r.issues.filter(i => i.level !== 'block')} className="order-3" />

        {r.type === 'person' && docs.length > 0 && (
          <div className="order-5 sm:order-none">
            <button
              type="button"
              onClick={() => setShowDocs(s => !s)}
              className="flex w-full items-center gap-1 py-1.5 text-[13px] font-medium text-gray-500 hover:text-gray-900 sm:w-auto sm:py-0"
            >
              <ChevronDown size={14} className={cn('transition-transform', showDocs && 'rotate-180')} aria-hidden />
              Documentación ({docs.filter(d => d.state === 'loaded').length}/{docs.length})
            </button>
            {showDocs && (
              <ul className="mt-2 space-y-1.5">
                {docs.map(d => (
                  <li key={d.key} className="flex items-center justify-between gap-3 text-[13px]">
                    <span className="text-gray-700">
                      {d.has_file ? (
                        <button
                          type="button"
                          onClick={() => void openFile(() => (d.source === 'contractor' ? api.docUrl(c.id, d.key) : api.personDocUrl(personId, d.key)))}
                          className="inline-flex items-center gap-1 text-left underline-offset-2 hover:underline"
                          title="Abrir para revisar"
                        >
                          {d.label} <ExternalLink size={11} className="shrink-0 text-gray-400" aria-hidden />
                        </button>
                      ) : (
                        d.label
                      )}
                      {d.source && <span className="text-gray-500"> · {d.source === 'contractor' ? 'global' : 'individual'}</span>}
                      {d.expires_on && <span className="text-gray-500"> · vence {d.expires_on.split('-').reverse().join('/')}</span>}
                    </span>
                    <DocStatePill state={d.state} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {(r.files.length > 0 || r.contractor_files.length > 0) && (
          <div className="order-6 space-y-2 sm:order-none">
            <p className="text-[13px] font-medium text-gray-500">Archivos para revisar</p>
            <AttachmentList files={r.files} api={api} compact />
            {r.contractor_files.length > 0 && (
              <div>
                <p className="mb-1 text-[12px] text-gray-500">De la empresa</p>
                <AttachmentList files={r.contractor_files} api={api} compact />
              </div>
            )}
          </div>
        )}

        {error && (
          <div className="order-2 sm:order-none">
            <ErrorNote>{error}</ErrorNote>
          </div>
        )}
        <div className="order-2 flex flex-col gap-2 sm:order-none sm:flex-row sm:pt-1">
          <Btn
            className="h-12 text-[15px] sm:h-9 sm:flex-1"
            onClick={() => void log('allowed')}
            loading={busy === 'allowed'}
            disabled={busy !== null}
            variant={r.verdict === 'denied' ? 'secondary' : 'primary'}
          >
            <CheckCircle2 size={16} aria-hidden /> {r.verdict === 'denied' ? 'Dejar pasar igual' : 'Registrar ingreso'}
          </Btn>
          <Btn className="h-12 text-[15px] sm:h-9 sm:flex-1" variant="danger" onClick={() => void log('denied')} loading={busy === 'denied'} disabled={busy !== null}>
            <Ban size={16} aria-hidden /> No permitir ingreso
          </Btn>
        </div>
      </div>
    </article>
  )
}

type Issue = CheckResult['issues'][number]

/** Motivos de rechazo u observaciones. En el celular van juntos en un solo recuadro para que ocupen menos. */
function IssueList({ issues, className }: { issues: Issue[]; className: string }) {
  if (issues.length === 0) return null
  const block = issues[0].level === 'block'
  return (
    <ul
      className={cn(
        'rounded-xl py-1.5 text-[13px] sm:order-none sm:space-y-1.5 sm:bg-transparent sm:py-0',
        block ? 'bg-red-50 text-red-800' : 'bg-amber-50 text-amber-800',
        className,
      )}
    >
      {issues.map(i => (
        <li key={i.text} className={cn('flex items-start gap-2 px-3 py-1 sm:rounded-xl sm:py-2', block ? 'sm:bg-red-50' : 'sm:bg-amber-50')}>
          {block ? <XCircle size={15} className="mt-0.5 shrink-0" aria-hidden /> : <AlertTriangle size={15} className="mt-0.5 shrink-0" aria-hidden />}
          {i.text}
        </li>
      ))}
    </ul>
  )
}
