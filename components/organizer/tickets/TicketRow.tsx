'use client'

import { GripVertical } from 'lucide-react'

import { Money, formatCount } from '@/components/organizer/dashboard/AnimatedNumber'
import { ToggleSwitch } from '@/components/organizer/BlocksView'
import { CardMenu, StatusPill, spacesLabel, ticketAvailability, type TicketLike } from '@/components/organizer/tickets/TicketCard'
import { ParkingIcon } from '@/lib/parkingIcons'
import { cn } from '@/lib/utils'

/** Columnas compartidas por el encabezado y las filas (desde md). */
export const TICKET_ROW_GRID = 'md:grid md:grid-cols-[16px_minmax(160px,1.3fr)_minmax(150px,1fr)_88px_112px_28px] md:items-center md:gap-x-4'

/** Encabezado de la tabla de tipos. */
export function TicketRowHeader({ variant = 'event' }: { variant?: 'event' | 'account' }) {
  return (
    <div
      className={cn(
        'hidden rounded-t-2xl border border-b-0 border-line bg-gray-50/70 px-4 py-2.5 text-[11px] font-medium text-gray-400',
        TICKET_ROW_GRID,
      )}
    >
      <span />
      <span>Vehículo</span>
      <span>{variant === 'account' ? 'Lugares' : 'Ocupación'}</span>
      <span className="text-right">Precio</span>
      <span>Venta</span>
      <span />
    </div>
  )
}

/**
 * Fila compacta de un tipo (parking): para listas largas, se ven muchos a la vez y se reordenan arrastrando.
 * Mismos datos y acciones que la card.
 */
export function TicketRow({
  ticket: t,
  actions,
  dragging,
  dragHandleProps,
  variant = 'event',
}: {
  ticket: TicketLike
  variant?: 'event' | 'account'
  actions: {
    toggling: boolean
    onToggle: () => void
    onEdit: () => void
    onDuplicate?: () => void
    onMoveUp?: () => void
    onMoveDown?: () => void
    onDelete: () => void
  }
  dragging?: boolean
  dragHandleProps?: React.HTMLAttributes<HTMLSpanElement>
}) {
  const { soldOut, pct, low, limit } = ticketAvailability(t)
  const spaces = spacesLabel(t)
  const isAccount = variant === 'account'
  // "En venta" ya lo dice el switch: el badge solo aparece cuando hay algo para avisar.
  const showPill = !isAccount && t.is_active && (soldOut || low)

  return (
    <div
      className={cn(
        'group grid grid-cols-[minmax(0,1fr)_auto_auto_auto] items-center gap-x-3 gap-y-2 px-4 py-3 transition-[background-color,opacity] hover:bg-gray-50/60 md:py-2.5',
        TICKET_ROW_GRID,
        !t.is_active && 'text-gray-500',
        dragging && 'opacity-40',
      )}
    >
      {/* Asa */}
      <span className="hidden md:block">
        {dragHandleProps && (
          <span
            {...dragHandleProps}
            title="Arrastrá para reordenar"
            className="-ml-1 flex cursor-grab rounded p-0.5 text-gray-300 transition-colors hover:text-gray-500 active:cursor-grabbing"
          >
            <GripVertical size={14} strokeWidth={1.75} aria-hidden />
          </span>
        )}
      </span>

      {/* Vehículo */}
      <button type="button" onClick={actions.onEdit} className="flex min-w-0 items-center gap-2.5 text-left">
        <span
          className={cn(
            'flex size-8 shrink-0 items-center justify-center rounded-lg bg-gray-100',
            t.is_active ? 'text-gray-700' : 'text-gray-400',
          )}
          aria-hidden
        >
          <ParkingIcon iconKey={t.icon} size={16} strokeWidth={1.75} />
        </span>
        <span className="min-w-0">
          <span className="flex items-center gap-2">
            <span className={cn('truncate text-[13px] font-medium', t.is_active ? 'text-gray-900' : 'text-gray-500')}>{t.name}</span>
            {showPill && <StatusPill t={t} />}
          </span>
          {(spaces || t.description) && (
            <span className="block truncate text-[11.5px] text-gray-400">{[spaces, t.description].filter(Boolean).join(' · ')}</span>
          )}
        </span>
      </button>

      {/* Ocupación: en mobile va en su propia línea, abajo */}
      <div className="order-last col-span-full min-w-0 md:order-none md:col-span-1">
        {isAccount ? (
          <p className="text-[12px] text-gray-500">
            {t.stock == null ? (
              'Sin límite de lugares por evento'
            ) : (
              <>
                <span className="font-medium tabular-nums text-gray-900">{formatCount(t.stock)}</span> lugares por evento
              </>
            )}
          </p>
        ) : (
          <>
            <p className={cn('text-[12px] tabular-nums', soldOut ? 'font-medium text-red-600' : 'text-gray-500')}>
              <span className={cn('font-medium', soldOut ? 'text-red-600' : 'text-gray-900')}>{formatCount(t.sold)}</span>
              {limit == null ? ' · sin límite' : ` de ${formatCount(limit)}`}
              {t.sold > 0 && (
                <span className="text-gray-400">
                  {' · '}
                  <Money value={t.revenue ?? 0} /> · {formatCount(t.redeemed ?? 0)} ingresaron
                </span>
              )}
            </p>
            <div className="mt-1.5 h-1 max-w-[180px] overflow-hidden rounded-full bg-gray-100">
              {limit != null && (
                <div
                  className={cn('h-full rounded-full', soldOut ? 'bg-red-500' : low ? 'bg-amber-400' : 'bg-gray-900')}
                  style={{ width: `${Math.max(pct, t.sold ? 2 : 0)}%` }}
                />
              )}
            </div>
          </>
        )}
      </div>

      {/* Precio */}
      <Money value={t.price || 0} className="text-right text-[13px] font-medium tabular-nums text-gray-900" />

      {/* Venta */}
      <label className="flex items-center gap-2 text-[12px] text-gray-500">
        <ToggleSwitch checked={t.is_active} disabled={actions.toggling} onChange={actions.onToggle} />
        <span className="sr-only">{t.is_active ? `Pausar ${t.name}` : `Poner en venta ${t.name}`}</span>
        <span className="hidden whitespace-nowrap md:inline" aria-hidden>
          {t.is_active ? 'En venta' : 'Pausado'}
        </span>
      </label>

      {/* Menú */}
      <div className="flex justify-end">
        <CardMenu
          name={t.name}
          onEdit={actions.onEdit}
          onDuplicate={actions.onDuplicate}
          onMoveUp={actions.onMoveUp}
          onMoveDown={actions.onMoveDown}
          onDelete={actions.onDelete}
        />
      </div>
    </div>
  )
}
