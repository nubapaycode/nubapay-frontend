'use client'

import { useMemo } from 'react'
import { buildFace, type FaceLayer } from '@/lib/faceParts'
import { cn } from '@/lib/utils'

/**
 * Avatar con un personaje plano (en lugar de las iniciales): fondo de color, hombros, cara con
 * peinado, ojos y boca. La combinación sale de un hash de `seed` (el nombre o el email), así cada
 * persona tiene siempre el mismo, igual que en la app mobile. Las piezas están en `lib/faceParts.ts`.
 */
export function FaceAvatar({ seed, size = 32, className }: { seed: string; size?: number; className?: string }) {
  const face = useMemo(() => buildFace(seed), [seed])
  return (
    <span
      aria-hidden
      data-testid="face-avatar"
      className={cn('inline-block shrink-0 overflow-hidden rounded-full', className)}
      style={{ width: size, height: size, backgroundColor: face.bg }}
    >
      <svg width={size} height={size} viewBox="0 0 100 100" className="block">
        {face.layers.map((l, i) => (
          <Layer key={i} layer={l} />
        ))}
      </svg>
    </span>
  )
}

function Layer({ layer: l }: { layer: FaceLayer }) {
  const paint = {
    fill: l.kind !== 'ellipse' && !l.fill ? 'none' : l.fill,
    opacity: l.opacity,
    ...(l.kind !== 'ellipse' && l.stroke
      ? { stroke: l.stroke, strokeWidth: l.width, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
      : null),
  }
  if (l.kind === 'path') return <path d={l.d} {...paint} />
  if (l.kind === 'circle') return <circle cx={l.cx} cy={l.cy} r={l.r} {...paint} />
  return <ellipse cx={l.cx} cy={l.cy} rx={l.rx} ry={l.ry} {...paint} />
}
