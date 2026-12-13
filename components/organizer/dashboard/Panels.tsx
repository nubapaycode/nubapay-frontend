'use client'

import { ArrowUpRight, X } from 'lucide-react'
import { useId, useState } from 'react'

import { cn } from '@/lib/utils'
import type { DashboardPaymentKey, DashboardSummary } from '@/lib/organizerWorkspace'
import type { OrderStatus } from '@/types'

import { AnimatedCount, AnimatedMoney, formatCount } from './AnimatedNumber'

/**
 * Colores categóricos validados para daltonismo (slots 1–3 de la paleta de referencia):
 * cada método conserva su color aunque se filtre.
 */
export const PAYMENT_CONFIG: { key: DashboardPaymentKey; label: string; color: string }[] = [
  { key: 'mp', label: 'Mercado Pago', color: '#2a78d6' },
  { key: 'cash', label: 'Efectivo', color: '#eb6834' },
  { key: 'sipago', label: 'Sipago', color: '#8e5ad7' },
  { key: 'mobbex', label: 'Mobbex', color: '#c9a227' },
  { key: 'transfer', label: 'Transferencia', color: '#1baf7a' },
]

const STATUS_CONFIG: { key: OrderStatus; label: string; dot: string }[] = [
  { key: 'paid', label: 'Pagados, sin retirar', dot: 'bg-amber-400' },
  { key: 'partially_delivered', label: 'Entrega parcial', dot: 'bg-violet-400' },
  { key: 'delivered', label: 'Finalizados', dot: 'bg-emerald-500' },
  { key: 'cancelled', label: 'Cancelados', dot: 'bg-red-400' },
]

export function Panel({
  title,
  aside,
  className,
  children,
}: {
  title: string
  aside?: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  return (
    <section
      className={cn(
        '@container nb-rise flex h-full flex-col rounded-2xl border border-line bg-white p-5 shadow-card',
        className,
      )}
    >
      <header className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-[13px] font-medium text-gray-900">{title}</h2>
        {aside}
      </header>
      {children}
    </section>
  )
}

/** Fila de lista con la barra de proporción detrás del contenido (patrón de Dub / Plausible). */
function BarRow({
  pct,
  color,
  active,
  dimmed,
  onClick,
  title,
  children,
}: {
  pct: number
  color: string
  active?: boolean
  dimmed?: boolean
  onClick?: () => void
  title?: string
  children: React.ReactNode
}) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      title={title}
      aria-pressed={onClick ? active : undefined}
      className={cn(
        'group relative flex w-full items-center gap-3 overflow-hidden rounded-lg px-2.5 py-2 text-left transition-[opacity,background-color] duration-200',
        onClick && 'hover:bg-gray-50',
        active && 'ring-1 ring-gray-900/80',
        dimmed && 'opacity-45 hover:opacity-100',
      )}
    >
      <span
        aria-hidden
        className="nb-bar absolute inset-y-0.5 left-0 rounded-md"
        style={{ width: `${Math.max(pct, 0.5)}%`, backgroundColor: color }}
      />
      <span className="relative z-[1] flex min-w-0 flex-1 items-center gap-3">{children}</span>
    </Tag>
  )
}

/** Tramo de dona entre dos ángulos (radianes, 0 = arriba, sentido horario). */
function arcPath(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number) {
  const pt = (r: number, a: number) => [cx + r * Math.sin(a), cy - r * Math.cos(a)] as const
  const large = a1 - a0 > Math.PI ? 1 : 0
  const [x0, y0] = pt(r1, a0)
  const [x1, y1] = pt(r1, a1)
  const [x2, y2] = pt(r0, a1)
  const [x3, y3] = pt(r0, a0)
  return `M${x0},${y0} A${r1},${r1} 0 ${large} 1 ${x1},${y1} L${x2},${y2} A${r0},${r0} 0 ${large} 0 ${x3},${y3} Z`
}

const DONUT = 176
const R_OUT = 84
const R_IN = 58
/** Separación de 2px entre tramos, medida sobre el borde exterior. */
const GAP = 2 / R_OUT

