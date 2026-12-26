import { ChevronLeft } from 'lucide-react'
import Link from 'next/link'

import { Skeleton } from '@/components/ui/Skeleton'
import { BUYER_COLORS } from '@/lib/buyerUi'

interface BuyerHeaderProps {
  title: string
  /** Sin esto (mientras carga) va un bloque gris en el lugar del botón. */
  backHref?: string | null
  backLabel?: string
}

/** Encabezado de las pantallas de compra (carrito, checkout, pedido). Mide 60px + borde. */
export function BuyerHeader({ title, backHref, backLabel = 'Volver' }: BuyerHeaderProps) {
  return (
    <header
      className="sticky top-0 z-10 bg-white"
      style={{ borderBottom: `1px solid ${BUYER_COLORS.border}`, color: BUYER_COLORS.text }}
    >
      <div className="mx-auto grid h-[60px] max-w-5xl grid-cols-[1fr_auto_1fr] items-center px-4 md:px-6">
        {backHref ? (
          <Link
            href={backHref}
            aria-label={backLabel}
            className="flex h-11 items-center gap-2 justify-self-start rounded-full pr-2 text-sm font-medium transition-opacity active:opacity-60"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#E8E8EC]">
              <ChevronLeft size={18} className="-ml-0.5" aria-hidden />
            </span>
            {/* En mobile queda solo el ícono: el texto se pegaba al título. */}
            <span className="hidden sm:inline">Volver</span>
          </Link>
        ) : (
          <Skeleton className="size-8 rounded-full" />
        )}
        <span className="text-[16px] font-medium tracking-tight">{title}</span>
      </div>
    </header>
  )
}
