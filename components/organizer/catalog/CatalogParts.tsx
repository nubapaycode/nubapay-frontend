'use client'

import { BadgePercent, Boxes, Camera, ChevronDown, GripVertical, Package, Pencil, Plus, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { DrawerField, fieldClass } from '@/components/organizer/catalog/CatalogDrawerParts'
import { formatCount, Money } from '@/components/organizer/dashboard/AnimatedNumber'
import { organizerAccentFilledButtonStyle } from '@/lib/organizerAccentCss'
import type { WorkspaceProduct, WorkspaceProductPromotion } from '@/lib/organizerWorkspace'
import { Checkbox } from '@/components/ui/Checkbox'
import { cn } from '@/lib/utils'

/** Botón principal "Nuevo" con menú: producto o combo. */
export function NewItemMenu({ onProduct, onCombo }: { onProduct: () => void; onCombo: () => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const option = (label: string, hint: string, icon: React.ReactNode, fn: () => void) => (
    <button
      type="button"
      role="menuitem"
      onClick={() => {
        setOpen(false)
        fn()
      }}
      className="flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-gray-50"
    >
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-600">{icon}</span>
      <span>
        <span className="block text-[13px] font-medium text-gray-900">{label}</span>
        <span className="block text-[12px] text-gray-500">{hint}</span>
      </span>
    </button>
  )

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(o => !o)}
        style={organizerAccentFilledButtonStyle()}
        className="inline-flex h-10 items-center gap-1.5 rounded-xl pl-3.5 pr-3 text-[14px] font-medium shadow-[0_1px_2px_rgba(16,24,40,0.08)] transition-[filter] hover:brightness-95"
      >
        <Plus size={16} strokeWidth={2.25} aria-hidden />
        Nuevo
        <ChevronDown size={14} strokeWidth={2.25} className={cn('opacity-60 transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      {open && (
        <div role="menu" className="nb-pop absolute right-0 top-[calc(100%+6px)] z-30 w-[260px] rounded-2xl border border-gray-200 bg-white p-1.5 shadow-[0_12px_32px_-8px_rgba(16,24,40,0.18)]">
          {option('Producto', 'Algo que se vende suelto', <Package size={16} strokeWidth={1.75} />, onProduct)}
          {option('Combo', 'Varios productos con un precio', <Boxes size={16} strokeWidth={1.75} />, onCombo)}
        </div>
      )}
    </div>
  )
}

export function CatalogThumb({ src, size = 48 }: { src: string | null; size?: number }) {
  return (
    <div
      className="shrink-0 overflow-hidden rounded-xl border border-gray-200/70 bg-gray-50"
      style={{ width: size, height: size }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- imágenes subidas por el organizador (Supabase)
        <img src={src} alt="" className="size-full object-cover" />
      ) : (
        <div className="flex size-full items-center justify-center text-gray-300" title="Sin foto">
          <Camera size={Math.round(size * 0.38)} strokeWidth={1.5} aria-hidden />
        </div>
      )}
    </div>
  )
}

function promoState(product: WorkspaceProduct, promo?: WorkspaceProductPromotion) {
  const active = Boolean(promo?.is_active)
  const promoPrice = active && promo?.promo_price != null && promo.promo_price < product.price ? promo.promo_price : null
  return { active, promoPrice, label: promo?.badge_label ?? 'Promo' }
}

function RowAction({
  label,
  onClick,
  danger,
  active,
  children,
}: {
  label: string
  onClick: () => void
  danger?: boolean
  active?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        'rounded-lg p-2 transition-colors',
        danger ? 'text-gray-400 hover:bg-red-50 hover:text-red-600' : 'text-gray-400 hover:bg-gray-100 hover:text-gray-900',
        active && 'text-gray-900',
      )}
    >
      {children}
    </button>
  )
}

/**
 * Fila del catálogo (producto o combo): foto, nombre, categoría o contenido del combo,
 * precio con la promo visible, estado y acciones.
 */