function PaymentDonut({
  rows,
  total,
  focus,
  selected,
  hidden,
  orders,
  onHover,
  onSelect,
}: {
  rows: { key: DashboardPaymentKey; label: string; color: string; revenue: number; count: number }[]
  total: number
  focus: DashboardPaymentKey | null
  selected: DashboardPaymentKey | null
  hidden: boolean
  orders: number
  onHover: (k: DashboardPaymentKey | null) => void
  onSelect: (k: DashboardPaymentKey | null) => void
}) {
  const c = DONUT / 2
  const slices = rows.filter(r => r.revenue > 0)
  // Ángulo de inicio de cada tramo = suma de los anteriores.
  const arcs = slices.map((r, i) => {
    const before = slices.slice(0, i).reduce((acc, x) => acc + x.revenue, 0)
    const a0 = (before / total) * Math.PI * 2
    const span = (r.revenue / total) * Math.PI * 2
    return { ...r, a0, a1: a0 + span, span }
  })
  const focused = focus ? rows.find(r => r.key === focus) : null
  const pct = focused && total ? Math.round((focused.revenue / total) * 100) : null
  const maskId = `nb-donut-${useId().replace(/:/g, '')}`
  // La máscara solo sirve para la animación de entrada: al terminar se saca, porque el empalme del trazo
  // deja una ranura blanca arriba (se nota con un solo método al 100%).
  const [swept, setSwept] = useState(
    () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  )

  return (
    <div className="relative mx-auto shrink-0" style={{ width: DONUT, height: DONUT }}>
      <svg viewBox={`0 0 ${DONUT} ${DONUT}`} width={DONUT} height={DONUT} className="overflow-visible" role="img" aria-label="Recaudado por método de pago">
        <circle cx={c} cy={c} r={(R_OUT + R_IN) / 2} fill="none" stroke="#f3f4f6" strokeWidth={R_OUT - R_IN} />
        {/* Máscara que se dibuja en sentido horario desde arriba: los tramos aparecen en orden. */}
        {!swept && (
        <mask id={maskId}>
          <circle
            cx={c}
            cy={c}
            r={(R_OUT + R_IN) / 2 + 2}
            fill="none"
            stroke="#fff"
            strokeWidth={R_OUT - R_IN + 16}
            pathLength={1}
            transform={`rotate(-90 ${c} ${c})`}
            className="nb-sweep"
            onAnimationEnd={() => setSwept(true)}
          />
        </mask>
        )}
        <g mask={swept ? undefined : `url(#${maskId})`}>
        {arcs.length === 1 && (
          <circle
            cx={c}
            cy={c}
            r={(R_OUT + R_IN) / 2}
            fill="none"
            stroke={arcs[0].color}
            strokeWidth={R_OUT - R_IN}
            className="cursor-pointer"
            onMouseEnter={() => onHover(arcs[0].key)}
            onMouseLeave={() => onHover(null)}
            onClick={() => onSelect(selected === arcs[0].key ? null : arcs[0].key)}
          />
        )}
        {arcs.length > 1 &&
          arcs.map(a => {
            const pad = Math.min(GAP / 2, a.span / 4)
            const isFocus = focus === a.key
            const dim = focus != null && !isFocus
            return (
              <path
                key={a.key}
                d={arcPath(c, c, R_IN, isFocus ? R_OUT + 4 : R_OUT, a.a0 + pad, a.a1 - pad)}
                fill={a.color}
                opacity={dim ? 0.25 : 1}
                className="cursor-pointer transition-[opacity,d] duration-200"
                onMouseEnter={() => onHover(a.key)}
                onMouseLeave={() => onHover(null)}
                onClick={() => onSelect(selected === a.key ? null : a.key)}
              >
                <title>{`${a.label}: ${Math.round((a.revenue / total) * 100)}%`}</title>
              </path>
            )
          })}
        </g>
      </svg>
      {/* Centro: el total o el método que se está mirando. */}
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        {/* Un solo monto que se desliza entre el total y el método enfocado. */}
        <span className="max-w-[96px] truncate text-[11.5px] text-gray-500">{focused ? focused.label : 'Total'}</span>
        <AnimatedMoney
          value={focused ? focused.revenue : total}
          hidden={hidden}
          duration={focused ? 380 : 1000}
          className="mt-0.5 text-[17px] font-medium leading-tight tabular-nums text-gray-900"
        />
        <span className="mt-0.5 text-[11.5px] tabular-nums text-gray-400">
          {focused ? (
            <>
              {pct}% · {formatCount(focused.count)} ped.
            </>
          ) : (
            <>
              {formatCount(orders)} {orders === 1 ? 'pedido' : 'pedidos'}
            </>
          )}
        </span>
      </div>
    </div>
  )
}

