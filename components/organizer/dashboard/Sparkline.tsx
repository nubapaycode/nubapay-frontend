'use client'

import { smoothPath } from './chartPath'

/** Mini gráfico de tendencia para las tarjetas de métricas. Sin ejes: solo la forma y el último punto. */
export function Sparkline({
  values,
  width = 96,
  height = 32,
  delay = 0,
}: {
  values: number[]
  width?: number
  height?: number
  /** ms antes de empezar a dibujarse, para escalonar las tarjetas. */
  delay?: number
}) {
  // Sin variación no hay tendencia que mostrar (un valor fijo se vería como un bloque).
  if (values.length < 2 || values.every(v => v === values[0])) return null
  // Escala entre el mínimo y el máximo de la serie (con aire arriba y abajo): lo que importa es la forma,
  // y un valor que se mueve poco (el gasto por pedido) también tiene que verse.
  const min = Math.min(...values)
  const max = Math.max(...values)
  const pad = 3
  const pts = values.map(
    (v, i) => [(i / (values.length - 1)) * width, pad + (1 - (v - min) / (max - min)) * (height - pad * 2)] as const,
  )
  const d = smoothPath(pts)
  const [lx, ly] = pts[pts.length - 1]
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="block shrink-0 overflow-visible" aria-hidden>
      {/* La línea se dibuja de izquierda a derecha; el área y el último punto aparecen al final. */}
      <path
        d={`${d} L ${width} ${height} L 0 ${height} Z`}
        fill="#0A0A0F"
        className="nb-spark-area"
        style={{ animationDelay: `${delay + 350}ms` }}
      />
      <path
        d={d}
        pathLength={1}
        fill="none"
        stroke="#0A0A0F"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="nb-spark-line"
        style={{ animationDelay: `${delay}ms` }}
      />
      <circle cx={lx} cy={ly} r={2.6} fill="#0A0A0F" className="nb-spark-dot" style={{ animationDelay: `${delay + 750}ms`, transformOrigin: `${lx}px ${ly}px` }} />
    </svg>
  )
}
