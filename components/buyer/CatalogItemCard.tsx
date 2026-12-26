'use client'

import type { ReactNode } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { Minus, Plus } from 'lucide-react'
import { BUYER_COLORS } from '@/lib/buyerUi'
import { formatPrice } from '@/lib/utils'

/** Columnas de los listados del catálogo (secciones y bloques destacados). */
export const CATALOG_GRID = 'grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4'

interface CatalogItemCardProps {
  id: string
  name: string
  description?: string | null
  price: number
  listPrice?: number | null
  imageUrl?: string | null
  promoLabel?: string | null
  available: boolean
  remaining?: number | null
  quantity: number
  catalogSlug: string
  placeholder: ReactNode
  addLabel: string
  onAdd: () => void
  onUpdateQuantity: (id: string, quantity: number) => void
  cartDisabled: boolean
}

/** Tarjeta del catálogo, común a productos y combos. */
export function CatalogItemCard({
  id, name, description, price, listPrice, imageUrl, promoLabel, available, remaining, quantity,
  catalogSlug, placeholder, addLabel, onAdd, onUpdateQuantity, cartDisabled,
}: CatalogItemCardProps) {
  const atLimit = remaining != null && quantity >= remaining
  const promo = promoLabel?.trim()
  const textColor = available ? BUYER_COLORS.text : BUYER_COLORS.mutedText
  const stepBtn = 'flex h-10 w-10 items-center justify-center rounded-full transition-colors active:bg-black/10 disabled:opacity-30'

  return (
    <div
      className="relative flex flex-col overflow-hidden rounded-[18px] bg-white transition-shadow focus-within:ring-2 focus-within:ring-black/20 hover:shadow-md"
      style={{ border: `1px solid ${BUYER_COLORS.border}` }}
    >
      <div className="relative aspect-[8/7] overflow-hidden rounded-b-[18px]" style={{ background: BUYER_COLORS.subtleFill }}>
        {imageUrl ? (
          <Image
            src={imageUrl}
            alt=""
            fill
            className={`object-cover ${available ? '' : 'opacity-50 grayscale'}`}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 256px"
            unoptimized={imageUrl.startsWith('http')}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">{placeholder}</div>
        )}

        {!available ? (
          <span className="absolute left-2 top-2 rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-medium text-white">
            Agotado
          </span>
        ) : promo ? (
          <span
            className="absolute left-2 top-2 max-w-[calc(100%-1rem)] truncate rounded-full px-2.5 py-1 text-[11px] font-medium tracking-tight shadow-sm"
            style={{ background: BUYER_COLORS.accent, color: BUYER_COLORS.accentText }}
          >
            {promo}
          </span>
        ) : null}

        {available && !cartDisabled && (
          // z-10: por encima del enlace que cubre toda la tarjeta.
          <div className="absolute bottom-2 right-2 z-10">
            {quantity === 0 ? (
              <button
                type="button"
                onClick={onAdd}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-md transition-colors active:bg-gray-100"
                style={{ border: `1px solid ${BUYER_COLORS.chipInactiveBorder}`, color: BUYER_COLORS.text }}
                aria-label={addLabel}
              >
                <Plus size={18} aria-hidden />
              </button>
            ) : (
              <div
                className="flex items-center rounded-full bg-white p-px shadow-md"
                style={{ border: `1px solid ${BUYER_COLORS.border}`, color: BUYER_COLORS.text }}
              >
                <button type="button" onClick={() => onUpdateQuantity(id, quantity - 1)} className={stepBtn} aria-label="Quitar uno">
                  <Minus size={16} aria-hidden />
                </button>
                <span className="min-w-[20px] text-center text-sm font-medium tabular-nums">{quantity}</span>
                <button type="button" onClick={() => onUpdateQuantity(id, quantity + 1)} disabled={atLimit} className={stepBtn} aria-label="Agregar uno">
                  <Plus size={16} aria-hidden />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-3">
        <h3 className="line-clamp-2 break-words text-sm font-medium leading-tight" style={{ color: textColor }}>
          {catalogSlug ? (
            <Link
              href={`/catalogo/${catalogSlug}/producto/${id}`}
              prefetch={false}
              className="outline-none after:absolute after:inset-0"
            >
              {name}
            </Link>
          ) : (
            name
          )}
        </h3>
        {description?.trim() ? (
          <p className="mt-1 line-clamp-2 text-xs leading-snug" style={{ color: BUYER_COLORS.mutedText }}>
            {description}
          </p>
        ) : null}
        {available && remaining != null && remaining <= 10 && (
          <p className="mt-1 text-xs font-medium" style={{ color: '#B45309' }}>
            {remaining === 1 ? '¡Queda 1!' : `¡Quedan ${remaining}!`}
          </p>
        )}
        {/* mt-auto: los precios de una misma fila quedan alineados aunque cambie el largo del texto. */}
        <div className="mt-auto flex flex-wrap items-baseline gap-x-2 gap-y-0.5 pt-2">
          <span className="text-[15px] font-medium tracking-tight tabular-nums" style={{ color: textColor }}>
            {formatPrice(price)}
          </span>
          {listPrice != null && listPrice > price ? (
            <span className="text-xs line-through tabular-nums" style={{ color: BUYER_COLORS.mutedText }}>
              {formatPrice(listPrice)}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  )
}