export function PaymentMethodsPanel({
  summary,
  hidden,
  selected,
  onSelect,
}: {
  summary: DashboardSummary
  hidden: boolean
  selected: DashboardPaymentKey | null
  onSelect: (k: DashboardPaymentKey | null) => void
}) {
  const [hover, setHover] = useState<DashboardPaymentKey | null>(null)
  const rows = PAYMENT_CONFIG.map(cfg => ({
    ...cfg,
    ...(summary.payment_breakdown?.find(p => p.key === cfg.key) ?? { count: 0, revenue: 0 }),
  }))
    // Un medio sin pedidos ni recaudación no aporta nada: no se lista. El filtrado se queda para poder quitarlo.
    .filter(r => r.count > 0 || r.revenue > 0 || r.key === selected)
  const total = rows.reduce((a, r) => a + r.revenue, 0)
  const orders = rows.reduce((a, r) => a + r.count, 0)
  // Sin filtro por método, la diferencia con el total del evento son pedidos que no pasaron por ningún cobro.
  const uncharged = selected ? 0 : Math.max((summary.order_count ?? 0) - orders, 0)
  // Lo que se resalta: el que está bajo el mouse; si no, el filtro activo.
  const focus = hover ?? selected

  return (
    <Panel title="Métodos de pago" aside={<span className="text-[11px] text-gray-400">Tocá uno para filtrar</span>}>
      {rows.length === 0 ? (
        <div className="flex flex-col items-center gap-4 py-2 @xl:flex-row @xl:gap-8">
          <PaymentDonut rows={[]} total={0} focus={null} selected={null} hidden={hidden} orders={0} onHover={() => {}} onSelect={() => {}} />
          <p className="text-[13px] text-gray-400">Todavía no hay cobros.</p>
        </div>
      ) : (
        <div className="flex flex-1 flex-col items-center gap-5 @xl:flex-row @xl:justify-center @xl:gap-10">
          <PaymentDonut
            rows={rows}
            total={total}
            focus={focus}
            selected={selected}
            hidden={hidden}
            orders={summary.order_count ?? orders}
            onHover={setHover}
            onSelect={onSelect}
          />
          <div className="w-full min-w-0 flex-1 @xl:max-w-[460px]">
          <ul className="flex flex-col gap-0.5" onMouseLeave={() => setHover(null)}>
            {rows.map(r => {
              const pct = total ? (r.revenue / total) * 100 : 0
              const active = selected === r.key
              const dim = focus != null && focus !== r.key
              return (
                <li key={r.key}>
                  <button
                    type="button"
                    onClick={() => onSelect(active ? null : r.key)}
                    onMouseEnter={() => setHover(r.key)}
                    onFocus={() => setHover(r.key)}
                    onBlur={() => setHover(null)}
                    aria-pressed={active}
                    title={active ? 'Quitar filtro' : `Filtrar por ${r.label}`}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-[opacity,background-color] duration-200 hover:bg-gray-50',
                      active && 'bg-gray-50 ring-1 ring-gray-900/80',
                      dim && 'opacity-45',
                    )}
                  >
                    <span className="size-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: r.color }} aria-hidden />
                    <span className="min-w-0 flex-1 truncate text-[13px] text-gray-700">{r.label}</span>
                    <span className="whitespace-nowrap text-[12px] tabular-nums text-gray-400">
                      <AnimatedCount value={r.count} suffix=" ped." />
                    </span>
                    <AnimatedCount value={Math.round(pct)} suffix="%" className="w-10 text-right text-[12px] tabular-nums text-gray-500" />
                    <AnimatedMoney value={r.revenue} hidden={hidden} className="w-24 text-right text-[13px] font-medium tabular-nums text-gray-900" />
                  </button>
                </li>
              )
            })}
          </ul>
          {/* Pedidos sin cobro (cortesías, montos en cero): cuentan en el total pero no tienen método. */}
          {uncharged > 0 && (
            <p className="mt-2 px-2.5 text-[11.5px] text-gray-400">
              {formatCount(uncharged)} {uncharged === 1 ? 'pedido sin cobro registrado' : 'pedidos sin cobro registrado'}
            </p>
          )}
          </div>
        </div>
      )}
    </Panel>
  )
}

