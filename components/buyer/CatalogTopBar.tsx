import { ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { BUYER_COLORS } from '@/lib/buyerUi'
import { cn } from '@/lib/utils'

interface CatalogTopBarProps {
  eventName: string
  /** Volver a las categorías, dentro del catálogo. Sin `onBack` ni `backHref` se muestra el nombre del evento. */
  onBack?: () => void
  /** Volver al catálogo, desde tickets o parking. */
  backHref?: string
  ticketsHref?: string
  parkingHref?: string
  /** Ancho del contenido de la página, para que la barra quede alineada. */
  containerClassName?: string
}

const CHEVRON_CIRCLE = 'flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E8E8EC]'

function TopLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="flex h-11 items-center gap-2 rounded-full pl-2 text-sm font-medium transition-opacity active:opacity-60"
    >
      {label}
      <span className={CHEVRON_CIRCLE}>
        <ChevronRight size={18} className="-mr-0.5" aria-hidden />
      </span>
    </Link>
  )
}

const BACK_CLASS =
  'flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full pr-2 text-sm font-medium transition-opacity active:opacity-60'

function BackContent() {
  return (
    <>
      <span className={CHEVRON_CIRCLE}>
        <ChevronLeft size={18} className="-ml-0.5" aria-hidden />
      </span>
      Volver
    </>
  )
}

/** Barra superior del catálogo, tickets y parking: volver e ir a las otras compras del evento. */
export function CatalogTopBar({
  eventName, onBack, backHref, ticketsHref, parkingHref, containerClassName = 'max-w-5xl',
}: CatalogTopBarProps) {
  return (
    <header className="bg-white" style={{ borderBottom: `1px solid ${BUYER_COLORS.border}`, color: BUYER_COLORS.text }}>
      <div className={cn('mx-auto flex h-[51px] items-center justify-between gap-2 px-4 md:px-6', containerClassName)}>
        {onBack ? (
          <button type="button" onClick={onBack} aria-label="Volver a categorías" className={BACK_CLASS}>
            <BackContent />
          </button>
        ) : backHref ? (
          <Link href={backHref} aria-label="Volver al catálogo" className={BACK_CLASS}>
            <BackContent />
          </Link>
        ) : (
          <span className="min-w-0 truncate text-sm font-medium">{eventName}</span>
        )}
        {(ticketsHref || parkingHref) && (
          <nav aria-label="Otras compras" className="flex shrink-0 items-center">
            {ticketsHref && <TopLink href={ticketsHref} label="Tickets" />}
            {parkingHref && <TopLink href={parkingHref} label="Parking" />}
          </nav>
        )}
      </div>
    </header>
  )
}
