'use client'

import { useRouter } from 'next/navigation'

import { buyerFlowPath } from '@/lib/buyerRoutes'
import { BUYER_BOTTOM_BAR, BUYER_COLORS, BUYER_FONT } from '@/lib/buyerUi'
import { cn, formatPrice } from '@/lib/utils'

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

  return (
    <div
      className={cn(BUYER_BOTTOM_BAR, 'z-40')}
      style={{
        fontFamily: BUYER_FONT,
        borderColor: BUYER_COLORS.border,
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
      }}
    >
      {/* Alineada con el ancho del catálogo: una pastilla flotante tapaba la última columna de productos. */}
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 md:px-6">
        <div className="min-w-0" aria-live="polite">
          <p className="truncate text-[18px] font-medium leading-tight tracking-tight tabular-nums" style={{ color: BUYER_COLORS.text }}>
            {formatPrice(total)}
          </p>
          <p className="mt-0.5 text-[13px] leading-tight" style={{ color: BUYER_COLORS.mutedText }}>
            {count} {count === 1 ? 'producto' : 'productos'}
          </p>
        </div>
        <button
          type="button"
          onClick={goCart}
          className="h-12 shrink-0 whitespace-nowrap rounded-full px-8 text-base font-medium tracking-tight transition-opacity hover:opacity-95 active:opacity-90 sm:px-12"
          style={{ background: BUYER_COLORS.accent, color: BUYER_COLORS.accentText }}
        >
          Ver carrito
        </button>
      </div>
    </div>
  )
}
