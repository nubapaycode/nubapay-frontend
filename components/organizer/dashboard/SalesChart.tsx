'use client'

import { useCallback, useRef, useState } from 'react'

import type { DashboardSeriesPoint } from '@/lib/organizerWorkspace'

import { Money, deltaPct, formatCount } from './AnimatedNumber'
import { smoothPath } from './chartPath'

export type ChartMetric = 'revenue' | 'orders' | 'avg'

export function pointValue(p: DashboardSeriesPoint, metric: ChartMetric, prev = false): number {
  const revenue = prev ? p.prev_revenue ?? 0 : p.revenue
  const orders = prev ? p.prev_orders ?? 0 : p.orders ?? 0
  if (metric === 'revenue') return revenue
  if (metric === 'orders') return orders
  return orders ? revenue / orders : 0
}

const H = 250
const PAD = { top: 12, right: 8, bottom: 26, left: 52 }

const COMPACT = new Intl.NumberFormat('es-AR', { notation: 'compact', maximumFractionDigits: 1 })

/** Tope "lindo" del eje (1, 2, 2.5, 5 × 10^n) para que las líneas de guía caigan en números redondos. */
function niceMax(v: number) {
  if (v <= 0) return 1
  const exp = 10 ** Math.floor(Math.log10(v))
  const f = v / exp
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10
  return nice * exp
}

function formatValue(v: number, metric: ChartMetric, hidden: boolean) {
  if (metric === 'orders') return formatCount(Math.round(v))
  return <Money value={metric === 'avg' ? Math.round(v) : v} hidden={hidden} />
}

