'use client'

import type { Combo } from '@/types'
import { BUYER_COLORS } from '@/lib/buyerUi'
import { CatalogItemCard } from './CatalogItemCard'

interface ComboCardProps {
  combo: Combo
  quantity: number
  catalogSlug?: string
  onAdd: (combo: Combo) => void
  onUpdateQuantity: (comboId: string, quantity: number) => void
  /** Switch global de pagos inhabilitado: oculta los controles de agregar. */
  cartDisabled?: boolean
}

function ComboPlaceholderIcon() {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden>
      <rect x="6" y="8" width="12" height="12" rx="2" stroke={BUYER_COLORS.iconMuted} strokeWidth="1.5" />
      <rect x="22" y="8" width="12" height="12" rx="2" stroke={BUYER_COLORS.iconMuted} strokeWidth="1.5" />
      <rect x="6" y="22" width="12" height="12" rx="2" stroke={BUYER_COLORS.iconMuted} strokeWidth="1.5" />
      <rect x="22" y="22" width="12" height="12" rx="2" stroke={BUYER_COLORS.iconMuted} strokeWidth="1.5" />
    </svg>
  )
}

export function ComboCard({ combo, quantity, catalogSlug = '', onAdd, onUpdateQuantity, cartDisabled = false }: ComboCardProps) {
  return (
    <CatalogItemCard
      id={combo.id}
      name={combo.name}
      description={combo.products.map(p => p.name).join(', ')}
      price={combo.price}
      listPrice={combo.listPrice}
      imageUrl={combo.imageUrl}
      promoLabel={combo.promoLabel}
      available={combo.available !== false}
      remaining={combo.remaining}
      quantity={quantity}
      catalogSlug={catalogSlug}
      placeholder={<ComboPlaceholderIcon />}
      addLabel={`Agregar combo ${combo.name}`}
      onAdd={() => onAdd(combo)}
      onUpdateQuantity={onUpdateQuantity}
      cartDisabled={cartDisabled}
    />
  )
}
