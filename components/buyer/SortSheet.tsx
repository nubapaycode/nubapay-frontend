'use client'

import { ArrowDown, ArrowUp, ArrowUpDown, Check } from 'lucide-react'
import { BUYER_COLORS } from '@/lib/buyerUi'
import { BuyerSheet } from './BuyerSheet'

export type SortOrder = 'default' | 'asc' | 'desc'

const OPTIONS: { value: SortOrder; label: string }[] = [
  { value: 'default', label: 'Sin ordenar' },
  { value: 'asc', label: 'Menor precio primero' },
  { value: 'desc', label: 'Mayor precio primero' },
]

export function SortIcon({ order, size = 14 }: { order: SortOrder; size?: number }) {
  const Icon = order === 'asc' ? ArrowUp : order === 'desc' ? ArrowDown : ArrowUpDown
  return <Icon size={size} aria-hidden />
}

interface SortSheetProps {
  open: boolean
  onClose: () => void
  active: SortOrder
  onChange: (order: SortOrder) => void
}

/** Selector de orden por precio, con la misma hoja que las categorías. */
export function SortSheet({ open, onClose, active, onChange }: SortSheetProps) {
  return (
    <BuyerSheet open={open} onClose={onClose} title="Precio" label="Ordenar por precio">
      {OPTIONS.map(({ value, label }) => {
        const isActive = value === active
        return (
          <button
            key={value}
            type="button"
            aria-pressed={isActive}
            onClick={() => { onChange(value); onClose() }}
            className="flex w-full items-center gap-4 px-5 py-2.5 transition-colors hover:bg-black/[0.03] active:bg-black/5"
          >
            <span
              className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-[14px] transition-colors"
              style={{
                background: isActive ? BUYER_COLORS.accent : BUYER_COLORS.subtleFill,
                color: isActive ? BUYER_COLORS.accentText : BUYER_COLORS.mutedText,
              }}
            >
              <SortIcon order={value} size={20} />
            </span>
            <span className="min-w-0 flex-1 text-left text-[15px] font-medium" style={{ color: BUYER_COLORS.text }}>
              {label}
            </span>
            {isActive && (
              <span
                className="flex h-[18px] w-[18px] items-center justify-center rounded-full"
                style={{ background: BUYER_COLORS.accent, color: BUYER_COLORS.accentText }}
              >
                <Check size={12} strokeWidth={2.5} aria-hidden />
              </span>
            )}
          </button>
        )
      })}
    </BuyerSheet>
  )
}