const TOP_VISIBLE = 5

export function TopProductsPanel({
  summary,
  hidden,
  selected,
  onSelect,
}: {
  summary: DashboardSummary
  hidden: boolean
  selected: string | null
  onSelect: (name: string | null) => void
}) {
  const [expanded, setExpanded] = useState(false)
  const products = summary.top_products ?? []
  const maxQty = products[0]?.quantity || 1
  const visible = expanded ? products : products.slice(0, TOP_VISIBLE)
  const canExpand = products.length > TOP_VISIBLE

  return (
    <Panel
      title={selected ? 'Se compra junto con…' : 'Más vendidos'}
      aside={<span className="text-[11px] text-gray-400">por unidades</span>}
    >
      {products.length === 0 ? (
        <div className="flex flex-col items-center py-8 text-center">
          <div className="mb-3 flex size-10 items-center justify-center rounded-2xl bg-gray-50">
            <ArrowUpRight size={18} strokeWidth={1.5} className="text-gray-400" aria-hidden />
          </div>
          <p className="text-sm font-medium text-gray-900">Sin ventas aún</p>
          <p className="mt-1 text-xs text-gray-400">Los más vendidos aparecerán acá</p>
        </div>
      ) : (
        <div>
          <ol className="flex flex-col gap-1">
            {visible.map((p, i) => (
              <li key={p.name}>
                <BarRow
                  pct={(p.quantity / maxQty) * 100}
                  color="#11182709"
                  active={selected === p.name}
                  onClick={() => onSelect(selected === p.name ? null : p.name)}
                  title={selected === p.name ? 'Quitar filtro' : `Filtrar por ${p.name}`}
                >
                  <span className="w-4 shrink-0 text-[11px] font-medium tabular-nums text-gray-300">{i + 1}</span>
                  {/* Angosto: las unidades van debajo del nombre, así el nombre no se corta. */}
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-[13px] font-medium leading-snug text-gray-800 @md:truncate">{p.name}</span>
                    <AnimatedCount value={p.quantity} suffix=" u." className="block text-[11.5px] tabular-nums text-gray-400 @md:hidden" />
                  </span>
                  <AnimatedCount value={p.quantity} suffix=" u." className="hidden shrink-0 text-[12px] tabular-nums text-gray-400 @md:inline" />
                  <AnimatedMoney value={p.revenue} hidden={hidden} className="shrink-0 text-right text-[13px] font-medium tabular-nums text-gray-900 @md:w-24" />
                </BarRow>
              </li>
            ))}
          </ol>
          {canExpand && (
            <button
              type="button"
              onClick={() => setExpanded(e => !e)}
              aria-expanded={expanded}
              className="mt-2 w-full rounded-lg py-2 text-[12.5px] font-medium text-gray-500 transition-colors hover:bg-gray-50 hover:text-gray-900"
            >
              {expanded ? 'Ver menos' : `Ver los ${products.length}`}
            </button>
          )}
        </div>
      )}
    </Panel>
  )
}

