'use client'

import { FaceAvatar } from '@/components/ui/FaceAvatar'
import { ArrowDown, ArrowUp, Download, RotateCw, Search } from 'lucide-react'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'

import { AnimatedCount, AnimatedMoney, Money, formatCount } from '@/components/organizer/dashboard/AnimatedNumber'
import { FilterChip, PAYMENT_CONFIG } from '@/components/organizer/dashboard/Panels'
import { OPEN_ORDER_EVENT } from '@/components/organizer/commandEvents'
import { BulkActionsBar } from '@/components/organizer/orders/BulkActionsBar'
import { Checkbox } from '@/components/ui/Checkbox'
import { FilterMenu } from '@/components/organizer/orders/FilterMenu'
import { StatusSelect } from '@/components/organizer/orders/StatusSelect'
import { OrderDetailSheet } from '@/components/organizer/orders/OrderDetailSheet'
import { ORGANIZER_MOTION_CSS } from '@/components/organizer/motionStyles'
import {
  PAY_LABEL,
  STATUS_TABS,
  itemsSummary,
  relativeTime,
  scanInfo,
  statusUi,
  type StatusFilter,
} from '@/components/organizer/orders/orderUi'
import { PaginationBar } from '@/components/ui/PaginationBar'
import {
  downloadOrdersCsv,
  fetchAllCategories,
  fetchWorkspaceOrder,
  fetchWorkspaceOrders,
  markOrderPaid,
  patchOrderStatus,
  resendOrderQr,
} from '@/lib/organizerWorkspace'
import type {
  DashboardPaymentKey,
  OrdersStatusCounts,
  OrdersSummary,
  PaginationMeta,
  WorkspaceCategory,
} from '@/lib/organizerWorkspace'
import { formatArDateTime } from '@/lib/dateTime'
import { getAuthUser } from '@/lib/authSession'
import { cn } from '@/lib/utils'
import { Skeleton } from '@/components/ui/Skeleton'
import { SkeletonRegion, TableSkeleton } from '@/components/organizer/skeletons'
import type { Order } from '@/types'
import { usePageTitleClass } from '@/components/organizer/PageTitleContext'

const PAGE_SIZE = 20
const POLL_INTERVAL = 15_000

/**
 * Columnas de la tabla de escritorio (header y filas comparten esta grilla):
 * # · cliente · productos · estado · retiro · total · hora. Los textos van a la izquierda y los números a la
 * derecha, al final, así nunca quedan pegadas dos columnas con alineaciones opuestas.
 */
const ORDERS_GRID = 'md:grid-cols-[84px_minmax(180px,1.3fr)_minmax(140px,1fr)_128px_112px_88px_84px] md:gap-x-5'
/** Igual, con la columna Patente después del cliente (solo si algún pedido de la página tiene patente). */
const ORDERS_GRID_PLATE =
  'md:grid-cols-[84px_minmax(170px,1.3fr)_96px_minmax(120px,1fr)_128px_112px_88px_84px] md:gap-x-5'

type UrlState = {
  /** Estados elegidos; vacío = todos. */
  status: StatusFilter[]
  payment: DashboardPaymentKey | null
  /** Incluye pedidos sin pago aprobado (por defecto solo se listan los pagados). */
  unpaid: boolean
  cats: string[]
  q: string
  orderId: string | null
}

function readUrlState(): Partial<UrlState> {
  if (typeof window === 'undefined') return {}
  const p = new URLSearchParams(window.location.search)
  const out: Partial<UrlState> = {}
  const estado = p.get('estado')
  if (estado) {
    const sts = estado.split(',').filter((k): k is StatusFilter => k !== 'all' && STATUS_TABS.some(t => t.key === k))
    if (sts.length) out.status = sts
  }
  const pago = p.get('pago')
  if (pago && PAYMENT_CONFIG.some(c => c.key === pago)) out.payment = pago as DashboardPaymentKey
  if (p.get('sinpagar') === '1') out.unpaid = true
  const cat = p.get('categoria')
  if (cat) out.cats = cat.split(',').filter(Boolean)
  const q = p.get('q')
  if (q) out.q = q
  const pedido = p.get('pedido')
  if (pedido) out.orderId = pedido
  return out
}