export function SalesChart({
  points,
  metric,
  showComparison,
  hiddenAmounts,
  view,
  onScrub,
  emptyLabel = 'Todavía no hubo ventas en este período',
  futureLabel = 'Resta de la noche',
  emptyHint = 'Cuando entre un pedido, el gráfico se arma solo. Probá con otro período para ver ventas anteriores.',
}: {
  points: DashboardSeriesPoint[]
  metric: ChartMetric
  showComparison: boolean
  hiddenAmounts: boolean
  view: 'chart' | 'table'
  onScrub?: (index: number | null) => void
  /** Texto cuando no hay ninguna venta en la serie (en vez de una línea plana en $0). */
  emptyLabel?: string
  /** Rótulo de la zona de franjas que todavía no llegaron (`future`). */
  futureLabel?: string
  /** Bajada del estado vacío. */
  emptyHint?: string
}) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(640)
  const [hover, setHover] = useState<number | null>(null)

  // Ref con callback: el gráfico aparece recién cuando hay ventas (o al volver de la tabla), y ahí hay que medirlo.
  const observerRef = useRef<ResizeObserver | null>(null)
  const setWrap = useCallback((el: HTMLDivElement | null) => {
    wrapRef.current = el
    observerRef.current?.disconnect()
    observerRef.current = null
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(entries => {
      const w = entries[0]?.contentRect.width
      if (w) setWidth(w)
    })
    ro.observe(el)
    observerRef.current = ro
  }, [])

  const safePoints: DashboardSeriesPoint[] = points.length
    ? points
    : Array.from({ length: 8 }, (_, i) => ({ label: `${i}h`, revenue: 0, orders: 0 }))
  const values = safePoints.map(p => pointValue(p, metric))
  const prevValues = showComparison ? safePoints.map(p => pointValue(p, metric, true)) : []
  const maxY = niceMax(Math.max(...values, ...prevValues, 0))

  const innerW = Math.max(width - PAD.left - PAD.right, 10)
  const innerH = H - PAD.top - PAD.bottom
  const x = (i: number) => PAD.left + (i / Math.max(safePoints.length - 1, 1)) * innerW
  const y = (v: number) => PAD.top + (1 - v / maxY) * innerH

  const linePath = (vals: number[]) => smoothPath(vals.map((v, i) => [x(i), y(v)] as const))
  // Las franjas que todavía no llegaron (el resto de la noche) no tienen línea propia: solo la comparación.
  const firstFuture = safePoints.findIndex(p => p.future)
  const pastCount = firstFuture < 0 ? safePoints.length : Math.max(firstFuture, 1)
  const pastValues = values.slice(0, pastCount)
  const mainPath = linePath(pastValues)
  const areaPath = `${mainPath} L ${x(pastCount - 1)} ${PAD.top + innerH} L ${x(0)} ${PAD.top + innerH} Z`

  // Clave que reinicia la animación de trazado cuando cambian los datos o la métrica.
  const drawKey = `${metric}-${values.join(',')}`

  const setHoverIndex = (i: number | null) => {
    setHover(i)
    onScrub?.(i)
  }

  const indexFromClientX = (clientX: number) => {
    const rect = wrapRef.current?.getBoundingClientRect()
    if (!rect) return null
    const rel = clientX - rect.left - PAD.left
    const i = Math.round((rel / innerW) * (safePoints.length - 1))
    return Math.min(Math.max(i, 0), safePoints.length - 1)
  }

  const ticks = [0, maxY / 2, maxY]
  const labelStep = Math.ceil(safePoints.length / Math.max(Math.floor(innerW / 64), 2))

  if (view === 'table') {
    return (
      <div className="max-h-[260px] overflow-y-auto">
        <table className="w-full text-[13px]">
          <thead className="sticky top-0 bg-white text-left text-[11px] text-gray-400">
            <tr>
              <th className="py-2 font-medium">Período</th>
              <th className="py-2 text-right font-medium">Actual</th>
              {showComparison && <th className="py-2 text-right font-medium">Anterior</th>}
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {safePoints.map((p, i) => (
              <tr key={`${p.label}-${i}`} className="border-t border-gray-100">
                <td className="py-2 text-gray-500">{p.label}</td>
                <td className="py-2 text-right font-medium text-gray-900">{formatValue(values[i], metric, hiddenAmounts)}</td>
                {showComparison && (
                  <td className="py-2 text-right text-gray-400">{formatValue(prevValues[i], metric, hiddenAmounts)}</td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }

  const isEmpty = pastValues.every(v => v === 0) && prevValues.every(v => v === 0)
  if (isEmpty) {
    return (
      <div className="flex items-center gap-8 rounded-xl" style={{ height: H }}>
        <div className="max-w-[320px]">
          <p className="text-[15px] font-medium text-gray-900">{emptyLabel}</p>
          <p className="mt-1 text-[13px] leading-relaxed text-gray-500">{emptyHint}</p>
        </div>
        <svg viewBox="0 0 520 120" className="hidden h-[120px] flex-1 sm:block" preserveAspectRatio="none" aria-hidden>
          {[18, 30, 22, 46, 38, 60, 52, 70].map((h, i) => (
            <rect key={i} x={12 + i * 64} y={110 - h} width={30} height={h} rx={5} fill="#F2F2EF" />
          ))}
          <line x1={0} x2={520} y1={110.5} y2={110.5} stroke="#E6E6E1" />
        </svg>
      </div>
    )
  }

  const hp = hover != null ? safePoints[hover] : null
  const hoverFuture = hover != null && hover >= pastCount
  const hoverDelta = hover != null && showComparison && !hoverFuture ? deltaPct(values[hover], prevValues[hover]) : null
  // El tooltip va al costado de la línea de cruce (no encima del cursor) y se da vuelta cerca del borde.
  const tooltipLeft = hover != null ? (x(hover) + 204 > width ? x(hover) - 204 : x(hover) + 14) : 0

  return (
    <div
      ref={setWrap}
      className="relative select-none outline-none focus-visible:ring-2 focus-visible:ring-gray-900/10 rounded-lg"
      tabIndex={0}
      role="img"
      aria-label="Gráfico de ventas. Usá las flechas para recorrer los puntos."
      onPointerMove={e => setHoverIndex(indexFromClientX(e.clientX))}
      onPointerLeave={() => setHoverIndex(null)}
      onBlur={() => setHoverIndex(null)}
      onKeyDown={e => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
        e.preventDefault()
        const cur = hover ?? (e.key === 'ArrowLeft' ? safePoints.length : -1)
        const next = Math.min(Math.max(cur + (e.key === 'ArrowRight' ? 1 : -1), 0), safePoints.length - 1)
        setHoverIndex(next)
      }}
    >
      <style>{`
        @keyframes nb-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
        @keyframes nb-fade { from { opacity: 0; } to { opacity: 1; } }
        .nb-draw { stroke-dasharray: 1; animation: nb-draw 900ms cubic-bezier(0.4,0,0.2,1) both; }
        .nb-area { animation: nb-fade 700ms 250ms ease-out both; }
        @media (prefers-reduced-motion: reduce) { .nb-draw, .nb-area { animation: none; } }
      `}</style>
      <svg width={width} height={H} className="block w-full overflow-visible" aria-hidden>
        <defs>
          <linearGradient id="nb-sales-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0A0A0F" stopOpacity="0.10" />
            <stop offset="100%" stopColor="#0A0A0F" stopOpacity="0" />
          </linearGradient>
        </defs>

        {ticks.map(t => (
          <g key={t}>
            <line
              x1={PAD.left}
              x2={width - PAD.right}
              y1={y(t)}
              y2={y(t)}
              stroke={t === 0 ? '#E6E6E1' : '#F0F0EC'}
              strokeDasharray={t === 0 ? undefined : '3 4'}
            />
            <text x={PAD.left - 10} y={y(t) + 3.5} textAnchor="end" className="fill-gray-400 text-[10px] tabular-nums">
              {hiddenAmounts && metric !== 'orders' ? '•••' : metric === 'orders' ? formatCount(t) : `$${COMPACT.format(t)}`}
            </text>
          </g>
        ))}

        {safePoints.map((p, i) => {
          const last = safePoints.length - 1
          // El último rótulo siempre va; el anterior se salta si quedaría encimado.
          const show = i === last || (i % labelStep === 0 && last - i >= labelStep * 0.6)
          return show ? (
            <text
              key={`${p.label}-${i}`}
              x={x(i)}
              y={H - 6}
              textAnchor={i === 0 ? 'start' : i === safePoints.length - 1 ? 'end' : 'middle'}
              className={`text-[10px] tabular-nums ${hover === i ? 'fill-gray-900' : 'fill-gray-400'}`}
            >
              {p.label}
            </text>
          ) : null
        })}

        {pastCount < safePoints.length && (
          <g>
            <rect
              x={x(pastCount - 1)}
              y={PAD.top}
              width={Math.max(width - PAD.right - x(pastCount - 1), 0)}
              height={innerH}
              fill="#FAFAF8"
            />
            {/* El rótulo va solo si entra en la franja (en celular suele quedar una sola hora). */}
            {width - PAD.right - x(pastCount - 1) >= futureLabel.length * 6 + 20 && (
              <text x={x(pastCount - 1) + 10} y={PAD.top + 14} className="fill-gray-400 text-[11px]">
                {futureLabel}
              </text>
            )}
          </g>
        )}

        {showComparison && (
          <path
            d={linePath(prevValues)}
            fill="none"
            stroke="#9A9AA4"
            strokeWidth={1.5}
            strokeDasharray="4 4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        <path key={`a-${drawKey}`} d={areaPath} fill="url(#nb-sales-area)" className="nb-area" />
        <path
          key={`l-${drawKey}`}
          d={mainPath}
          pathLength={1}
          fill="none"
          stroke="#0A0A0F"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="nb-draw"
        />

        {hover != null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + innerH} stroke="#0A0A0F" strokeOpacity={0.18} />
            {showComparison && (
              <circle cx={x(hover)} cy={y(prevValues[hover])} r={3.5} fill="#fff" stroke="#9A9AA4" strokeWidth={1.5} />
            )}
            {!hoverFuture && <circle cx={x(hover)} cy={y(values[hover])} r={4.5} fill="#fff" stroke="#0A0A0F" strokeWidth={2} />}
          </g>
        )}
      </svg>

      {hp && hover != null && (
        <div
          className="pointer-events-none absolute top-0 z-10 w-[190px] rounded-xl border border-line bg-white px-3 py-2.5 text-[12px] shadow-[0_8px_24px_-8px_rgba(16,24,40,0.18)]"
          style={{ left: tooltipLeft }}
        >
          <p className="mb-1.5 text-gray-400">{hp.label}</p>
          {hoverFuture ? (
            <p className="text-gray-500">Todavía no llegó</p>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-1.5 text-gray-700">
                <span className="h-0.5 w-3 rounded-full bg-gray-900" aria-hidden />
                Este evento
              </span>
              <span className="font-medium tabular-nums text-gray-900">{formatValue(values[hover], metric, hiddenAmounts)}</span>
            </div>
          )}
          {showComparison && (
            <>
              <div className="mt-1 flex items-center justify-between gap-3">
                <span className="flex items-center gap-1.5 text-gray-500">
                  <span className="h-0 w-3 border-t-[1.5px] border-dashed border-gray-400" aria-hidden />
                  Anterior
                </span>
                <span className="tabular-nums text-gray-500">{formatValue(prevValues[hover], metric, hiddenAmounts)}</span>
              </div>
              {hoverDelta != null && (
                <p
                  className={`mt-2 border-t border-gray-100 pt-1.5 tabular-nums ${
                    Math.round(hoverDelta) > 0 ? 'text-emerald-700' : Math.round(hoverDelta) < 0 ? 'text-red-600' : 'text-gray-500'
                  }`}
                >
                  {Math.round(hoverDelta) > 0 ? '+' : ''}
                  {Math.round(hoverDelta)}% contra el anterior
                </p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
