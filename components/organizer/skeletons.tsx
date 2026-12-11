import type { ReactNode } from 'react'

import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/utils'

/**
 * Piezas para armar skeletons con la forma real de cada herramienta: la misma grilla de columnas, las mismas
 * tarjetas y la misma barra de filtros que la pantalla cargada, así no salta nada al llegar los datos.
 */

export const SKELETON_CARD = 'rounded-2xl border border-line bg-white shadow-card'

/** Ancho que cambia según la fila, para que la tabla no se lea como bloques iguales. */
type W = string | string[]
const pick = (w: W, i: number) => (Array.isArray(w) ? w[i % w.length] : w)

export type SkeletonCell =
  /** Una línea de texto. */
  | { type: 'text'; w: W; align?: 'right'; className?: string }
  /** Dos líneas (título y bajada), con avatar redondo o miniatura cuadrada opcional. */
  | { type: 'stack'; w: W; w2: W; avatar?: 'round' | 'square'; size?: number; align?: 'right' }
  /** Etiqueta de estado. */
  | { type: 'pill'; w?: W; align?: 'right' }
  /** Texto con barrita de progreso debajo. */
  | { type: 'bar'; w?: W }
  | { type: 'check' }
  /** Casilla y un texto corto (nº de pedido). */
  | { type: 'checkText'; w: W }
  | { type: 'switch' }
  | { type: 'dots'; align?: 'right' }
  | { type: 'grip' }
  | { type: 'empty' }

function Cell({ cell, i }: { cell: SkeletonCell; i: number }) {
  const right = 'align' in cell && cell.align === 'right' ? 'justify-self-end' : ''
  switch (cell.type) {
    case 'text':
      return <Skeleton className={cn('h-3.5', pick(cell.w, i), right, cell.className)} />
    case 'stack':
      return (
        <div className={cn('flex min-w-0 items-center gap-2.5', right)}>
          {cell.avatar && (
            <Skeleton
              className={cn('shrink-0', cell.avatar === 'round' ? 'rounded-full' : 'rounded-lg')}
              style={{ width: cell.size ?? 28, height: cell.size ?? 28 }}
            />
          )}
          <div className={cn('min-w-0 flex-1 space-y-1.5', right && 'flex flex-col items-end')}>
            <Skeleton className={cn('h-3.5', pick(cell.w, i))} />
            <Skeleton className={cn('h-2.5', pick(cell.w2, i))} />
          </div>
        </div>
      )
    case 'pill':
      return <Skeleton className={cn('h-5 rounded-md', pick(cell.w ?? 'w-16', i), right)} />
    case 'bar':
      return (
        <div className="min-w-0 space-y-1.5">
          <Skeleton className={cn('h-3', pick(cell.w ?? 'w-20', i))} />
          <Skeleton className="h-1 w-full max-w-[120px] rounded-full" />
        </div>
      )
    case 'check':
      return <Skeleton className="size-4 rounded" />
    case 'checkText':
      return (
        <div className="flex items-center gap-3">
          <Skeleton className="size-4 shrink-0 rounded" />
          <Skeleton className={cn('h-3.5', pick(cell.w, i))} />
        </div>
      )
    case 'switch':
      return <Skeleton className="h-5 w-9 rounded-full" />
    case 'dots':
      return <Skeleton className={cn('size-6 rounded-lg', right || 'justify-self-end')} />
    case 'grip':
      return <Skeleton className="h-4 w-2.5 rounded-sm" />
    case 'empty':
      return <span />
  }
}

/**
 * Tabla con encabezado y filas en la grilla de la herramienta (`grid` son las clases `md:grid-cols-[…]` que ya usa
 * la tabla real). En celular cada fila se apila: la celda principal y la última a la derecha.
 */