function writeUrlState(s: UrlState) {
  const p = new URLSearchParams(window.location.search)
  for (const k of ['vista', 'estado', 'pago', 'sinpagar', 'categoria', 'q', 'pedido']) p.delete(k)
  if (s.status.length) p.set('estado', s.status.join(','))
  if (s.payment) p.set('pago', s.payment)
  if (s.unpaid) p.set('sinpagar', '1')
  if (s.cats.length) p.set('categoria', s.cats.join(','))
  if (s.q) p.set('q', s.q)
  if (s.orderId) p.set('pedido', s.orderId)
  const qs = p.toString()
  window.history.replaceState(window.history.state, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`)
}

/** Marca los pedidos que todavía no tienen el pago aprobado (solo visibles con "Incluir sin pagar"). */
function UnpaidBadge({ order }: { order: Order }) {
  if (order.paymentStatus === 'approved') return null
  return (
    <span className="whitespace-nowrap rounded-md bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-700 ring-1 ring-inset ring-amber-200">
      Sin pagar
    </span>
  )
}

function ScanProgress({ order }: { order: Order }) {
  if (order.status === 'cancelled') return <span className="text-[12px] text-gray-300">—</span>
  const { units, redeemed } = scanInfo(order)
  const pct = redeemed != null ? (redeemed / Math.max(units, 1)) * 100 : 50
  const done = redeemed != null && redeemed >= units
  return (
    <div className="flex items-center gap-2" title={`${redeemed ?? '?'} de ${units} unidades retiradas`}>
      <div className="h-1.5 w-12 overflow-hidden rounded-full bg-gray-100">
        <div
          className={cn('h-full rounded-full', done ? 'bg-emerald-500' : redeemed ? 'bg-amber-400' : 'bg-transparent')}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className={cn('text-[12px] tabular-nums', done ? 'text-gray-500' : 'text-gray-900')}>
        {redeemed ?? '?'}/{units}
      </span>
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const st = statusUi(status)
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium', st.badge)}>
      <span className={cn('size-1.5 rounded-full', st.dot)} aria-hidden />
      {st.label}
    </span>
  )
}

function OrdersSkeleton({ grid }: { grid: string }) {
  return (
    <SkeletonRegion label="Cargando pedidos">
      <TableSkeleton
        grid={grid}
        header={['w-8', 'w-12', 'w-16', 'w-12', 'w-10', 'w-8', 'w-8']}
        cells={[
          { type: 'checkText', w: ['w-8', 'w-7', 'w-9'] },
          { type: 'stack', avatar: 'round', w: ['w-28', 'w-24', 'w-32', 'w-20'], w2: ['w-36', 'w-32', 'w-40', 'w-28'] },
          { type: 'text', w: ['w-32', 'w-24', 'w-36', 'w-20'] },
          { type: 'pill', w: ['w-16', 'w-20', 'w-14'] },
          { type: 'bar', w: 'w-14' },
          { type: 'text', w: 'w-12', align: 'right' },
          { type: 'text', w: 'w-10', align: 'right' },
        ]}
      />
    </SkeletonRegion>
  )
}

export function OrdersView({
  eventId,
  filterSlot,
}: {
  eventId: string
  /** Filtros extra al lado del buscador (ej. el evento, en el panel del estacionamiento). */
  filterSlot?: React.ReactNode
}) {
  const pageTitleClass = usePageTitleClass()
  const [hydrated, setHydrated] = useState(false)
  const [status, setStatus] = useState<StatusFilter[]>([])
  const [payment, setPayment] = useState<DashboardPaymentKey | null>(null)
  const [unpaid, setUnpaid] = useState(false)
  // Solo el organizador (dueño) ve "Marcar como pagada": el staff del evento no; el backend lo vuelve a exigir.
  const [isOwner, setIsOwner] = useState(false)
  const [cats, setCats] = useState<string[]>([])
  const [searchInput, setSearchInput] = useState('')
  const [searchQ, setSearchQ] = useState('')
  const [page, setPage] = useState(1)

  const [orders, setOrders] = useState<Order[]>([])
  const [pagination, setPagination] = useState<PaginationMeta>({ page: 1, page_size: PAGE_SIZE, total: 0 })
  const [statusCounts, setStatusCounts] = useState<OrdersStatusCounts | null>(null)
  const [summary, setSummary] = useState<OrdersSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [categories, setCategories] = useState<WorkspaceCategory[]>([])

  const [selectedId, setSelectedId] = useState<string | null>(null)
  /** Pedidos marcados con la casilla (acciones en lote). Se limpia al cambiar de página o filtro. */
  const [checked, setChecked] = useState<Set<string>>(new Set())
  const [exporting, setExporting] = useState(false)
  /** Pedido abierto por enlace que no está en la página actual. */
  const [externalOrder, setExternalOrder] = useState<Order | null>(null)
  const [newIds, setNewIds] = useState<Set<string>>(new Set())
  const seenIds = useRef<Set<string> | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const searchRef = useRef<HTMLInputElement>(null)

  // Filtros desde la URL al montar.
  useEffect(() => {
    const s = readUrlState()
    queueMicrotask(() => {
      if (s.status) setStatus(s.status)
      if (s.payment) setPayment(s.payment)
      if (s.unpaid) setUnpaid(true)
      if (s.cats) setCats(s.cats)
      if (s.q) {
        setSearchInput(s.q)
        setSearchQ(s.q)
      }
      if (s.orderId) setSelectedId(s.orderId)
      setHydrated(true)
    })
  }, [])

  // El guard del organizador refresca la sesión (/auth/me) después de montar: se vuelve a leer al cambiar.
  // Con una membresía de staff para este evento no es el dueño.
  useEffect(() => {
    const sync = () => setIsOwner(!getAuthUser()?.staff_memberships?.some(m => m.event_id === eventId))
    sync()
    window.addEventListener('nubapay-auth-change', sync)
    return () => window.removeEventListener('nubapay-auth-change', sync)
  }, [eventId])

  useEffect(() => {
    if (!hydrated) return
    writeUrlState({ status, payment, unpaid, cats, q: searchQ, orderId: selectedId })
  }, [hydrated, status, payment, unpaid, cats, searchQ, selectedId])

  useEffect(() => {
    const t = window.setTimeout(() => {
      setSearchQ(searchInput.trim())
      setPage(1)
    }, 350)
    return () => window.clearTimeout(t)
  }, [searchInput])

  // Reloj para las horas relativas ("hace 4 min").
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [])

  // El buscador ⌘K abre pedidos acá mismo sin recargar la página.
  useEffect(() => {
    const onOpen = (e: Event) => {
      const id = (e as CustomEvent<{ id: string }>).detail?.id
      if (!id) return
      setExternalOrder(null)
      setSelectedId(id)
    }
    window.addEventListener(OPEN_ORDER_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_ORDER_EVENT, onOpen)
  }, [])

  // "/" enfoca el buscador (como en GitHub / Linear).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (e.key !== '/' || (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable))) return
      e.preventDefault()
      searchRef.current?.focus()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const load = useCallback(
    async (silent = false) => {
      if (silent) setRefreshing(true)
      else {
        setLoading(true)
        setChecked(new Set())
      }
      setError('')
      const res = await fetchWorkspaceOrders(eventId, {
        page,
        pageSize: PAGE_SIZE,
        paymentStatus: unpaid ? undefined : 'approved',
        q: searchQ || undefined,
        status: status.length ? status.join(',') : undefined,
        payment,
        categories: cats,
      })
      if (!res.ok) {
        setError(res.error)
        if (!silent) setOrders([])
      } else {
        // En los refrescos automáticos, los pedidos que no estaban antes se resaltan un momento.
        const prev = seenIds.current
        if (silent && prev) {
          const fresh = res.orders.filter(o => !prev.has(o.id)).map(o => o.id)
          if (fresh.length) setNewIds(new Set(fresh))
        }
        seenIds.current = new Set([...(prev ?? []), ...res.orders.map(o => o.id)])
        setOrders(res.orders)
        setPagination(res.pagination)
        setStatusCounts(res.statusCounts)
        setSummary(res.summary)
      }
      setLoading(false)
      setRefreshing(false)
    },
    [eventId, page, searchQ, status, payment, unpaid, cats],
  )

  useEffect(() => {
    if (!hydrated) return
    const id = window.requestAnimationFrame(() => void load())
    return () => window.cancelAnimationFrame(id)
  }, [hydrated, load])

  useEffect(() => {
    if (!hydrated) return
    const id = window.setInterval(() => void load(true), POLL_INTERVAL)
    return () => window.clearInterval(id)
  }, [hydrated, load])

  useEffect(() => {
    void fetchAllCategories(eventId).then(res => {
      if (res.ok) setCategories(res.categories)
    })
  }, [eventId])

  const selectedOrder = useMemo(
    () => (selectedId ? orders.find(o => o.id === selectedId) ?? (externalOrder?.id === selectedId ? externalOrder : null) : null),
    [selectedId, orders, externalOrder],
  )

  // Un enlace a un pedido de otra página: se trae suelto.
  useEffect(() => {
    if (!selectedId || loading || orders.some(o => o.id === selectedId) || externalOrder?.id === selectedId) return
    let cancelled = false
    void fetchWorkspaceOrder(eventId, selectedId).then(res => {
      if (cancelled) return
      if (res.ok) setExternalOrder(res.order)
      else setSelectedId(null)
    })
    return () => {
      cancelled = true
    }
  }, [selectedId, loading, orders, externalOrder, eventId])

  const selectedIndex = selectedOrder ? orders.findIndex(o => o.id === selectedOrder.id) : -1

  const changeFilter = <T,>(setter: (v: T) => void) => (v: T) => {
    setter(v)
    setPage(1)
  }
  const setStatusF = changeFilter(setStatus)
  const setPaymentF = changeFilter(setPayment)
  const setUnpaidF = changeFilter(setUnpaid)
  const setCatsF = changeFilter(setCats)

  const handleCancelOrder = useCallback(
    async (order: Order) => {
      const res = await patchOrderStatus(eventId, order.id, 'cancelled')
      if (!res.ok) return res
      setOrders(prev => prev.map(o => (o.id === res.order.id ? res.order : o)))
      setExternalOrder(prev => (prev?.id === res.order.id ? res.order : prev))
      void load(true)
      return { ok: true as const }
    },
    [eventId, load],
  )

  const handleMarkPaid = useCallback(
    async (order: Order, reason: string) => {
      const res = await markOrderPaid(eventId, order.id, reason)
      if (!res.ok) return res
      const paid = (o: Order): Order => (o.id === order.id ? { ...o, paymentStatus: 'approved' } : o)
      setOrders(prev => prev.map(paid))
      setExternalOrder(prev => (prev ? paid(prev) : prev))
      void load(true)
      return { ok: true as const }
    },
    [eventId, load],
  )

  const handleResendQr = useCallback(
    (order: Order, channel: 'email' | 'whatsapp') => resendOrderQr(eventId, order.id, channel),
    [eventId],
  )

  const totalAll = statusCounts
    ? statusCounts.unredeemed + statusCounts.partially_delivered + statusCounts.delivered + statusCounts.cancelled
    : null
  const countFor = (k: StatusFilter) => (k === 'all' ? totalAll : statusCounts?.[k] ?? null)
  const currentFilters = {
    paymentStatus: unpaid ? undefined : 'approved',
    q: searchQ || undefined,
    status: status.length ? status.join(',') : undefined,
    payment,
    categories: cats,
  }

  const exportCsv = async (ids?: string[]) => {
    setExporting(true)
    const res = await downloadOrdersCsv(eventId, { ...currentFilters, ids })
    setExporting(false)
    if (!res.ok) setError(res.error)
  }

  const checkedOrders = orders.filter(o => checked.has(o.id))
  const allChecked = orders.length > 0 && checkedOrders.length === orders.length
  const toggleChecked = (id: string) =>
    setChecked(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const hasFilters = Boolean(searchQ || payment || unpaid || cats.length || status.length)
  // La columna Patente aparece solo si algún pedido de la página tiene patente (eventos con parking).
  const hasPlates = orders.some(o => Boolean(o.vehiclePlate))
  const ordersGrid = hasPlates ? ORDERS_GRID_PLATE : ORDERS_GRID
  // Retirado se cuenta en pedidos (no en unidades) para que coincida con la tarjeta Pedidos.
  const activeOrders = statusCounts
    ? statusCounts.unredeemed + statusCounts.partially_delivered + statusCounts.delivered
    : null
  const redeemPct =
    statusCounts && activeOrders ? Math.round((statusCounts.delivered / activeOrders) * 100) : null

  return (
    <div className="mx-auto max-w-[1180px]">
      <style>{ORGANIZER_MOTION_CSS}</style>

      {/* El título lo muestra la barra superior en escritorio; en celular se ve acá. */}
      <h1 className={`mb-5 text-[26px] font-medium tracking-tight text-gray-900 ${pageTitleClass}`}>Pedidos</h1>

      {/* Totales del filtro actual: cambian con la búsqueda y los filtros de abajo. */}
      <OrdersStats
        loading={loading || !summary}
        total={pagination.total}
        summary={summary}
        pendingOrders={statusCounts ? statusCounts.unredeemed + statusCounts.partially_delivered : null}
        deliveredOrders={statusCounts?.delivered ?? null}
        activeOrders={activeOrders}
        statusCounts={statusCounts}
        redeemPct={redeemPct}
      />

      {/* Buscador y filtros */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className={'relative w-full md:w-auto md:min-w-[220px] md:flex-1'}>
          <Search size={15} strokeWidth={1.75} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden />
          <input
            ref={searchRef}
            type="search"
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Escape') {
                setSearchInput('')
                e.currentTarget.blur()
              }
            }}
            placeholder="Buscar pedido…"
            aria-label="Buscar por cliente, producto o número de pedido"
            className="h-9 w-full rounded-xl border border-gray-200 bg-white pl-9 pr-10 text-[13px] text-gray-900 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-[border-color,box-shadow] placeholder:text-gray-400 focus:border-gray-400 focus:shadow-[0_0_0_3px_rgba(17,24,39,0.06)] focus:outline-none"
          />
          {!searchInput && (
            <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md border border-gray-200 px-1.5 font-sans text-[10px] font-medium text-gray-400">
              /
            </kbd>
          )}
        </div>
        {filterSlot}
        <StatusSelect value={status} onChange={setStatusF} countFor={countFor} />
        {(
          <>
            <FilterMenu
              label="Pago"
              options={PAYMENT_CONFIG.map(p => ({ value: p.key, label: p.label, swatch: p.color }))}
              selected={payment ? [payment] : []}
              onChange={v => setPaymentF((v[0] as DashboardPaymentKey | undefined) ?? null)}
            />
            <button
              type="button"
              aria-pressed={unpaid}
              onClick={() => setUnpaidF(!unpaid)}
              title="Mostrar también los pedidos que todavía no tienen el pago aprobado"
              className={cn(
                'inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-[13px] font-medium shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors',
                unpaid
                  ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                  : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50 hover:text-gray-900',
              )}
            >
              Incluir sin pagar
            </button>
            {categories.length > 0 && (
              <FilterMenu
                label="Categoría"
                multiple
                options={categories.map(c => ({ value: c.name, label: c.name }))}
                selected={cats}
                onChange={setCatsF}
              />
            )}
            <button
              type="button"
              onClick={() => void exportCsv()}
              disabled={exporting || pagination.total === 0}
              title="Descargar los pedidos de este filtro en CSV (Excel / Sheets)"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 text-[13px] font-medium text-gray-700 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors hover:bg-gray-50 hover:text-gray-900 disabled:opacity-50"
            >
              <Download size={14} strokeWidth={1.75} className={exporting ? 'animate-bounce' : ''} aria-hidden />
              {exporting ? 'Exportando…' : 'Exportar'}
            </button>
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
          </>
        )}
      </div>

      {(payment || unpaid || cats.length > 0) && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {payment && <FilterChip label="Pago" value={PAY_LABEL[payment]} onClear={() => setPaymentF(null)} />}
          {unpaid && <FilterChip label="Incluye" value="Sin pagar" onClear={() => setUnpaidF(false)} />}
          {cats.map(c => (
            <FilterChip key={c} label="Categoría" value={c} onClear={() => setCatsF(cats.filter(x => x !== c))} />
          ))}
          <button
            type="button"
            onClick={() => {
              setPaymentF(null)
              setUnpaidF(false)
              setCatsF([])
            }}
            className="px-1 text-[12px] font-medium text-gray-400 transition-colors hover:text-gray-900"
          >
            Limpiar filtros
          </button>
        </div>
      )}


      {(
        <>

          {error && (
            <div className="mb-3 rounded-xl border border-red-100 bg-red-50/70 px-4 py-2.5 text-[13px] text-red-700">{error}</div>
          )}

          {loading ? (
            <OrdersSkeleton grid={ordersGrid} />
          ) : orders.length === 0 ? (
            <div className="rounded-2xl border border-line bg-white px-6 py-16 text-center shadow-card">
              <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl bg-gray-50">
                <Search size={20} strokeWidth={1.5} className="text-gray-300" aria-hidden />
              </div>
              <p className="text-[15px] font-medium text-gray-900">Sin pedidos</p>
              <p className="mt-1 text-[13px] text-gray-400">
                {hasFilters ? 'Probá otra búsqueda o quitá filtros.' : 'Los pedidos pagados aparecerán acá.'}
              </p>
            </div>
          ) : (
            <div className={cn('relative overflow-hidden rounded-2xl border border-line bg-white transition-opacity shadow-card', refreshing && 'opacity-80')}>
              {/* Encabezado de la tabla (escritorio) */}
              <div className={cn('hidden gap-3 border-b border-gray-100 bg-gray-50/70 px-4 py-2.5 text-[11px] font-medium text-gray-400 md:grid', ordersGrid)}>
                <span className="flex items-center gap-3">
                  <Checkbox
                    label="Seleccionar todos los pedidos de la página"
                    checked={allChecked}
                    indeterminate={checkedOrders.length > 0 && !allChecked}
                    onChange={() => setChecked(allChecked ? new Set() : new Set(orders.map(o => o.id)))}
                  />
                  #
                </span>
                <span>Cliente</span>
                {hasPlates && <span>Patente</span>}
                <span>Productos</span>
                <span>Estado</span>
                <span>Retiro</span>
                <span className="text-right">Total</span>
                <span className="text-right">Hora</span>
              </div>
              <ul>
                {orders.map((order, rowIndex) => {
                  const selected = order.id === selectedId
                  const payColor = PAYMENT_CONFIG.find(p => p.key === order.paymentMethod)?.color
                  const open = () => {
                    setExternalOrder(null)
                    setSelectedId(order.id)
                  }
                  return (
                    <li
                      key={order.id}
                      className="nb-row border-t border-gray-100 first:border-t-0"
                      style={{ animationDelay: `${Math.min(rowIndex, 12) * 25}ms` }}
                    >
                      {/* Toda la fila abre el detalle con el mouse; el nº de pedido es el botón para teclado y lectores. */}
                      <div
                        onClick={open}
                        aria-current={selected || undefined}
                        className={cn(
                          'relative grid cursor-pointer grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5 px-4 py-3.5 transition-colors md:gap-y-0 md:py-3',
                          ordersGrid,
                          selected ? 'bg-gray-50' : checked.has(order.id) ? 'bg-gray-50/60' : 'hover:bg-gray-50/70',
                          newIds.has(order.id) && 'nb-flash',
                        )}
                      >
                        {selected && <span className="absolute inset-y-0 left-0 w-0.5 bg-gray-900" aria-hidden />}

                        {/* # */}
                        <span className="flex items-center gap-3">
                          <Checkbox
                            label={`Seleccionar pedido ${order.orderNumber != null ? `#${order.orderNumber}` : ''}`.trim()}
                            checked={checked.has(order.id)}
                            onChange={() => toggleChecked(order.id)}
                          />
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation()
                              open()
                            }}
                            aria-label={`Ver detalle del pedido ${order.orderNumber != null ? `#${order.orderNumber}` : ''}`.trim()}
                            className="rounded text-[13px] font-medium tabular-nums text-gray-900 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-gray-900/20"
                          >
                            {order.orderNumber != null ? `#${order.orderNumber}` : '—'}
                          </button>
                          <span className="text-[13px] text-gray-400 md:hidden">{relativeTime(order.createdAt, now)}</span>
                        </span>

                        {/* Estado en mobile va arriba a la derecha */}
                        <span className="flex items-center gap-1.5 justify-self-end md:hidden">
                          <UnpaidBadge order={order} />
                          <StatusBadge status={order.status} />
                        </span>

                        {/* Cliente */}
                        <div className="col-span-2 flex min-w-0 items-center gap-2.5 md:col-span-1">
                          <FaceAvatar
                            seed={order.customerName || order.customerEmail || order.id}
                            size={28}
                            className="hidden md:inline-block"
                          />
                          <div className="min-w-0">
                            <p className={cn('truncate text-[13px] font-medium', order.customerName ? 'text-gray-900' : 'text-gray-300')}>
                              {order.customerName || 'Sin nombre'}
                            </p>
                            {order.customerEmail && <p className="truncate text-[11px] text-gray-400">{order.customerEmail}</p>}
                            {order.eventName && (
                              <p className="truncate text-[11px] font-medium text-gray-500">{order.eventName}</p>
                            )}
                            {order.vehiclePlate && (
                              <p className="truncate text-[11px] text-gray-500 md:hidden">
                                Patente <span className="font-medium tracking-wide text-gray-700">{order.vehiclePlate}</span>
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Patente (escritorio; en celular va debajo del cliente) */}
                        {hasPlates && (
                          <span className="hidden truncate text-[13px] font-medium tracking-wide text-gray-700 md:block">
                            {order.vehiclePlate || <span className="font-normal text-gray-300">—</span>}
                          </span>
                        )}

                        {/* Productos */}
                        <div className="col-span-2 min-w-0 md:col-span-1">
                          <p className="truncate text-[13px] text-gray-600" title={itemsSummary(order)}>
                            {itemsSummary(order)}
                          </p>
                        </div>

                        {/* Estado (escritorio) */}
                        <span className="hidden flex-col items-start gap-1 md:flex">
                          <StatusBadge status={order.status} />
                          <UnpaidBadge order={order} />
                        </span>

                        {/* Retiro */}
                        <div>
                          <ScanProgress order={order} />
                        </div>

                        {/* Total */}
                        <div className="flex items-center justify-end gap-2">
                          {payColor && (
                            <span
                              className="size-2 shrink-0 rounded-[3px]"
                              style={{ backgroundColor: payColor }}
                              title={PAY_LABEL[order.paymentMethod ?? ''] ?? ''}
                              aria-label={PAY_LABEL[order.paymentMethod ?? ''] ?? undefined}
                            />
                          )}
                          <Money
                            value={order.total}
                            className={cn(
                              'text-[13px] font-medium tabular-nums',
                              order.status === 'cancelled' ? 'text-gray-400 line-through' : 'text-gray-900',
                            )}
                          />
                        </div>

                        {/* Hora (escritorio) */}
                        <span className="hidden whitespace-nowrap text-right text-[12px] tabular-nums text-gray-400 md:block" title={formatArDateTime(order.createdAt)}>
                          {relativeTime(order.createdAt, now)}
                        </span>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}

          {!loading && pagination.total > PAGE_SIZE && (
            <div className="mt-5 flex justify-center">
              <PaginationBar page={page} pageSize={PAGE_SIZE} total={pagination.total} onPageChange={setPage} />
            </div>
          )}

          {!loading && orders.length > 0 && (
            <p className="mt-3 hidden text-center text-[11px] text-gray-400 md:block">
              Tocá un pedido para ver el detalle · <ArrowUp size={11} className="inline-block align-[-1px]" aria-label="arriba" /> <ArrowDown size={11} className="inline-block align-[-1px]" aria-label="abajo" /> para recorrerlos · <kbd className="font-sans">/</kbd> para buscar
            </p>
          )}
        </>
      )}

      {checkedOrders.length > 0 && (
        <BulkActionsBar
          orders={checkedOrders}
          exporting={exporting}
          onExport={() => void exportCsv(checkedOrders.map(o => o.id))}
          onClear={() => setChecked(new Set())}
          onCancel={async target => {
            const failed: string[] = []
            for (const o of target) {
              const res = await patchOrderStatus(eventId, o.id, 'cancelled')
              if (!res.ok) failed.push(`#${o.orderNumber ?? '—'}: ${res.error}`)
            }
            // La selección queda para que la barra muestre el resultado; "Listo" la limpia.
            void load(true)
            return failed
          }}
        />
      )}

      {selectedOrder && (
        <OrderDetailSheet
          order={selectedOrder}
          onClose={() => {
            setSelectedId(null)
            setExternalOrder(null)
          }}
          onPrev={selectedIndex > 0 ? () => setSelectedId(orders[selectedIndex - 1].id) : undefined}
          onNext={selectedIndex >= 0 && selectedIndex < orders.length - 1 ? () => setSelectedId(orders[selectedIndex + 1].id) : undefined}
          onCancelOrder={handleCancelOrder}
          onMarkPaid={isOwner ? handleMarkPaid : undefined}
          onResendQr={handleResendQr}
        />
      )}
    </div>
  )
}

