import { cn } from '@/lib/utils'

/** Bloque gris que late mientras carga el contenido que va en su lugar. */
export function Skeleton({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return <div aria-hidden className={cn('animate-pulse rounded-lg bg-gray-100', className)} style={style} />
}

type PageSkeletonVariant = 'list' | 'rows' | 'form' | 'cards'

interface PageSkeletonProps {
  /**
   * - `list`: buscador y filas en una tarjeta (catálogo, cortesías…).
   * - `rows`: solo las filas, para cuando la página ya muestra su encabezado y lo que carga es la lista.
   * - `form`: secciones con campos (configuración, pasarelas de pago…).
   * - `cards`: grilla de tarjetas (métodos de pago, eventos…).
   */
  variant?: PageSkeletonVariant
  /** Título, bajada y botón de la página. */
  header?: boolean
  /** Cantidad de filas (`list`/`rows`) o de tarjetas (`cards`). */
  count?: number
  /** Filas con miniatura a la izquierda (productos, personas). */
  withThumb?: boolean
  /** Texto para lectores de pantalla. */
  label?: string
  className?: string
}

const CARD = 'rounded-2xl border border-line bg-white shadow-card'

/** Esqueleto de página con la forma del contenido que está por aparecer. */
export function PageSkeleton({
  variant = 'list',
  header = true,
  count,
  withThumb = false,
  label = 'Cargando…',
  className,
}: PageSkeletonProps) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className={cn('w-full min-w-0', className)}>
      {header && variant !== 'rows' && (
        <div className="mb-6 flex items-start justify-between gap-4">
          <div className="space-y-2.5">
            <Skeleton className="h-7 w-44" />
            <Skeleton className="h-4 w-72 max-w-[60vw]" />
          </div>
          <Skeleton className="h-9 w-28 shrink-0 rounded-xl" />
        </div>
      )}

      {variant === 'list' && (
        <>
          <div className="mb-4 flex gap-2">
            <Skeleton className="h-10 flex-1 rounded-xl" />
            <Skeleton className="h-10 w-32 rounded-xl" />
          </div>
          <Rows count={count ?? 6} withThumb={withThumb} card />
        </>
      )}

      {variant === 'rows' && <Rows count={count ?? 5} withThumb={withThumb} />}

      {variant === 'form' && (
        <div className="space-y-4">
          {[4, 3].map((fields, s) => (
            <div key={s} className={cn(CARD, 'space-y-5 p-5')}>
              <div className="space-y-2">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-3.5 w-64 max-w-full" />
              </div>
              {Array.from({ length: fields }, (_, f) => (
                <div key={f} className="space-y-2">
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="h-10 w-full rounded-xl" />
                </div>
              ))}
            </div>
          ))}
          <Skeleton className="h-10 w-36 rounded-xl" />
        </div>
      )}

      {variant === 'cards' && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: count ?? 3 }, (_, i) => (
            <div key={i} className={cn(CARD, 'flex items-start gap-4 p-5')}>
              <Skeleton className="size-10 shrink-0 rounded-xl" />
              <div className="flex-1 space-y-2.5 pt-0.5">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3.5 w-full" />
                <Skeleton className="h-3.5 w-2/3" />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function Rows({ count, withThumb, card = false }: { count: number; withThumb: boolean; card?: boolean }) {
  // Anchos que varían un poco por fila, para que no se lea como una grilla de bloques iguales.
  const widths = ['w-2/5', 'w-1/3', 'w-1/2', 'w-2/5', 'w-1/4', 'w-1/3']
  return (
    <div className={cn('divide-y divide-gray-100', card && CARD)}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3.5">
          {withThumb && <Skeleton className="size-10 shrink-0 rounded-xl" />}
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className={cn('h-4', widths[i % widths.length])} />
            <Skeleton className="h-3 w-24" />
          </div>
          <Skeleton className="h-4 w-16 shrink-0" />
        </div>
      ))}
    </div>
  )
}