export function TableSkeleton({
  grid,
  cells,
  header,
  rows = 7,
  mobile,
  className,
  rowClassName = 'py-3',
  bare = false,
}: {
  grid: string
  cells: SkeletonCell[]
  /** Anchos de las etiquetas del encabezado (una por columna; `''` deja la columna sin etiqueta). Sin esto, no hay encabezado. */
  header?: string[]
  rows?: number
  /** Celda que se muestra en celular (por defecto, la primera de tipo `stack` o la primera). */
  mobile?: SkeletonCell
  className?: string
  rowClassName?: string
  /** Sin tarjeta alrededor (cuando la página ya pone la suya). */
  bare?: boolean
}) {
  const main = mobile ?? cells.find(c => c.type === 'stack') ?? cells[0]
  return (
    <div className={cn(!bare && SKELETON_CARD, 'overflow-hidden', className)}>
      {header && (
        <div className={cn('hidden gap-3 border-b border-gray-100 bg-gray-50/70 px-4 py-3 md:grid md:items-center', grid)}>
          {header.map((w, c) => {
            const right = 'align' in cells[c] && (cells[c] as { align?: string }).align === 'right'
            return w ? <Skeleton key={c} className={cn('h-2.5', w, right && 'justify-self-end')} /> : <span key={c} />
          })}
        </div>
      )}
      <ul className="divide-y divide-gray-100">
        {Array.from({ length: rows }, (_, i) => (
          <li key={i} className={cn('px-4', rowClassName)}>
            <div className={cn('hidden gap-3 md:grid md:items-center', grid)}>
              {cells.map((cell, c) => (
                <Cell key={c} cell={cell} i={i} />
              ))}
            </div>
            <div className="flex items-center justify-between gap-4 md:hidden">
              <div className="min-w-0 flex-1">
                <Cell cell={main} i={i} />
              </div>
              <Skeleton className="h-3.5 w-14 shrink-0" />
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Fila de tarjetas con un número (resúmenes arriba de las tablas). */
export function StatCardsSkeleton({
  count = 4,
  className,
  cardClassName = 'rounded-2xl px-5 py-4',
  valueClassName = 'h-6 w-24',
  sub = true,
}: {
  count?: number
  className?: string
  cardClassName?: string
  valueClassName?: string
  sub?: boolean
}) {
  return (
    <div className={cn('grid grid-cols-2 gap-3', count === 3 ? 'md:grid-cols-3' : 'md:grid-cols-4', className)}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={cn('flex min-w-0 flex-col border border-line bg-white shadow-card', cardClassName)}>
          <Skeleton className="h-3 w-20" />
          <Skeleton className={cn('mt-2.5', valueClassName)} />
          {sub && <Skeleton className="mt-2 h-2.5 w-28" />}
        </div>
      ))}
    </div>
  )
}

/** Barra de búsqueda y botones de filtro. `buttons` son los anchos de cada botón. */
export function ToolbarSkeleton({ search = true, buttons = [], className }: { search?: boolean; buttons?: string[]; className?: string }) {
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      {search && <Skeleton className="h-9 min-w-[220px] flex-1 rounded-xl" />}
      {!search && <span className="flex-1" />}
      {buttons.map((w, i) => (
        <Skeleton key={i} className={cn('h-9 rounded-xl', w)} />
      ))}
    </div>
  )
}

/** Pestañas con subrayado (Lotes / A nombre, Productos / Combos…). */
export function TabsSkeleton({ tabs = ['w-16', 'w-20'], actions = [], className }: { tabs?: string[]; actions?: string[]; className?: string }) {
  return (
    <div className={cn('flex items-center justify-between gap-3 border-b border-gray-200', className)}>
      <div className="flex gap-6">
        {tabs.map((w, i) => (
          <div key={i} className="pb-3 pt-1">
            <Skeleton className={cn('h-3.5', w)} />
          </div>
        ))}
      </div>
      {actions.length > 0 && (
        <div className="flex gap-2 pb-2">
          {actions.map((w, i) => (
            <Skeleton key={i} className={cn('h-9 rounded-xl', w)} />
          ))}
        </div>
      )}
    </div>
  )
}

/** Sección de configuración: ícono, título y bajada, y los campos. Mismo armado que Configuración › General. */
export function SettingsSectionSkeleton({ fields = 3, children }: { fields?: number; children?: ReactNode }) {
  return (
    <section className={cn(SKELETON_CARD, 'p-5 md:p-6')}>
      <div className="mb-5 flex items-start gap-3">
        <Skeleton className="size-9 shrink-0 rounded-xl" />
        <div className="flex-1 space-y-2 pt-0.5">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3 w-64 max-w-full" />
        </div>
      </div>
      {children ?? (
        <div className="space-y-4">
          {Array.from({ length: fields }, (_, f) => (
            <div key={f} className="space-y-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-10 w-full rounded-xl" />
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

/** Envoltorio accesible: anuncia la carga una sola vez y oculta los bloques a los lectores de pantalla. */
export function SkeletonRegion({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className={cn('w-full min-w-0', className)}>
      {children}
    </div>
  )
}

/**
 * Tarjeta de formulario como las de Configuración y las pasarelas: encabezado con ícono, título y bajada separado
 * por una línea, campos (con un textarea opcional y una fila de dos columnas) y filas con interruptor.
 */
export function FormCardSkeleton({
  header = true,
  fields = 0,
  textarea = false,
  pair = false,
  toggles = 0,
  links = 0,
}: {
  header?: boolean
  fields?: number
  /** El segundo campo es un textarea. */
  textarea?: boolean
  /** Al final, dos campos lado a lado (fechas). */
  pair?: boolean
  toggles?: number
  /** Filas con ícono, texto y flecha (links). */
  links?: number
}) {
  return (
    <section className={cn(SKELETON_CARD, 'overflow-hidden')}>
      {header && (
        <div className="flex items-center gap-3 border-b border-gray-100 px-5 py-4">
          <Skeleton className="size-8 shrink-0 rounded-lg" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3.5 w-40" />
            <Skeleton className="h-3 w-56 max-w-full" />
          </div>
        </div>
      )}
      {(fields > 0 || pair) && (
        <div className="space-y-4 px-5 py-5">
          {Array.from({ length: fields }, (_, f) => (
            <div key={f} className="space-y-2">
              <Skeleton className={cn('h-3', ['w-28', 'w-20', 'w-24'][f % 3])} />
              <Skeleton className={cn('w-full rounded-xl', textarea && f === 1 ? 'h-24' : 'h-10')} />
            </div>
          ))}
          {pair && (
            <div className="grid gap-4 sm:grid-cols-2">
              {[0, 1].map(k => (
                <div key={k} className="space-y-2">
                  <Skeleton className="h-3 w-16" />
                  <Skeleton className="h-10 w-full rounded-xl" />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {toggles > 0 && (
        <ul className={cn('divide-y divide-gray-100', (fields > 0 || pair || header) && 'border-t border-gray-100')}>
          {Array.from({ length: toggles }, (_, t) => (
            <li key={t} className="flex items-center justify-between gap-4 px-5 py-4">
              <div className="min-w-0 flex-1 space-y-1.5">
                <Skeleton className={cn('h-3.5', ['w-44', 'w-28', 'w-52'][t % 3])} />
                <Skeleton className="h-3 w-[min(320px,80%)]" />
              </div>
              <Skeleton className="h-6 w-11 shrink-0 rounded-full" />
            </li>
          ))}
        </ul>
      )}
      {links > 0 && (
        <ul className={cn('divide-y divide-gray-100', header && 'border-t border-gray-100')}>
          {Array.from({ length: links }, (_, l) => (
            <li key={l} className="flex items-center gap-3 px-5 py-3.5">
              <Skeleton className="size-4 shrink-0 rounded" />
              <Skeleton className={cn('h-3.5', ['w-36', 'w-44', 'w-28'][l % 3])} />
              <span className="flex-1" />
              <Skeleton className="size-4 rounded" />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** Encabezado de una pasarela de pago: logo, nombre y bajada. */
export function GatewayHeaderSkeleton() {
  return (
    <div className="flex items-center gap-3">
      <Skeleton className="size-9 shrink-0 rounded-xl" />
      <div className="space-y-1.5">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-3 w-52" />
      </div>
    </div>
  )
}