/** Tarjetas de totales de Pedidos (del filtro actual): pedidos, cobrado, retirado y lo que falta entregar. */
function OrdersStats({
  loading,
  total,
  summary,
  pendingOrders,
  deliveredOrders,
  activeOrders,
  statusCounts,
  redeemPct,
}: {
  loading: boolean
  total: number
  summary: OrdersSummary | null
  pendingOrders: number | null
  deliveredOrders: number | null
  activeOrders: number | null
  statusCounts: OrdersStatusCounts | null
  redeemPct: number | null
}) {
  const card = 'nb-rise flex min-w-0 flex-col rounded-xl border border-line bg-white px-3.5 py-2.5 shadow-card'
  const label = 'text-[12px] text-gray-500'
  const value = 'mt-1.5 text-[18px] font-medium leading-none tracking-tight tabular-nums text-gray-900'
  const sub = 'mt-1.5 truncate text-[11.5px] text-gray-400'

  if (loading || !summary) {
    return (
      <div className="mb-3 grid grid-cols-2 gap-2.5 md:grid-cols-4" aria-hidden>
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className={card}>
            <Skeleton className="h-3 w-16" />
            <Skeleton className="mt-1.5 h-[18px] w-20" />
            <Skeleton className="mt-1.5 h-2.5 w-24" />
          </div>
        ))}
      </div>
    )
  }

  const avg = total > 0 ? summary.revenue / total : 0
  const partialOrders = statusCounts?.partially_delivered ?? 0

  return (
    <section aria-label="Totales de los pedidos" className="nb-stagger mb-3 grid grid-cols-2 gap-2.5 md:grid-cols-4">
      <div className={cn(card, 'flex-row items-center justify-between gap-3')}>
        <div className="flex min-w-0 flex-col">
          <span className={label}>Pedidos</span>
          <AnimatedCount value={total} duration={900} className={value} />
          {deliveredOrders != null && (
            <span className={sub}>
              <AnimatedCount value={deliveredOrders} /> {deliveredOrders === 1 ? 'entregado' : 'entregados'}
            </span>
          )}
        </div>
        {statusCounts && (
          <Donut
            label="Pedidos por estado"
            segments={[
              { value: statusCounts.delivered, color: '#10B981', label: 'Entregados' },
              { value: statusCounts.partially_delivered, color: '#A78BFA', label: 'Entrega parcial' },
              { value: statusCounts.unredeemed, color: '#FBBF24', label: 'Sin retirar' },
            ]}
          />
        )}
      </div>
      <div className={card}>
        <span className={label}>Cobrado</span>
        <AnimatedMoney value={summary.revenue} delay={60} duration={900} className={value} />
        <span className={sub}>
          {total > 0 ? (
            <>
              <AnimatedMoney value={Math.round(avg * 100) / 100} delay={60} /> por pedido
            </>
          ) : (
            'Sin cobros todavía'
          )}
        </span>
      </div>
      <div className={cn(card, 'flex-row items-center justify-between gap-3')}>
        <div className="flex min-w-0 flex-col">
          <span className={label}>Retirado</span>
          <AnimatedCount value={redeemPct ?? 0} suffix="%" delay={120} duration={900} className={value} />
          <span className={sub}>
            <AnimatedCount value={deliveredOrders ?? 0} delay={120} /> de {formatCount(activeOrders ?? 0)}{' '}
            {activeOrders === 1 ? 'pedido' : 'pedidos'}
          </span>
        </div>
        <Donut
          label={`${redeemPct ?? 0}% retirado`}
          delay={120}
          segments={[{ value: deliveredOrders ?? 0, color: '#10B981', label: 'Entregados' }]}
          total={activeOrders ?? 0}
        />
      </div>
      <div className={card}>
        <span className={label}>Por entregar</span>
        <span className={value}>
          <AnimatedCount value={pendingOrders ?? 0} delay={180} duration={900} />{' '}
          <span className="text-[12px] font-normal text-gray-400">{pendingOrders === 1 ? 'pedido' : 'pedidos'}</span>
        </span>
        <span className={sub}>
          {pendingOrders == null
            ? ''
            : pendingOrders === 0
              ? 'Todo entregado'
              : partialOrders > 0
                ? `${formatCount(partialOrders)} con entrega parcial`
                : 'Sin retirar'}
        </span>
      </div>
    </section>
  )
}

