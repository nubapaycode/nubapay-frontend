'use client'

import type { Product } from '@/types'
import { BUYER_COLORS } from '@/lib/buyerUi'
import { CatalogItemCard } from './CatalogItemCard'

interface ProductCardProps {
  product: Product
  quantity: number
  catalogSlug?: string
  onAdd: (product: Product) => void
  onUpdateQuantity: (productId: string, quantity: number) => void
  /** Switch global de pagos inhabilitado: oculta los controles de agregar. */
  cartDisabled?: boolean
}

function PlaceholderIcon() {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden>
      <path
        d="M8 14h24v18a2 2 0 01-2 2H10a2 2 0 01-2-2V14z"
        stroke={BUYER_COLORS.iconMuted}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M8 18h24" stroke={BUYER_COLORS.iconMuted} strokeWidth="1.5" strokeLinecap="round" />
      <path d="M14 26h4M22 26h8" stroke={BUYER_COLORS.iconMuted} strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

export function ProductCard({ product, quantity, catalogSlug = '', onAdd, onUpdateQuantity, cartDisabled = false }: ProductCardProps) {
  return (
    <CatalogItemCard
      id={product.id}
      name={product.name}
      description={product.description}
      price={product.price}
      listPrice={product.listPrice}
      imageUrl={product.imageUrl}
      promoLabel={product.promoLabel}
      available={product.available !== false}
      remaining={product.remaining}
      quantity={quantity}
      catalogSlug={catalogSlug}
      placeholder={<PlaceholderIcon />}
      addLabel={`Agregar ${product.name}`}
      onAdd={() => onAdd(product)}
      onUpdateQuantity={onUpdateQuantity}
      cartDisabled={cartDisabled}
    />
  )
}