export function StatusPanel({ summary }: { summary: DashboardSummary }) {
  // Los cancelados no cuentan en `order_count` (ni en lo recaudado), pero acá se listan: el total es la suma de las filas.
  const total = STATUS_CONFIG.reduce((acc, s) => acc + (summary.by_status?.[s.key] ?? 0), 0)
  return (
    <Panel title="Estado de los pedidos" aside={<span className="text-[11px] tabular-nums text-gray-400">{formatCount(total)} en total</span>}>
      <ul className="flex flex-col gap-3">
        {STATUS_CONFIG.map(s => {
          const count = summary.by_status?.[s.key] ?? 0
          const pct = total ? (count / total) * 100 : 0
          return (
            <li key={s.key}>
              <div className="mb-1.5 flex items-center gap-2">
                <span className={`size-2 shrink-0 rounded-full ${s.dot}`} aria-hidden />
                <span className="flex-1 text-[13px] text-gray-600">{s.label}</span>
                <AnimatedCount value={count} className="text-[13px] font-medium tabular-nums text-gray-900" />
                <AnimatedCount value={Math.round(pct)} suffix="%" className="w-9 text-right text-[11px] tabular-nums text-gray-400" />
              </div>
              <div className="ml-4 h-1 overflow-hidden rounded-full bg-gray-100">
                <div className={`nb-grow h-full rounded-full ${s.dot}`} style={{ width: `${pct}%` }} />
              </div>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}

/** Ritmo de los últimos 30 minutos: una barra por minuto, el último resaltado (Aqtos / Plausible). */
export function LivePanel({ summary, hidden }: { summary: DashboardSummary; hidden: boolean }) {
  const live = summary.live
  const perMinute = live?.per_minute ?? []
  const max = Math.max(...perMinute, 1)
  const last10 = perMinute.slice(-10).reduce((a, b) => a + b, 0)
  const quiet = perMinute.every(n => n === 0)

  return (
    <Panel title="Ritmo en vivo">
      <div className="mb-4 grid grid-cols-2 gap-3">
        <div>
          <p className="text-[11px] text-gray-400">Última hora</p>
          <p className="text-lg font-medium tabular-nums text-gray-900"><AnimatedCount value={live?.orders_last_hour ?? 0} /> <span className="text-[13px] font-normal text-gray-400">pedidos</span></p>
        </div>
        <div>
          <p className="text-[11px] text-gray-400">Recaudado última hora</p>
          <AnimatedMoney value={live?.revenue_last_hour ?? 0} hidden={hidden} className="block text-lg font-medium tabular-nums text-gray-900" />
        </div>
      </div>
      {/* Las barras ocupan el alto que sobra, así el panel no queda vacío al lado de uno más alto. */}
      <div className="relative flex min-h-14 flex-1 items-end gap-[3px]" role="img" aria-label={`${last10} pedidos en los últimos 10 minutos`}>
        {quiet && (
          <p className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-[12px] text-gray-400">
            Sin pedidos en los últimos 30 minutos
          </p>
        )}
        {(perMinute.length ? perMinute : Array.from({ length: 30 }, () => 0)).map((n, i, arr) => (
          <span
            key={i}
            title={`${n} pedido${n === 1 ? '' : 's'} hace ${arr.length - 1 - i} min`}
            className={cn('nb-col flex-1 rounded-[2px] transition-[height] duration-500', i === arr.length - 1 && !quiet ? 'bg-gray-900' : n ? 'bg-gray-300' : 'bg-gray-100')}
            style={{ height: `${Math.max((n / max) * 100, 6)}%`, animationDelay: `${120 + i * 14}ms` }}
          />
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[10px] text-gray-400">
        <span>hace 30 min</span>
        <span>ahora</span>
      </div>
    </Panel>
  )
}

export function FilterChip({ label, value, onClear }: { label: string; value: string; onClear: () => void }) {
  return (
    <span className="nb-pop inline-flex h-9 items-center gap-1 rounded-xl border border-gray-200 bg-white pl-3 pr-1 text-[13px] shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      <span className="text-gray-400">{label}</span>
      <span className="max-w-[160px] truncate font-medium text-gray-900">{value}</span>
      <button
        type="button"
        onClick={onClear}
        aria-label={`Quitar filtro ${label} ${value}`}
        className="ml-0.5 rounded-lg p-1 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900"
      >
        <X size={13} strokeWidth={2} aria-hidden />
      </button>
    </span>
  )
}
