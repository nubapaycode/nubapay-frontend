'use client'

import { BUYER_COLORS } from '@/lib/buyerUi'

interface CategoryFilterProps {
  active: string
  onOpen: () => void
}

const LABELS: Record<string, string> = {
  all: 'Todos',
  descuentos: 'Descuentos',
  combos: 'Combos',
}

export function CategoryFilter({ active, onOpen }: CategoryFilterProps) {
  const label = LABELS[active] ?? active
  const isFiltered = active !== 'all'

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-haspopup="dialog"
      className="flex h-11 min-w-0 items-center gap-2 whitespace-nowrap rounded-full px-3 text-sm sm:px-4 font-medium transition-colors"
      style={
        isFiltered
          ? { background: BUYER_COLORS.accent, color: BUYER_COLORS.accentText, border: '1px solid transparent' }
          : {
              background: BUYER_COLORS.chipInactiveBg,
              border: `1px solid ${BUYER_COLORS.chipInactiveBorder}`,
              color: BUYER_COLORS.text,
            }
      }
    >
      {/* Icono categorías */}
      <svg width="15" height="15" viewBox="0 0 15 15" fill="none" aria-hidden className={isFiltered ? 'hidden shrink-0 sm:block' : 'shrink-0'}>
        <rect x="1" y="1" width="5.5" height="5.5" rx="1.5" fill="currentColor" />
        <rect x="8.5" y="1" width="5.5" height="5.5" rx="1.5" fill="currentColor" />
        <rect x="1" y="8.5" width="5.5" height="5.5" rx="1.5" fill="currentColor" />
        <rect x="8.5" y="8.5" width="5.5" height="5.5" rx="1.5" fill="currentColor" />
      </svg>
      {/* Una sola línea: crece a lo ancho y, si no entra, corta con "…" (antes se partía en varias líneas). */}
      <span className="min-w-0 truncate">{isFiltered ? label : 'Categorías'}</span>
      {/* Chevron */}
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden className="shrink-0">
        <path d="M2.5 4.5l3.5 3.5 3.5-3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  )
}
