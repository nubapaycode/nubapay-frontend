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
    inputRef.current?.focus()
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
        className="relative mb-5"
      >
        <Search size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden />
        <input
          ref={inputRef}
          value={q}
          onChange={e => setQ(e.target.value)}
          placeholder="DNI de la persona o patente del vehículo"
          aria-label="DNI o patente"
          autoComplete="off"
          autoCapitalize="characters"
          className="w-full rounded-2xl border border-gray-200 bg-white py-4 pl-12 pr-24 text-[20px] font-medium tracking-wide text-gray-900 shadow-card outline-none placeholder:font-normal placeholder:text-gray-400 focus:border-gray-900 focus:ring-4 focus:ring-gray-900/5"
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
          <div className="space-y-4">
            {shown.map(r => (
              <ResultCard
                key={r.type === 'person' ? r.person.id : r.vehicle.id}
                result={r}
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
                <span className="min-w-0 flex-1 truncate">
                  <span className="font-medium text-gray-900">{l.label}</span>
                  <span className="text-gray-500"> · {[l.detail, l.contractor].filter(Boolean).join(' · ')}</span>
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
  today,
  onLogged,
  api,
}: {
  result: CheckResult
  today?: string
  onLogged: () => Promise<void>
  api: ReturnType<typeof rosterApi>
}) {
  const [busy, setBusy] = useState<'allowed' | 'denied' | null>(null)
  const [error, setError] = useState('')
  const [showDocs, setShowDocs] = useState(false)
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
      <div className={cn('flex items-center gap-3 border-b px-5 py-4', v.box)}>
        {v.icon}
        <div>
          <p className="text-[18px] font-medium leading-tight">{v.label}</p>
          {r.last_access && (
            <p className="mt-0.5 flex items-center gap-1 text-[12px] opacity-80">
              <Clock size={12} aria-hidden />
              {r.last_access.decision === 'allowed' ? 'Último ingreso' : 'Rechazado'} {timeAgo(r.last_access.at)}
              {r.last_access.entries > 1 && ` · ${r.last_access.entries} ingresos`}
            </p>
          )}
        </div>
      </div>

      <div className="space-y-4 p-5">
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

        <dl className="grid gap-x-6 gap-y-3 text-[13px] sm:grid-cols-2">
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
          <p className="rounded-xl bg-gray-50 px-3.5 py-2.5 text-[13px] text-gray-700">
            <span className="font-medium">Nota: </span>
            {r.type === 'person' ? r.person.notes : r.vehicle.notes}
          </p>
        )}

        {r.issues.length > 0 && (
          <ul className="space-y-1.5">
            {r.issues.map(i => (
              <li
                key={i.text}
                className={cn(
                  'flex items-start gap-2 rounded-xl px-3 py-2 text-[13px]',
                  i.level === 'block' ? 'bg-red-50 text-red-800' : 'bg-amber-50 text-amber-800',
                )}
              >
                {i.level === 'block' ? <XCircle size={15} className="mt-0.5 shrink-0" aria-hidden /> : <AlertTriangle size={15} className="mt-0.5 shrink-0" aria-hidden />}
                {i.text}
              </li>
            ))}
          </ul>
        )}

        {r.type === 'person' && docs.length > 0 && (
          <div>
            <button
              type="button"
              onClick={() => setShowDocs(s => !s)}
              className="flex items-center gap-1 text-[13px] font-medium text-gray-500 hover:text-gray-900"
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
          <div className="space-y-2">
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

        <ErrorNote>{error}</ErrorNote>
        <div className="flex flex-col gap-2 pt-1 sm:flex-row">
          <Btn
            className="flex-1 py-3 text-[15px]"
            onClick={() => void log('allowed')}
            loading={busy === 'allowed'}
            disabled={busy !== null}
            variant={r.verdict === 'denied' ? 'secondary' : 'primary'}
          >
            <CheckCircle2 size={16} aria-hidden /> {r.verdict === 'denied' ? 'Dejar pasar igual' : 'Registrar ingreso'}
          </Btn>
          <Btn className="flex-1 py-3 text-[15px]" variant="danger" onClick={() => void log('denied')} loading={busy === 'denied'} disabled={busy !== null}>
            <Ban size={16} aria-hidden /> No permitir ingreso
          </Btn>
        </div>
      </div>
    </article>
  )
}
