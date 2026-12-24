'use client'

import { BarChart3, Eye, EyeOff, Play, RotateCw, Table2 } from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'

import { AnimatedCount, AnimatedMoney, DeltaBadge, Money, deltaPct, formatCount } from '@/components/organizer/dashboard/AnimatedNumber'
import {
  FilterChip,
  LivePanel,
  PAYMENT_CONFIG,
  PaymentMethodsPanel,
  StatusPanel,
  TopProductsPanel,
} from '@/components/organizer/dashboard/Panels'
import { DashboardSkeleton } from '@/components/organizer/dashboard/DashboardSkeleton'
import {
  PeriodPicker,
  daysAgo,
  formatDay,
  isoLocal,
  rangeForPreset,
  type Preset,
} from '@/components/organizer/dashboard/PeriodPicker'
import { ComparePicker } from '@/components/organizer/dashboard/ComparePicker'
import { SalesChart, pointValue, type ChartMetric } from '@/components/organizer/dashboard/SalesChart'
import { Sparkline } from '@/components/organizer/dashboard/Sparkline'
import { AR_TIME_ZONE, formatArTime, parseApiDate } from '@/lib/dateTime'
import type {
  CompareOption,
  DashboardPaymentKey,
  DashboardRange,
  DashboardSeriesPoint,
  DashboardSummary,
  DashboardTickets,
} from '@/lib/organizerWorkspace'
import { fetchDashboardCompareOptions, fetchEventDashboard } from '@/lib/organizerWorkspace'
import { usePageTitleClass } from '@/components/organizer/PageTitleContext'

const HIDE_AMOUNTS_KEY = 'nubapay_hide_amounts'

const METRIC_TABS: { key: ChartMetric; label: string }[] = [
  { key: 'revenue', label: 'Recaudado' },
  { key: 'orders', label: 'Pedidos' },
  // "Ticket" se confunde con la entrada: el promedio de cada pedido es el gasto por pedido.
  { key: 'avg', label: 'Gasto por pedido' },
]

/** Estado del panel que viaja en la URL, así un filtro se puede compartir o recargar. */
type UrlState = {
  preset: Preset
  customFrom: string
  customTo: string
  payment: DashboardPaymentKey | null
  product: string | null
  /** `''` = evento anterior, `none` = sin comparar, o el id de un evento. */
  compare: string
}

function readUrlState(): Partial<UrlState> {
  if (typeof window === 'undefined') return {}
  const q = new URLSearchParams(window.location.search)
  const out: Partial<UrlState> = {}
  const periodo = q.get('periodo')
  if (periodo && ['all', 'today', '7', '30', 'custom'].includes(periodo)) out.preset = periodo as Preset
  const desde = q.get('desde')
  const hasta = q.get('hasta')
  if (desde && hasta && /^\d{4}-\d{2}-\d{2}$/.test(desde) && /^\d{4}-\d{2}-\d{2}$/.test(hasta)) {
    out.customFrom = desde
    out.customTo = hasta
  }
  const pago = q.get('pago')
  if (pago && PAYMENT_CONFIG.some(p => p.key === pago)) out.payment = pago as DashboardPaymentKey
  const producto = q.get('producto')
  if (producto) out.product = producto
  const vs = q.get('vs')
  if (vs === 'ninguno') out.compare = 'none'
  else if (vs && /^[0-9a-f-]{36}$/i.test(vs)) out.compare = vs
  return out
}

