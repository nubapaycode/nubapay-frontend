'use client'

import { useRouter } from 'next/navigation'

import { buyerFlowPath } from '@/lib/buyerRoutes'
import { BUYER_COLORS, BUYER_FONT } from '@/lib/buyerUi'
import { formatPrice } from '@/lib/utils'

interface FloatingCartProps {
  count: number
  total: number
  eventId: string
  /** Si el usuario entró por `/catalogo/:slug`, el carrito sigue bajo esa ruta (sin UUID en la URL). */
  catalogSlug?: string
}

export function FloatingCart({ count, total, eventId, catalogSlug }: FloatingCartProps) {
  const router = useRouter()

  const goCart = () => {
    router.push(buyerFlowPath(eventId, { catalogSlug, path: 'cart' }))
  }

  if (count === 0) return null

  const label =
    `${count} ${count === 1 ? 'producto' : 'productos'} · ${formatPrice(total)}`

  const btnStyle = {
    fontFamily: BUYER_FONT,
    background: BUYER_COLORS.accent,
    color: BUYER_COLORS.accentText,
  } as const

  return (
    <>
      {/* Mobile: bottom bar */}
      <div
        className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-between border-t px-5 py-5 shadow-[0_-4px_24px_rgba(0,0,0,0.08)] md:hidden"
        style={{
          background: BUYER_COLORS.surface,
          borderColor: BUYER_COLORS.border,
          paddingBottom: 'max(16px, env(safe-area-inset-bottom, 16px))',
        }}
      >
        <div style={{ fontFamily: BUYER_FONT }}>
          <p className="text-[18px] font-semibold" style={{ color: BUYER_COLORS.text }}>
            {formatPrice(total)}
          </p>
          <p className="text-[18px] font-semibold tracking-tight" style={{ color: BUYER_COLORS.text }}>
            {count} {count === 1 ? 'producto' : 'productos'}
          </p>
        </div>
        <button
          type="button"
          onClick={goCart}
          className="rounded-full px-14 py-3.5 text-[18px] font-semibold tracking-tight transition-opacity active:opacity-90"
          style={btnStyle}
        >
          Ver carrito
        </button>
      </div>

      {/* Desktop: barra fija abajo, alineada con el ancho del catálogo (una pastilla flotante tapaba la
          última columna de productos al scrollear). */}
      <div
        className="fixed bottom-0 left-0 right-0 z-40 hidden border-t shadow-[0_-4px_24px_rgba(0,0,0,0.06)] md:block"
        style={{ background: BUYER_COLORS.surface, borderColor: BUYER_COLORS.border }}
      >
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-3">
          <p className="text-[15px] font-semibold tracking-tight" style={{ color: BUYER_COLORS.text, fontFamily: BUYER_FONT }}>
            {label}
          </p>
          <button
            type="button"
            onClick={goCart}
            className="rounded-full px-8 py-2.5 text-sm font-semibold transition-opacity hover:opacity-95"
            style={btnStyle}
          >
            Ver carrito
          </button>
        </div>
      </div>
    </>
  )
}