/**
 * Torta (anillo) de las tarjetas de Pedidos: cada segmento es una parte del total, en gris lo que falta.
 * Sin `total`, el total es la suma de los segmentos.
 */
function Donut({
  segments,
  total,
  label,
  size = 44,
  delay = 0,
}: {
  segments: { value: number; color: string; label: string }[]
  total?: number
  label: string
  size?: number
  /** ms antes de dibujarse, para acompañar la entrada escalonada de las tarjetas. */
  delay?: number
}) {
  const maskId = `nb-ring-${useId().replace(/:/g, '')}`
  const stroke = 6
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const sum = total ?? segments.reduce((a, s) => a + s.value, 0)
  // Un hueco chico entre segmentos para que se distingan (solo si hay más de uno con valor).
  const visible = segments.filter(s => s.value > 0)
  const gap = visible.length > 1 ? 2 : 0
  let offset = 0
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="shrink-0 -rotate-90"
      role="img"
      aria-label={label}
    >
      <title>{segments.map(s => `${s.label}: ${s.value}`).join(' · ')}</title>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#F0F0EC" strokeWidth={stroke} />
      {/* Máscara que se dibuja en sentido horario: el anillo se completa al cargar. */}
      <mask id={maskId}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#fff"
          strokeWidth={stroke + 4}
          pathLength={1}
          className="nb-sweep"
          style={{ animationDelay: `${150 + delay}ms` }}
        />
      </mask>
      <g mask={`url(#${maskId})`}>
        {sum > 0 &&
          visible.map(s => {
            const len = Math.max((Math.min(s.value, sum) / sum) * c - gap, 0)
            const el = (
              <circle
                key={s.label}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={s.color}
                strokeWidth={stroke}
                strokeDasharray={`${len} ${c}`}
                strokeDashoffset={-offset}
                className="transition-[stroke-dasharray,stroke-dashoffset] duration-500 ease-out motion-reduce:transition-none"
              />
            )
            offset += len + gap
            return el
          })}
      </g>
    </svg>
  )
}