function writeUrlState(s: UrlState) {
  if (typeof window === 'undefined') return
  const q = new URLSearchParams(window.location.search)
  for (const k of ['periodo', 'desde', 'hasta', 'pago', 'producto', 'vs']) q.delete(k)
  if (s.preset !== 'all') q.set('periodo', s.preset)
  if (s.preset === 'custom') {
    q.set('desde', s.customFrom)
    q.set('hasta', s.customTo)
  }
  if (s.payment) q.set('pago', s.payment)
  if (s.product) q.set('producto', s.product)
  if (s.compare) q.set('vs', s.compare === 'none' ? 'ninguno' : s.compare)
  const qs = q.toString()
  window.history.replaceState(window.history.state, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`)
}

function periodPhrase(preset: Preset, range: DashboardRange | null) {
  if (!range) return 'en todo el evento'
  if (preset === 'today') return 'hoy'
  if (preset === '7') return 'en los últimos 7 días'
  if (preset === '30') return 'en los últimos 30 días'
  return range.from === range.to ? `el ${formatDay(range.from)}` : `del ${formatDay(range.from)} al ${formatDay(range.to)}`
}

/** Frase de encabezado con el dato que importa, en lugar de un título genérico. */
function Headline({ summary, preset, range, hidden }: { summary: DashboardSummary; preset: Preset; range: DashboardRange | null; hidden: boolean }) {
  const versus = summary.comparison?.event?.name ? `${summary.comparison.event.name} a esta altura` : 'el período anterior'
  if (summary.order_count === 0) {
    return <>Todavía no hay ventas {periodPhrase(preset, range)}.</>
  }
  const pct = deltaPct(summary.total_revenue, summary.comparison?.total_revenue)
  return (
    <>
      Recaudaste <AnimatedMoney value={summary.total_revenue} hidden={hidden} duration={1000} className="tabular-nums" />{' '}
      {periodPhrase(preset, range)}
      {pct != null && Math.round(pct) !== 0 ? (
        <span className="text-gray-400">
          , {Math.abs(Math.round(pct))}% {pct > 0 ? 'más' : 'menos'} que {versus}.
        </span>
      ) : (
        '.'
      )}
    </>
  )
}

export function DashboardView({ eventId }: { eventId: string }) {
  const pageTitleClass = usePageTitleClass()
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [loadError, setLoadError] = useState('')
  const [loading, setLoading] = useState(true)
  const [fetching, setFetching] = useState(false)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)

  const [hydrated, setHydrated] = useState(false)
  const [preset, setPreset] = useState<Preset>('all')
  const [customFrom, setCustomFrom] = useState(() => daysAgo(6))
  const [customTo, setCustomTo] = useState(() => isoLocal(new Date()))
  // El rango se calcula al elegir el período (no en el render), así `new Date()` queda en los handlers.
  const [range, setRange] = useState<DashboardRange | null>(null)
  const [payment, setPayment] = useState<DashboardPaymentKey | null>(null)
  const [product, setProduct] = useState<string | null>(null)
  const [compare, setCompare] = useState('')
  const [compareOptions, setCompareOptions] = useState<{ events: CompareOption[]; default_id: string | null } | null>(null)

  const [metric, setMetric] = useState<ChartMetric>('revenue')
  const [chartView, setChartView] = useState<'chart' | 'table'>('chart')
  const [scrub, setScrub] = useState<number | null>(null)
  const [hidden, setHidden] = useState(false)
  // La barra de filtros lleva borde solo cuando quedó pegada arriba (si no, flota sin separarse del contenido).
  const [filtersStuck, setFiltersStuck] = useState(false)
  const stuckObserver = useRef<IntersectionObserver | null>(null)
  const filtersSentinel = useCallback((el: HTMLDivElement | null) => {
    stuckObserver.current?.disconnect()
    stuckObserver.current = null
    if (!el || typeof IntersectionObserver === 'undefined') return
    let root: HTMLElement | null = el.parentElement
    while (root && !/(auto|scroll)/.test(getComputedStyle(root).overflowY)) root = root.parentElement
    const io = new IntersectionObserver(([entry]) => setFiltersStuck(!entry.isIntersecting), { root })
    io.observe(el)
    stuckObserver.current = io
  }, [])

  // La URL y la preferencia de montos ocultos se leen al montar (no existen en el render del servidor).
  useEffect(() => {
    const s = readUrlState()
    const from = s.customFrom ?? customFrom
    const to = s.customTo ?? customTo
    const p = s.preset ?? 'all'
    queueMicrotask(() => {
      setPreset(p)
      setCustomFrom(from)
      setCustomTo(to)
      setRange(rangeForPreset(p, from, to))
      setPayment(s.payment ?? null)
      setProduct(s.product ?? null)
      setCompare(s.compare ?? '')
      try {
        setHidden(window.localStorage.getItem(HIDE_AMOUNTS_KEY) === '1')
      } catch {
        /* almacenamiento bloqueado: se muestran los montos */
      }
      setHydrated(true)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al montar
  }, [])

  useEffect(() => {
    if (!hydrated) return
    writeUrlState({ preset, customFrom, customTo, payment, product, compare })
  }, [hydrated, preset, customFrom, customTo, payment, product, compare])

  // Eventos para el selector "Comparar con" (una vez por evento).
  useEffect(() => {
    let cancelled = false
    void fetchDashboardCompareOptions(eventId).then(r => {
      if (!cancelled && r.ok) setCompareOptions(r.data)
    })
    return () => {
      cancelled = true
    }
  }, [eventId])

  const choosePreset = useCallback(
    (p: Exclude<Preset, 'custom'>) => {
      setPreset(p)
      setRange(rangeForPreset(p, customFrom, customTo))
    },
    [customFrom, customTo],
  )

  const chooseCustom = (from: string, to: string) => {
    setPreset('custom')
    setCustomFrom(from)
    setCustomTo(to)
    setRange(rangeForPreset('custom', from, to))
  }

  const toggleHidden = () => {
    setHidden(h => {
      try {
        window.localStorage.setItem(HIDE_AMOUNTS_KEY, h ? '0' : '1')
      } catch {
        /* sin almacenamiento: vale solo para esta visita */
      }
      return !h
    })
  }

  const rangeFrom = range ? range.from : ''
  const rangeTo = range ? range.to : ''

  const load = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoadError('')
        setFetching(true)
      }
      const res = await fetchEventDashboard(eventId, rangeFrom && rangeTo ? { from: rangeFrom, to: rangeTo } : null, {
        payment,
        product,
        compare,
      })
      if (!res.ok) {
        if (!silent) {
          setLoadError(res.error)
          setSummary(null)
        }
      } else {
        setSummary(res.data)
        setLastUpdated(new Date())
      }
      setFetching(false)
      setLoading(false)
    },
    [eventId, rangeFrom, rangeTo, payment, product, compare],
  )

  useEffect(() => {
    if (!hydrated) return
    const id = window.requestAnimationFrame(() => void load())
    return () => window.cancelAnimationFrame(id)
  }, [hydrated, load])

  useEffect(() => {
    if (!hydrated) return
    // Con la pestaña oculta no se refresca (cada carga recorre todos los pedidos del evento);
    // al volver se trae lo último.
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') void load(true)
    }, 30_000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load(true)
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [hydrated, load])

  if (loading) return <DashboardSkeleton pageTitleClass={pageTitleClass} />

  if (loadError || !summary) {
    return (
      <div className="mx-auto max-w-[1180px] space-y-4">
        <h1 className="text-2xl font-medium tracking-tight text-gray-900">Dashboard del evento</h1>
        <div className="rounded-2xl border border-red-100 bg-red-50/60 p-5 text-sm text-red-700">{loadError || 'Sin datos'}</div>
        <button
          type="button"
          onClick={() => {
            setLoading(true)
            void load()
          }}
          className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-900 transition-colors hover:bg-gray-50"
        >
          Reintentar
        </button>
      </div>
    )
  }

  const points: DashboardSeriesPoint[] =
    summary.series?.points ?? (summary.hourly ?? []).map(h => ({ label: h.hour, revenue: h.revenue }))
  const chartIsDaily = summary.series?.kind === 'daily'
  // Con período: el anterior de igual duración. Sin período: el evento anterior, a la misma hora desde que abrió.
  // Una comparación toda en cero se dibujaría encima del eje: en vez de la línea, se avisa en el subtítulo.
  const comparisonHasData = Boolean(summary.comparison) && points.some(p => p.prev_revenue != null)
  const hasComparison = comparisonHasData && points.some(p => (p.prev_revenue ?? 0) > 0 || (p.prev_orders ?? 0) > 0)
  const phase = summary.range ? null : summary.timeline?.phase ?? null
  const pastPoints = points.filter(p => !p.future)
  const chartSubtitle = summary.range
    ? 'Período elegido'
    : phase === 'presale'
      ? `Preventa · últimos ${points.length} días`
      : phase === 'live'
        ? `Desde que abrió, a las ${formatEventHour(summary.timeline?.starts_at)}`
        : phase === 'ended'
          ? points.length >= 24
            ? 'Últimas 24 horas del evento'
            : 'La noche del evento, hora por hora'
          : 'Últimas 8 horas'
  const comparisonLabel = summary.range
    ? 'el período anterior'
    : summary.comparison?.event
      ? `${summary.comparison.event.name} a la misma altura`
      : 'el evento anterior'
  const emptyChartLabel = summary.range
    ? 'No hubo ventas en este período'
    : phase === 'presale'
      ? 'Todavía no hubo ventas en la preventa'
      : phase === 'live'
        ? 'Todavía no entró ningún pedido esta noche'
        : phase === 'ended'
          ? 'No hubo ventas durante el evento'
          : 'Todavía no hubo ventas en estas 8 horas'
  const comparison = summary.comparison
  const avgTicket = summary.avg_ticket ?? (summary.order_count ? summary.total_revenue / summary.order_count : 0)

  const totals: Record<ChartMetric, { value: number; prev?: number }> = {
    revenue: { value: summary.total_revenue, prev: comparison?.total_revenue },
    orders: { value: summary.order_count, prev: comparison?.order_count },
    avg: { value: avgTicket, prev: comparison?.avg_ticket },
  }

  // Una franja que todavía no llegó no tiene valor propio: la tarjeta sigue mostrando el total.
  const scrubPoint = scrub != null && !points[scrub]?.future ? points[scrub] : null
  const paymentLabel = PAYMENT_CONFIG.find(p => p.key === payment)?.label

  return (
    <div className={`@container mx-auto max-w-[1180px] transition-opacity duration-300 ${fetching ? 'opacity-70' : ''}`}>
      <style>{`
        @keyframes nb-rise { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
        @keyframes nb-pop { from { opacity: 0; transform: translateY(-4px) scale(0.98); } to { opacity: 1; transform: none; } }
        @keyframes nb-grow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
        .nb-rise { animation: nb-rise 420ms cubic-bezier(0.22,1,0.36,1) both; }
        .nb-pop { animation: nb-pop 160ms ease-out both; transform-origin: top left; }
        .nb-grow, .nb-bar { transform-origin: left; animation: nb-grow 700ms cubic-bezier(0.22,1,0.36,1) both; transition: width 500ms cubic-bezier(0.22,1,0.36,1); }
        /* Entrada escalonada: tarjetas y paneles aparecen uno detrás de otro. */
        .nb-stagger > :nth-child(1), .nb-stagger > :nth-child(1) .nb-rise { animation-delay: 0ms; }
        .nb-stagger > :nth-child(2), .nb-stagger > :nth-child(2) .nb-rise { animation-delay: 60ms; }
        .nb-stagger > :nth-child(3), .nb-stagger > :nth-child(3) .nb-rise { animation-delay: 120ms; }
        .nb-stagger > :nth-child(4), .nb-stagger > :nth-child(4) .nb-rise { animation-delay: 180ms; }
        /* Mini curvas: la línea se dibuja, después el área y el último punto. */
        @keyframes nb-spark-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
        @keyframes nb-spark-fade { from { opacity: 0; } to { opacity: 0.06; } }
        @keyframes nb-dot { from { opacity: 0; transform: scale(0); } 60% { opacity: 1; transform: scale(1.35); } to { opacity: 1; transform: scale(1); } }
        .nb-spark-line { stroke-dasharray: 1; animation: nb-spark-draw 900ms cubic-bezier(0.65,0,0.35,1) both; }
        .nb-spark-area { opacity: 0.06; animation: nb-spark-fade 600ms ease-out both; }
        .nb-spark-dot { animation: nb-dot 420ms cubic-bezier(0.22,1,0.36,1) both; }
        /* Barras verticales (ritmo en vivo): crecen desde abajo, en ola. */
        @keyframes nb-col { from { transform: scaleY(0); } to { transform: scaleY(1); } }
        .nb-col { transform-origin: bottom; animation: nb-col 560ms cubic-bezier(0.22,1,0.36,1) both; }
        /* Dona: se dibuja en sentido horario desde arriba. */
        @keyframes nb-sweep { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
        .nb-sweep { stroke-dasharray: 1; animation: nb-sweep 1000ms cubic-bezier(0.65,0,0.35,1) 120ms both; }
        @media (prefers-reduced-motion: reduce) {
          .nb-rise, .nb-pop, .nb-grow, .nb-bar, .nb-spark-line, .nb-spark-area, .nb-spark-dot, .nb-col, .nb-sweep { animation: none; }
        }
      `}</style>

      {/* Encabezado */}
      <header className="mb-5 flex flex-col gap-3 @3xl:flex-row @3xl:items-start @3xl:justify-between @3xl:gap-6">
        <div className="min-w-0">
          <p className={`mb-1.5 text-[12px] font-medium text-gray-400 ${pageTitleClass}`}>Dashboard</p>
          <h1 className="max-w-[720px] text-balance text-[22px] font-medium leading-snug tracking-tight text-gray-900 md:text-[26px]">
            <Headline summary={summary} preset={preset} range={range} hidden={hidden} />
          </h1>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 @3xl:pt-0.5">
          {/* El cierre animado, cuando el evento ya terminó */}
          {summary.timeline?.phase === 'ended' && (
            <Link
              href={`/eventos/${eventId}/cierre`}
              className="mr-1 inline-flex h-9 items-center gap-2 rounded-xl bg-gray-900 px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-gray-800"
            >
              <Play size={14} strokeWidth={1.75} aria-hidden />
              Ver el cierre
            </Link>
          )}
          {lastUpdated && (
            <span className="mr-1 text-[12px] tabular-nums text-gray-400">
              Actualizado {lastUpdated.toLocaleTimeString('es-AR', { timeZone: AR_TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}
            </span>
          )}
          <button
            type="button"
            onClick={() => void load()}
            aria-label="Actualizar"
            title="Actualizar"
            className="rounded-xl p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900"
          >
            <RotateCw size={16} strokeWidth={1.75} className={fetching ? 'animate-spin' : ''} aria-hidden />
          </button>
          <button
            type="button"
            onClick={toggleHidden}
            aria-pressed={hidden}
            aria-label={hidden ? 'Mostrar montos' : 'Ocultar montos'}
            title={hidden ? 'Mostrar montos' : 'Ocultar montos'}
            className="rounded-xl p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900"
          >
            {hidden ? <EyeOff size={16} strokeWidth={1.75} aria-hidden /> : <Eye size={16} strokeWidth={1.75} aria-hidden />}
          </button>
        </div>
      </header>

      {/* Barra de filtros: queda fija arriba al hacer scroll (Dub). */}
      <div ref={filtersSentinel} aria-hidden className="h-px" />
      <div
        className={`sticky top-0 z-20 -mx-4 mb-4 flex flex-wrap items-center gap-2 border-b bg-white px-4 py-2.5 transition-[border-color,box-shadow] duration-200 md:-mx-6 md:px-6 ${
          filtersStuck ? 'border-line shadow-[0_6px_16px_-12px_rgba(16,24,40,0.18)]' : 'border-transparent'
        }`}
      >
        <PeriodPicker
          preset={preset}
          range={range}
          customFrom={customFrom}
          customTo={customTo}
          onPreset={choosePreset}
          onCustom={chooseCustom}
        />
        {/* Con rango se compara con el período anterior; sin rango, con otro evento del organizador (elegible). */}
        {comparison?.range ? (
          <span className="text-[12px] text-gray-400">
            vs. {formatDay(comparison.range.from)} – {formatDay(comparison.range.to)}
          </span>
        ) : !range && compareOptions && (compareOptions.events.length > 0 || compare === 'none') ? (
          <ComparePicker
            value={compare}
            options={compareOptions.events}
            defaultId={compareOptions.default_id}
            currentName={comparison?.event?.name ?? null}
            onChange={setCompare}
          />
        ) : comparison?.event ? (
          <span className="text-[12px] text-gray-400">vs. {comparison.event.name}</span>
        ) : null}
        {paymentLabel && <FilterChip label="Pago" value={paymentLabel} onClear={() => setPayment(null)} />}
        {product && <FilterChip label="Producto" value={product} onClear={() => setProduct(null)} />}
      </div>

      {/* Tarjetas de métricas con su tendencia: la elegida maneja el gráfico de abajo. */}
      {/* Angosto: carrusel horizontal (cada tarjeta entera, con su tendencia). Medio: 2 × 2. Ancho: 4 en fila. */}
      <div
        role="tablist"
        aria-label="Métrica del gráfico"
        className="nb-stagger -mx-4 -my-1 mb-2 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 py-1 [scrollbar-width:none] @xl:mx-0 @xl:mb-3 @xl:grid @xl:grid-cols-2 @xl:overflow-visible @xl:px-0 @5xl:grid-cols-4 [&::-webkit-scrollbar]:hidden"
      >
        {METRIC_TABS.map((tab, i) => {
          const active = metric === tab.key
          const t = totals[tab.key]
          // Mientras se recorre el gráfico, la tarjeta activa muestra el valor de ese punto (Mercury).
          const showScrub = active && scrubPoint != null
          const value = showScrub ? pointValue(scrubPoint, tab.key) : t.value
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setMetric(tab.key)}
              className="nb-rise flex w-[78%] min-w-0 max-w-[300px] shrink-0 snap-start flex-col rounded-2xl border border-line bg-white px-5 py-4 text-left shadow-card outline-none @xl:w-auto @xl:max-w-none transition-colors hover:border-gray-300 focus-visible:ring-2 focus-visible:ring-gray-900/10"
            >
              <span className="flex min-h-5 items-center justify-between gap-2">
                <span className={`truncate text-[12.5px] ${active ? 'text-gray-900' : 'text-gray-500'}`}>{tab.label}</span>
                {showScrub ? (
                  <span className="shrink-0 text-[11.5px] tabular-nums text-gray-400">{scrubPoint.label}</span>
                ) : (
                  <DeltaBadge pct={deltaPct(t.value, t.prev)} />
                )}
              </span>
              <span className="mt-2.5 flex items-end justify-between gap-3">
                <span className="whitespace-nowrap text-[26px] font-medium leading-none tracking-tight tabular-nums text-gray-900">
                  {tab.key === 'orders' ? (
                    <AnimatedCount value={value} delay={i * 60} duration={900} />
                  ) : showScrub ? (
                    <Money value={tab.key === 'avg' ? Math.round(value) : value} hidden={hidden} />
                  ) : (
                    // El gasto por pedido va redondeado, como los otros montos de las tarjetas.
                    <AnimatedMoney value={tab.key === 'avg' ? Math.round(value) : value} hidden={hidden} delay={i * 60} duration={900} />
                  )}
                </span>
                <Sparkline values={pastPoints.map(p => pointValue(p, tab.key))} width={80} delay={150 + i * 60} />
              </span>
              <span className="mt-2 block h-4 text-[11.5px] tabular-nums text-gray-400">
                {t.prev != null && !showScrub && (
                  <>
                    antes{' '}
                    {tab.key === 'orders' ? (
                      formatCount(t.prev)
                    ) : (
                      <Money value={tab.key === 'avg' ? Math.round(t.prev) : t.prev} hidden={hidden} />
                    )}
                  </>
                )}
              </span>
            </button>
          )
        })}
        <div className="nb-rise flex w-[78%] min-w-0 max-w-[300px] shrink-0 snap-start flex-col rounded-2xl border border-line bg-white px-5 py-4 shadow-card @xl:w-auto @xl:max-w-none">
          <span className="flex min-h-5 items-center text-[12.5px] text-gray-500">Sin retirar</span>
          <span className="mt-2.5 flex items-end justify-between gap-3">
            <span className="whitespace-nowrap text-[26px] font-medium leading-none tracking-tight tabular-nums text-gray-900">
              <AnimatedCount value={summary.active_orders} delay={180} duration={900} />
            </span>
            <Sparkline values={pastPoints.flatMap(p => (p.pending != null ? [p.pending] : []))} width={80} delay={330} />
          </span>
          <span className="mt-2 block h-4 text-[11.5px] tabular-nums text-gray-400">
            {formatCount(summary.delivered_orders)} retirados
          </span>
        </div>
      </div>

      {summary.tickets && <TicketsStrip tickets={summary.tickets} hidden={hidden} />}

      <section className="nb-rise mb-4 rounded-2xl border border-line bg-white px-5 pb-4 pt-4 shadow-card">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[15px] font-medium text-gray-900">
              {METRIC_TABS.find(m => m.key === metric)?.label} {chartIsDaily ? 'por día' : 'por hora'}
            </h2>
            <p className="mt-0.5 text-[12.5px] text-gray-500">
              {chartSubtitle}
              {hasComparison && ` · la punteada es ${comparisonLabel}`}
              {comparisonHasData && !hasComparison &&
                ` · ${summary.range ? 'el período anterior' : summary.comparison?.event?.name ?? 'el evento anterior'} no vendió ${summary.range ? 'en esas fechas' : 'a esta altura'}`}
            </p>
          </div>
          <div className="inline-flex shrink-0 rounded-lg bg-gray-100 p-0.5" role="group" aria-label="Vista del gráfico">
            {(
              [
                { v: 'chart', label: 'Gráfico', Icon: BarChart3 },
                { v: 'table', label: 'Tabla', Icon: Table2 },
              ] as const
            ).map(({ v, label, Icon }) => (
              <button
                key={v}
                type="button"
                aria-pressed={chartView === v}
                aria-label={label}
                title={label}
                onClick={() => setChartView(v)}
                className={`rounded-md p-1.5 transition-colors ${
                  chartView === v ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-400 hover:text-gray-700'
                }`}
              >
                <Icon size={14} strokeWidth={1.75} aria-hidden />
              </button>
            ))}
          </div>
        </div>
        <SalesChart
          points={points}
          metric={metric}
          showComparison={hasComparison}
          hiddenAmounts={hidden}
          view={chartView}
          onScrub={setScrub}
          emptyLabel={emptyChartLabel}
          futureLabel={phase === 'live' ? 'Resta de la noche' : 'Todavía no llegó'}
          emptyHint={
            phase === 'ended'
              ? 'Las ventas fueron antes del evento. Elegí un período para verlas día por día.'
              : phase === 'presale'
                ? 'Cuando alguien compre antes del evento, lo vas a ver acá día por día.'
                : undefined
          }
        />
        {hasComparison && chartView === 'chart' && (
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-gray-500">
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-3 rounded-full bg-gray-900" aria-hidden />
              {summary.range ? 'Este período' : 'Este evento'}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 border-t-[1.5px] border-dashed border-gray-400" aria-hidden />
              {summary.range ? 'Período anterior' : summary.comparison?.event?.name ?? 'Evento anterior'}
            </span>
          </div>
        )}
      </section>

      <div className="nb-stagger grid grid-cols-1 gap-4 @4xl:grid-cols-3">
        <div className="min-w-0 @4xl:col-span-2">
          <PaymentMethodsPanel summary={summary} hidden={hidden} selected={payment} onSelect={setPayment} />
        </div>
        <LivePanel summary={summary} hidden={hidden} />
        <div className="min-w-0 @4xl:col-span-2">
          <TopProductsPanel summary={summary} hidden={hidden} selected={product} onSelect={setProduct} />
        </div>
        <StatusPanel summary={summary} />
      </div>
    </div>
  )
}

/** Hora argentina de inicio del evento ("21 h"), a partir de `starts_at`. */
function formatEventHour(startsAt: string | null | undefined): string {
  const d = startsAt ? parseApiDate(startsAt) : null
  if (!d || Number.isNaN(d.getTime())) return 'la apertura'
  const [hour, minute] = formatArTime(d).split(':')
  return minute === '00' ? `${Number(hour)} h` : `${Number(hour)}:${minute} h`
}

/** Entradas del evento: vendidas sobre el cupo, ingresos y cómo se reparte lo recaudado. Solo si las vende. */
function TicketsStrip({ tickets, hidden }: { tickets: DashboardTickets; hidden: boolean }) {
  const soldPct = tickets.capacity ? Math.min(Math.round((tickets.sold / tickets.capacity) * 100), 100) : null
  const inPct = tickets.sold ? Math.round((tickets.checked_in / tickets.sold) * 100) : null
  return (
    <section
      aria-label="Entradas"
      className="nb-rise mb-3 grid gap-x-8 gap-y-4 rounded-2xl border border-line bg-white px-5 py-4 shadow-card @2xl:grid-cols-3"
    >
      <div className="min-w-0">
        <p className="text-[12.5px] text-gray-500">Entradas vendidas</p>
        <p className="mt-1.5 text-[20px] font-medium leading-none tabular-nums text-gray-900">
          <AnimatedCount value={tickets.sold} />
          {tickets.capacity != null && (
            <span className="ml-1.5 text-[13px] font-normal text-gray-400">de {formatCount(tickets.capacity)}</span>
          )}
        </p>
        {soldPct != null && (
          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-gray-100" aria-hidden>
            <div className="nb-grow h-full rounded-full bg-gray-900" style={{ width: `${soldPct}%` }} />
          </div>
        )}
      </div>
      <div className="min-w-0">
        <p className="text-[12.5px] text-gray-500">Ingresaron</p>
        <p className="mt-1.5 text-[20px] font-medium leading-none tabular-nums text-gray-900">
          <AnimatedCount value={tickets.checked_in} />
          {inPct != null && <span className="ml-1.5 text-[13px] font-normal text-gray-400">{inPct}% de las vendidas</span>}
        </p>
      </div>
      <div className="min-w-0">
        <p className="text-[12.5px] text-gray-500">Recaudado</p>
        <p className="mt-1.5 text-[13.5px] leading-6 tabular-nums text-gray-700">
          Entradas <AnimatedMoney value={tickets.revenue} hidden={hidden} className="font-medium text-gray-900" />
          <span className="mx-1.5 text-gray-300">·</span>
          Consumos <AnimatedMoney value={tickets.consumption_revenue} hidden={hidden} className="font-medium text-gray-900" />
        </p>
      </div>
    </section>
  )
}
