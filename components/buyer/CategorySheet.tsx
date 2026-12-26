'use client'

import { BUYER_COLORS } from '@/lib/buyerUi'
import { BuyerSheet } from './BuyerSheet'

interface CategorySheetProps {
  open: boolean
  onClose: () => void
  categories: string[]
  active: string
  onChange: (category: string) => void
  counts: Record<string, number>
}

const LABELS: Record<string, string> = {
  all: 'Todos',
  descuentos: 'Descuentos',
  combos: 'Combos',
}

function CategoryIcon({ category, active }: { category: string; active: boolean }) {
  const color = active ? BUYER_COLORS.accentText : '#6B6B7A'
  const key = category.toLowerCase()

  // Todos
  if (key === 'all') return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
      <rect x="2" y="2" width="7" height="7" rx="2" fill={color} />
      <rect x="11" y="2" width="7" height="7" rx="2" fill={color} />
      <rect x="2" y="11" width="7" height="7" rx="2" fill={color} />
      <rect x="11" y="11" width="7" height="7" rx="2" fill={color} />
    </svg>
  )

  // Descuentos
  if (key === 'descuentos') return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
      <path d="M10.5 2.5L17.5 9.5L10.5 17.5H3.5V10.5L10.5 2.5Z" stroke={color} strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="7" cy="7" r="1.2" fill={color} />
      <path d="M13 12L7 7" stroke={color} strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="13" cy="12" r="1.2" fill={color} />
    </svg>
  )

  // Combos / stack
  if (key === 'combos') return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
      <path d="M2 14l8 4 8-4" stroke={color} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M2 10l8 4 8-4" stroke={color} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M2 6l8-4 8 4-8 4-8-4Z" stroke={color} strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  )

  // Bebidas / drinks
  if (key.includes('bebida') || key.includes('drink') || key.includes('trago') || key.includes('bar')) return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
      <path d="M5 3h10l-2 7a4 4 0 01-6 0L5 3Z" stroke={color} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M10 13v4" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M7 17h6" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M5 7h10" stroke={color} strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  )

  // Comida / food
  if (key.includes('comida') || key.includes('food') || key.includes('plato') || key.includes('almuerzo') || key.includes('cena')) return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
      <path d="M6 2v5a3 3 0 003 3v8" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M14 2v16" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M14 8a3 3 0 01-3-3V2" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M6 7V2" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M8 7V2" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )

  // Snacks
  if (key.includes('snack') || key.includes('picada') || key.includes('entrad')) return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
      <path d="M4 8h12l-1.5 8H5.5L4 8Z" stroke={color} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M7 8V5a3 3 0 016 0v3" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )

  // Postres / sweets
  if (key.includes('postre') || key.includes('dulce') || key.includes('torta') || key.includes('helado')) return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
      <path d="M10 2c-3 0-5 1.5-5 4s2 4 5 4 5-1.5 5-4-2-4-5-4Z" stroke={color} strokeWidth="1.6" />
      <path d="M5 6v8a5 5 0 0010 0V6" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )

  // Default: bolsa
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
      <path d="M4 7h12l-1.5 10h-9L4 7Z" stroke={color} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M7.5 7V5.5a2.5 2.5 0 015 0V7" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

export function CategorySheet({ open, onClose, categories, active, onChange, counts }: CategorySheetProps) {
  // Las opciones sin nada (ej. "Descuentos" o "Combos" en 0) no se muestran. "Todos" siempre, y la activa
  // también, así no desaparece del selector la categoría que se está viendo.
  const allOptions = ['all', 'descuentos', ...categories, 'combos'].filter(
    cat => cat === 'all' || cat === active || (counts[cat] ?? 0) > 0,
  )

  return (
    <BuyerSheet open={open} onClose={onClose} title="Categorías" label="Seleccionar categoría">
      {allOptions.map(cat => {
        const isActive = active === cat
        const label = LABELS[cat] ?? cat
        const count = counts[cat] ?? 0

        return (
          <button
            key={cat}
            type="button"
            onClick={() => { onChange(cat); onClose() }}
            className="flex w-full items-center gap-4 px-5 py-2.5 transition-colors hover:bg-black/[0.03] active:bg-black/5"
          >
            {/* Icono */}
            <div
              className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-[14px] transition-colors"
              style={{ background: isActive ? BUYER_COLORS.accent : BUYER_COLORS.subtleFill }}
            >
              <CategoryIcon category={cat} active={isActive} />
            </div>

            {/* Nombre */}
            <span
              className="min-w-0 flex-1 break-words text-left text-[15px] font-medium"
              style={{ color: BUYER_COLORS.text }}
            >
              {label}
            </span>

            {/* La elegida lleva el tilde; las demás, su cantidad */}
            {isActive ? (
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
                <circle cx="9" cy="9" r="9" fill={BUYER_COLORS.accent} />
                <path d="M5 9l3 3 5-5" stroke={BUYER_COLORS.accentText} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            ) : (
              <span
                className="rounded-full px-2 py-0.5 text-xs font-medium"
                style={{ background: BUYER_COLORS.subtleFill, color: BUYER_COLORS.mutedText }}
              >
                {count}
              </span>
            )}
          </button>
        )
      })}
    </BuyerSheet>
  )
}
