'use client'

import { Minus, Plus, Search } from 'lucide-react'
import { useState } from 'react'

import { fieldClass } from '@/components/organizer/catalog/CatalogDrawerParts'
import { courtesyContents, type CourtesyProduct } from '@/lib/courtesies'
import { cn } from '@/lib/utils'

/** Unidades de cada producto en una cortesía a nombre (el backend valida el mismo máximo). */
export const MAX_UNITS_PER_PRODUCT = 20
/** Con más productos que estos aparece el buscador. */
const SEARCH_FROM = 8

const normalize = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

function productHint(p: CourtesyProduct): string {
  return [
    p.type === 'combo' ? 'Combo' : p.category_name,
    p.is_active ? null : 'Pausado',
    p.remaining === null ? null : p.remaining === 0 ? 'Llegó a su tope' : `${p.remaining === 1 ? 'Queda' : 'Quedan'} ${p.remaining}`,
  ]
    .filter(Boolean)
    .join(' · ')
}

type Props = { products: CourtesyProduct[]; labelledBy: string; invalid?: boolean } & (
  | { mode: 'single'; value: string; onChange: (productId: string) => void }
  | { mode: 'many'; value: Record<string, number>; onChange: (quantities: Record<string, number>) => void }
)

/**
 * Productos y combos del catálogo para una cortesía.
 * - `single` (por cantidad): se elige uno; cada QR vale por una unidad.
 * - `many` (a nombre): varios, cada uno con su cantidad, en un mismo QR.
 */
export function CourtesyProductPicker(props: Props) {
  const { products, labelledBy, invalid } = props
  const [query, setQuery] = useState('')
  const q = normalize(query.trim())
  const visible = q ? products.filter(p => normalize(`${p.name} ${p.category_name ?? ''}`).includes(q)) : products

  // Lo elegido puede quedar fuera de la vista (lista larga o buscador): se resume abajo.
  const chosen =
    props.mode === 'many'
      ? products.filter(p => props.value[p.id]).map(p => ({ name: p.name, quantity: props.value[p.id] }))
      : []

  return (
    <div>
      {products.length > SEARCH_FROM && (
        <div className="relative mb-2">
          <Search size={14} strokeWidth={1.75} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden />
          <input
            type="search"
            aria-label="Buscar producto"
            placeholder="Buscar producto"
            value={query}
            onChange={e => setQuery(e.target.value)}
            // Enter busca, no genera la cortesía.
            onKeyDown={e => {
              if (e.key === 'Enter') e.preventDefault()
            }}
            className={cn(fieldClass(), 'pl-9')}
          />
        </div>
      )}
      <ul
        role={props.mode === 'single' ? 'radiogroup' : 'list'}
        aria-labelledby={labelledBy}
        className={cn(
          'max-h-[296px] divide-y divide-gray-100 overflow-y-auto rounded-xl border',
          invalid ? 'border-red-300' : 'border-gray-200',
        )}
      >
        {visible.length === 0 && <li className="px-3.5 py-4 text-[13px] text-gray-500">Ningún producto coincide.</li>}
        {visible.map(p => {
          const soldOut = p.remaining === 0
          const hint = productHint(p)
          const text = (
            <span className="min-w-0 flex-1">
              <span className={cn('block truncate text-[13px] font-medium', soldOut ? 'text-gray-400' : 'text-gray-900')}>{p.name}</span>
              {hint && <span className="block truncate text-[12px] text-gray-500">{hint}</span>}
            </span>
          )
          if (props.mode === 'single') {
            const on = props.value === p.id
            return (
              <li key={p.id} role="presentation">
                <button
                  type="button"
                  role="radio"
                  aria-checked={on}
                  aria-label={p.name}
                  disabled={soldOut}
                  onClick={() => props.onChange(p.id)}
                  className={cn(
                    'flex min-h-[52px] w-full items-center gap-3 px-3.5 py-2 text-left transition-colors disabled:cursor-not-allowed',
                    on ? 'bg-gray-50' : 'enabled:hover:bg-gray-50/60',
                  )}
                >
                  {text}
                  <span
                    className={cn(
                      'flex size-4 shrink-0 items-center justify-center rounded-full border',
                      on ? 'border-gray-900 bg-gray-900' : 'border-gray-300',
                    )}
                    aria-hidden
                  >
                    {on && <span className="size-1.5 rounded-full bg-white" />}
                  </span>
                </button>
              </li>
            )
          }
          const qty = props.value[p.id] ?? 0
          const max = Math.min(MAX_UNITS_PER_PRODUCT, p.remaining ?? MAX_UNITS_PER_PRODUCT)
          const setQty = (n: number) => {
            const next = { ...props.value }
            if (n > 0) next[p.id] = n
            else delete next[p.id]
            props.onChange(next)
          }
          const stepClass =
            'flex size-9 items-center justify-center text-gray-500 transition-colors enabled:hover:text-gray-900 disabled:text-gray-300'
          return (
            <li key={p.id} className={cn('flex min-h-[52px] items-center gap-3 px-3.5 py-2', qty > 0 && 'bg-gray-50')}>
              {text}
              <div className="flex shrink-0 items-center rounded-xl border border-gray-200 bg-white">
                <button type="button" aria-label={`Quitar ${p.name}`} disabled={qty === 0} onClick={() => setQty(qty - 1)} className={stepClass}>
                  <Minus size={14} strokeWidth={2} aria-hidden />
                </button>
                <span
                  role="group"
                  aria-label={`Cantidad de ${p.name}`}
                  className={cn('w-6 text-center text-[13px] font-medium tabular-nums', qty > 0 ? 'text-gray-900' : 'text-gray-400')}
                >
                  {qty}
                </span>
                <button type="button" aria-label={`Agregar ${p.name}`} disabled={qty >= max} onClick={() => setQty(qty + 1)} className={stepClass}>
                  <Plus size={14} strokeWidth={2} aria-hidden />
                </button>
              </div>
            </li>
          )
        })}
      </ul>
      {chosen.length > 0 && (
        <p className="mt-1.5 text-[12px] text-gray-500">Incluye {courtesyContents({ item: null, quantity: 0, items: chosen })}.</p>
      )}
    </div>
  )
}
