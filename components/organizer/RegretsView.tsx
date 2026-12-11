'use client'

import { Check, Link2, RotateCw, Undo2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { ORGANIZER_MOTION_CSS } from '@/components/organizer/motionStyles'
import { fullDateTime, relativeTime } from '@/components/organizer/orders/orderUi'
import { usePageTitleClass } from '@/components/organizer/PageTitleContext'
import { RegretDetailSheet } from '@/components/organizer/regrets/RegretDetailSheet'
import { RegretStatusBadge } from '@/components/organizer/regrets/RegretStatusBadge'
import { FaceAvatar } from '@/components/ui/FaceAvatar'
import { PaginationBar } from '@/components/ui/PaginationBar'
import { useToast } from '@/components/ui/Toast'
import { regretPath } from '@/lib/buyerRoutes'
import { usePublicOrigin } from '@/lib/hooks/usePublicOrigin'
import { fetchOrganizerEventDetail } from '@/lib/organizerEvents'
import { fetchRegrets, type PaginationMeta, type RegretStatus, type WorkspaceRegret } from '@/lib/organizerWorkspace'
import { cn } from '@/lib/utils'
import { SkeletonRegion, TableSkeleton } from '@/components/organizer/skeletons'

const PAGE_SIZE = 30

type Filter = RegretStatus | 'all'

/** Pestañas de estado; `param` es el valor que va en la URL (`?estado=`). */
const FILTERS: { key: Filter; label: string; param: string }[] = [
  { key: 'pending', label: 'Pendientes', param: 'pendientes' },
  { key: 'resolved', label: 'Gestionadas', param: 'gestionadas' },
  { key: 'all', label: 'Todas', param: 'todas' },
]

const GRID = 'md:grid-cols-[minmax(200px,1.25fr)_minmax(160px,1fr)_120px_112px_104px] md:gap-x-5'

function readUrlState(): { filter?: Filter; regretId?: string } {
  if (typeof window === 'undefined') return {}
  const p = new URLSearchParams(window.location.search)
  const f = FILTERS.find(x => x.param === p.get('estado'))
  return { filter: f?.key, regretId: p.get('solicitud') || undefined }
}

function writeUrlState(filter: Filter, regretId: string | null) {
  const p = new URLSearchParams(window.location.search)
  p.delete('estado')
  p.delete('solicitud')
  if (filter !== 'pending') p.set('estado', FILTERS.find(f => f.key === filter)!.param)
  if (regretId) p.set('solicitud', regretId)
  const qs = p.toString()
  window.history.replaceState(window.history.state, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`)
}

/** Copia el link público del formulario de arrepentimiento (el mismo que abre el botón del catálogo). */
function FormLinkButton({ eventId }: { eventId: string }) {
  const origin = usePublicOrigin()
  const [slug, setSlug] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let cancelled = false
    void fetchOrganizerEventDetail(eventId)
      .then(res => {
        if (!cancelled && res.ok) setSlug(res.event.slug ?? '')
      })
      .catch(() => {
        /* sin slug no hay link: el botón queda deshabilitado */
      })
    return () => {
      cancelled = true
    }
  }, [eventId])

  const url = slug.trim() && origin ? `${origin}${regretPath(slug)}` : ''

  return (
    <button
      type="button"
      disabled={!url}
      onClick={() => {
        void navigator.clipboard?.writeText(url).then(() => {
          setCopied(true)
          window.setTimeout(() => setCopied(false), 1600)
        })
      }}
      title={url ? `Copiar ${url}` : 'Cargando el link…'}
      data-url={url || undefined}
      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 text-[13px] font-medium text-gray-700 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors hover:bg-gray-50 hover:text-gray-900 disabled:opacity-50"
    >
      {copied ? (
        <Check size={14} strokeWidth={2} className="text-emerald-600" aria-hidden />
      ) : (
        <Link2 size={14} strokeWidth={1.75} aria-hidden />
      )}
      {copied ? 'Link copiado' : 'Copiar link del formulario'}
    </button>
  )
}

function RegretsSkeleton() {
  return (
    <SkeletonRegion label="Cargando arrepentimientos">
      <TableSkeleton
        grid={GRID}
        rows={5}
        header={['w-20', 'w-28', 'w-14', 'w-12', 'w-14']}
        cells={[
          { type: 'stack', avatar: 'round', size: 32, w: ['w-28', 'w-36', 'w-24'], w2: ['w-36', 'w-40', 'w-32'] },
          { type: 'text', w: ['w-32', 'w-24', 'w-36'] },
          { type: 'text', w: 'w-16' },
          { type: 'pill', w: ['w-20', 'w-16'] },
          { type: 'text', w: 'w-14', align: 'right' },
        ]}
      />
    </SkeletonRegion>
  )
}

/** Herramienta "Arrepentimientos": bandeja de solicitudes con el detalle en un panel lateral. */
export function RegretsView({ eventId }: { eventId: string }) {
  const pageTitleClass = usePageTitleClass()
  const { show, ToastPortal } = useToast()
  const [hydrated, setHydrated] = useState(false)
  const [filter, setFilter] = useState<Filter>('pending')
  const [page, setPage] = useState(1)
  const [regrets, setRegrets] = useState<WorkspaceRegret[]>([])
  const [pagination, setPagination] = useState<PaginationMeta | null>(null)
  const [pendingCount, setPendingCount] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [now, setNow] = useState(() => Date.now())

  // Estado y solicitud abierta desde la URL al montar.
  useEffect(() => {
    const s = readUrlState()
    queueMicrotask(() => {
      if (s.filter) setFilter(s.filter)
      if (s.regretId) setSelectedId(s.regretId)
      setHydrated(true)
    })
  }, [])

  useEffect(() => {
    if (hydrated) writeUrlState(filter, selectedId)
  }, [hydrated, filter, selectedId])

  // Reloj para las horas relativas ("hace 4 min").
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [])

  const load = useCallback(
    async (silent = false) => {
      if (silent) setRefreshing(true)
      else setLoading(true)
      setError('')
      try {
        const res = await fetchRegrets(eventId, {
          page,
          pageSize: PAGE_SIZE,
          status: filter === 'all' ? undefined : filter,
        })
        if (!res.ok) {
          setError(res.error)
          return
        }
        setRegrets(res.regrets)
        setPagination(res.pagination)
        setPendingCount(res.pendingCount)
      } catch {
        setError('No se pudieron cargar los arrepentimientos')
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [eventId, page, filter],
  )

  useEffect(() => {
    if (!hydrated) return
    const id = window.requestAnimationFrame(() => void load())
    return () => window.cancelAnimationFrame(id)
  }, [hydrated, load])

  // Al cambiar el estado en el panel, la fila se actualiza en su lugar (no salta de la lista hasta recargar).
  // El contador de Pendientes se ajusta según el cambio (el panel solo alterna entre los dos estados).
  const handleRegretChange = useCallback((updated: WorkspaceRegret) => {
    setPendingCount(c => (c == null ? c : Math.max(0, c + (updated.status === 'pending' ? 1 : -1))))
    setRegrets(prev => prev.map(r => (r.id === updated.id ? { ...r, status: updated.status } : r)))
  }, [])

  const selectedIndex = useMemo(() => regrets.findIndex(r => r.id === selectedId), [regrets, selectedId])
  const selectedSummary = selectedIndex >= 0 ? regrets[selectedIndex] : null

  const changeFilter = (f: Filter) => {
    setFilter(f)
    setPage(1)
  }

  const emptyCopy =
    filter === 'pending'
      ? { title: 'No hay solicitudes pendientes', body: 'Todo al día. Las nuevas solicitudes del botón de arrepentimiento van a aparecer acá.' }
      : filter === 'resolved'
        ? { title: 'Todavía no gestionaste solicitudes', body: 'Cuando marques una como gestionada, va a pasar a esta pestaña.' }
        : { title: 'Todavía no hay arrepentimientos', body: 'Cuando un comprador use el botón de arrepentimiento del catálogo, la solicitud va a aparecer acá.' }

  return (
    <div className="mx-auto w-full max-w-[1080px]">
      <style>{ORGANIZER_MOTION_CSS}</style>

      {/* El título lo muestra la barra superior en escritorio; en celular se ve acá. */}
      <h1 className={cn('mb-4 text-[26px] font-medium tracking-tight text-gray-900', pageTitleClass)}>Arrepentimientos</h1>

      {/* Pestañas de estado */}
      <div className="mb-4 flex flex-wrap-reverse items-end justify-between gap-x-3 border-b border-gray-200">
        <div role="tablist" aria-label="Filtrar por estado" className="flex gap-1">
          {FILTERS.map(f => {
            const active = filter === f.key
            return (
              <button
                key={f.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => changeFilter(f.key)}
                className={cn(
                  '-mb-px flex items-center gap-2 border-b-2 px-3 pb-2.5 pt-1 text-[13px] transition-colors',
                  active ? 'border-gray-900 font-medium text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-900',
                )}
              >
                {f.label}
                {f.key === 'pending' && pendingCount ? (
                  <span
                    className={cn(
                      'rounded-md px-1.5 text-[11px] font-medium tabular-nums',
                      active ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-500',
                    )}
                  >
                    {pendingCount}
                  </span>
                ) : null}
              </button>
            )
          })}
        </div>
        <div className="flex items-center gap-2 pb-2">
          {pagination && pagination.total > 0 && (
            <span className="mr-1 hidden text-[12px] text-gray-400 lg:block">
              {pagination.total} {pagination.total === 1 ? 'solicitud' : 'solicitudes'}
            </span>
          )}
          <FormLinkButton eventId={eventId} />
          <button
            type="button"
            onClick={() => void load(true)}
            disabled={refreshing || loading}
            aria-label="Actualizar"
            title="Actualizar"
            className="inline-flex size-9 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-500 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors hover:bg-gray-50 hover:text-gray-900 disabled:opacity-50"
          >
            <RotateCw size={15} strokeWidth={1.75} className={refreshing ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="mb-3 rounded-xl border border-red-100 bg-red-50/70 px-4 py-2.5 text-[13px] text-red-700">
          {error}
        </div>
      )}

      {loading && regrets.length === 0 ? (
        <RegretsSkeleton />
      ) : regrets.length === 0 ? (
        <div className="rounded-2xl border border-line bg-white px-6 py-16 text-center shadow-card">
          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl bg-gray-50">
            <Undo2 size={20} strokeWidth={1.5} className="text-gray-300" aria-hidden />
          </div>
          <p className="text-[15px] font-medium text-gray-900">{emptyCopy.title}</p>
          <p className="mx-auto mt-1 max-w-[380px] text-[13px] text-gray-400">{emptyCopy.body}</p>
        </div>
      ) : (
        <div
          className={cn(
            'overflow-hidden rounded-2xl border border-line bg-white shadow-card transition-opacity',
            (loading || refreshing) && 'opacity-70',
          )}
        >
          {/* Encabezado de la tabla (escritorio) */}
          <div className={cn('hidden border-b border-gray-100 bg-gray-50/70 px-4 py-2.5 text-[11px] font-medium text-gray-400 md:grid', GRID)}>
            <span>Comprador</span>
            <span>Dice haber comprado</span>
            <span>Pedidos</span>
            <span>Estado</span>
            <span className="text-right">Recibida</span>
          </div>
          <ul>
            {regrets.map(r => {
              const selected = r.id === selectedId
              const open = () => setSelectedId(r.id)
              return (
                <li key={r.id} className="border-t border-gray-100 first:border-t-0">
                  {/* Toda la fila abre el panel con el mouse; el nombre es el botón para teclado y lectores. */}
                  <div
                    onClick={open}
                    aria-current={selected || undefined}
                    className={cn(
                      'relative grid cursor-pointer grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5 px-4 py-3.5 transition-colors md:gap-y-0 md:py-3',
                      GRID,
                      selected ? 'bg-gray-50' : 'hover:bg-gray-50/70',
                    )}
                  >
                    {selected && <span className="absolute inset-y-0 left-0 w-0.5 bg-gray-900" aria-hidden />}

                    {/* Comprador */}
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FaceAvatar seed={r.fullName || r.email} size={32} />
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation()
                            open()
                          }}
                          aria-label={`Ver solicitud de ${r.fullName}`}
                          className="block max-w-full truncate rounded text-left text-[13px] font-medium text-gray-900 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-gray-900/20"
                        >
                          {r.fullName}
                        </button>
                        <p className="truncate text-[11px] text-gray-400">{r.email}</p>
                      </div>
                    </div>

                    {/* Recibida + estado en celular, arriba a la derecha */}
                    <span className="flex flex-col items-end gap-1 justify-self-end md:hidden">
                      <RegretStatusBadge status={r.status} />
                      <span className="text-[11px] text-gray-400">{relativeTime(r.createdAt, now)}</span>
                    </span>

                    {/* Detalle de compra */}
                    <p className="col-span-2 min-w-0 truncate text-[13px] text-gray-600 md:col-span-1" title={r.purchaseDetail}>
                      {r.purchaseDetail || <span className="text-gray-300">—</span>}
                    </p>

                    {/* Pedidos con el mismo e-mail */}
                    <span className="hidden text-[13px] md:block">
                      {r.orderCount ? (
                        <span className="tabular-nums text-gray-700">
                          {r.orderCount} {r.orderCount === 1 ? 'pedido' : 'pedidos'}
                        </span>
                      ) : (
                        <span className="text-amber-700" title="No hay pedidos con ese e-mail en el evento">
                          Sin coincidencias
                        </span>
                      )}
                    </span>

                    {/* Estado (escritorio) */}
                    <span className="hidden md:block">
                      <RegretStatusBadge status={r.status} />
                    </span>

                    {/* Recibida (escritorio) */}
                    <span className="hidden text-right text-[12px] tabular-nums text-gray-500 md:block" title={fullDateTime(r.createdAt)}>
                      {relativeTime(r.createdAt, now)}
                    </span>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {pagination && pagination.total > PAGE_SIZE && (
        <PaginationBar
          className="mt-5"
          page={pagination.page}
          pageSize={pagination.page_size}
          total={pagination.total}
          onPageChange={setPage}
        />
      )}

      {selectedId && (
        <RegretDetailSheet
          eventId={eventId}
          regretId={selectedId}
          initial={selectedSummary}
          now={now}
          onClose={() => setSelectedId(null)}
          onPrev={selectedIndex > 0 ? () => setSelectedId(regrets[selectedIndex - 1].id) : undefined}
          onNext={selectedIndex >= 0 && selectedIndex < regrets.length - 1 ? () => setSelectedId(regrets[selectedIndex + 1].id) : undefined}
          onRegretChange={handleRegretChange}
          notify={show}
        />
      )}
      <ToastPortal />
    </div>
  )
}