export function CatalogItemRow({
  item,
  promo,
  checked,
  onToggleChecked,
  toggle,
  onPromo,
  onEdit,
  onDelete,
  drag,
}: {
  item: WorkspaceProduct
  promo?: WorkspaceProductPromotion
  checked?: boolean
  onToggleChecked?: () => void
  toggle: React.ReactNode
  onPromo: () => void
  onEdit: () => void
  onDelete: () => void
  drag?: {
    dragging: boolean
    over: boolean
    handlers: React.HTMLAttributes<HTMLDivElement> & { draggable: boolean }
  }
}) {
  const { active: promoActive, promoPrice, label: promoLabel } = promoState(item, promo)
  const isCombo = item.type === 'combo'

  const actions = (
    <>
      <RowAction label={promoActive ? 'Editar promoción' : 'Agregar promoción'} onClick={onPromo} active={promoActive}>
        <BadgePercent size={15} strokeWidth={1.75} aria-hidden />
      </RowAction>
      <RowAction label="Editar" onClick={onEdit}>
        <Pencil size={15} strokeWidth={1.75} aria-hidden />
      </RowAction>
      <RowAction label={`Eliminar ${item.name}`} onClick={onDelete} danger>
        <Trash2 size={15} strokeWidth={1.75} aria-hidden />
      </RowAction>
    </>
  )

  const price = promoPrice != null ? (
    <>
      <Money value={promoPrice} className="text-[14px] font-medium tabular-nums text-gray-900" />
      <Money value={item.price} className="text-[12px] tabular-nums text-gray-400 line-through" />
    </>
  ) : (
    <Money value={item.price} className="text-[14px] font-medium tabular-nums text-gray-900" />
  )

  return (
    <div
      {...drag?.handlers}
      className={cn(
        'group relative flex items-start gap-3 px-4 py-3 transition-colors md:items-center',
        drag?.over ? 'bg-gray-50' : 'hover:bg-gray-50/60',
        drag?.dragging && 'opacity-40',
      )}
    >
      {drag?.over && <span className="absolute inset-x-4 top-0 h-0.5 rounded-full bg-gray-900" aria-hidden />}
      {drag && (
        <span className="-ml-1 hidden cursor-grab md:inline text-gray-300 opacity-0 transition-opacity hover:text-gray-500 active:cursor-grabbing group-hover:opacity-100" title="Arrastrá para reordenar">
          <GripVertical size={15} strokeWidth={1.75} aria-hidden />
        </span>
      )}
      {onToggleChecked && (
        <Checkbox label={`Seleccionar ${item.name}`} checked={Boolean(checked)} onChange={onToggleChecked} />
      )}

      <div className={cn('flex min-w-0 flex-1 items-start gap-3 md:items-center', !item.is_active && 'opacity-60')}>
        <CatalogThumb src={item.image_url} />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <button
              type="button"
              onClick={onEdit}
              className="min-w-0 max-w-full truncate text-left text-[14px] font-medium tracking-tight text-gray-900 hover:underline"
            >
              {item.name}
            </button>
            {!item.is_active && (
              <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-500">Pausado</span>
            )}
            {item.is_active && item.paused_by && (
              <span
                className="shrink-0 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700"
                title={item.paused_by === item.name ? 'Llegó al tope. En la tienda se ve como Agotado; con el interruptor lo ocultás.' : `${item.paused_by} llegó a su tope. En la tienda este combo se ve como Agotado.`}
              >
                {item.paused_by === item.name ? 'Agotado' : `Agotado: falta ${item.paused_by}`}
              </span>
            )}
            {promoActive && (
              <span
                className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--organizer-accent, #C6FF00) 50%, transparent)',
                  color: '#000',
                }}
              >
                <BadgePercent size={11} strokeWidth={2} aria-hidden />
                {promoLabel}
              </span>
            )}
          </div>
          {isCombo ? (
            item.combo_lines.length > 0 ? (
              <p className="mt-0.5 truncate text-[12px] text-gray-500">
                {item.combo_lines.map(l => `${l.quantity}× ${l.name}`).join(' · ')}
              </p>
            ) : (
              <p className="mt-0.5 text-[12px] text-amber-700">Sin productos: agregale al menos uno</p>
            )
          ) : (
            <p className="mt-0.5 truncate text-[12px] text-gray-500">{item.category_name ?? 'Sin categoría'}</p>
          )}
          {item.sales_limit != null && (
            <p className="mt-0.5 text-[12px] tabular-nums text-gray-500">
              {limitUsageText(item.limit_usage ?? null, item.sales_limit)}
            </p>
          )}
          {/* Celular: precio y acciones debajo del nombre, así el nombre usa todo el ancho. */}
          <div className="mt-1.5 flex items-center justify-between gap-2 md:hidden">
            <div className="flex items-baseline gap-1.5">{price}</div>
            <div className="-mr-1.5 flex items-center gap-0.5">{actions}</div>
          </div>
        </div>

        <div className="hidden shrink-0 flex-col items-end text-right md:flex">{price}</div>
      </div>

      {/* Acciones: visibles al pasar el mouse en escritorio, siempre en pantallas táctiles. */}
      <div className="hidden shrink-0 items-center gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 md:flex">
        {actions}
      </div>
      <div className="ml-1 shrink-0">{toggle}</div>
    </div>
  )
}

type LimitUsage = NonNullable<WorkspaceProduct['limit_usage']>

/** "43 de 100 vendidas", o el desglose si el tope también lo ocupan combos o pedidos sin cobrar. */
export function limitUsageText(usage: LimitUsage | null, limit: number): string {
  const { sold, pending, in_combos: inCombos } = usage ?? { sold: 0, pending: 0, in_combos: 0 }
  if (!pending && !inCombos) return `${formatCount(sold)} de ${formatCount(limit)} vendidas`
  const parts = [
    `${formatCount(sold)} vendidas`,
    inCombos ? `${formatCount(inCombos)} en combos` : '',
    pending ? `${formatCount(pending)} sin cobrar` : '',
  ].filter(Boolean)
  return `${parts.join(' + ')} · ${formatCount(sold + pending + inCombos)} de ${formatCount(limit)}`
}

/** Campo "Tope de venta" de productos y combos (vacío = sin tope). */
export function SalesLimitField({
  value,
  onChange,
  usage,
  isCombo,
  disabled,
}: {
  value: string
  onChange: (value: string) => void
  /** Lo usado hasta ahora, si ya tenía tope. */
  usage: LimitUsage | null
  isCombo?: boolean
  disabled?: boolean
}) {
  return (
    <DrawerField
      label="Tope de venta"
      htmlFor="sales-limit"
      optional
      hint={
        <>
          {usage && Number(value) > 0 ? `${limitUsageText(usage, Number(value))}. ` : ''}Al llegar a esta cantidad se muestra como Agotado en la
          tienda. Cuenta también{isCombo ? '' : ' lo vendido dentro de combos,'} el efectivo sin retirar y los pagos en curso.
        </>
      }
    >
      <input
        id="sales-limit"
        type="text"
        inputMode="numeric"
        value={value}
        onChange={e => onChange(e.target.value.replace(/\D/g, '').slice(0, 7))}
        placeholder="Sin tope"
        disabled={disabled}
        className={fieldClass()}
      />
    </DrawerField>
  )
}
