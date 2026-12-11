import { Skeleton } from '@/components/ui/Skeleton'

const CARD = 'rounded-2xl border border-line bg-white shadow-card'

function PanelSkeleton({
  title,
  aside,
  children,
  className,
}: {
  title: string
  aside?: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={`${CARD} h-full p-5 ${className ?? ''}`}>
      <header className="mb-4 flex items-center justify-between gap-3">
        <Skeleton className={`h-3.5 ${title}`} />
        {aside && <Skeleton className={`h-3 ${aside}`} />}
      </header>
      {children}
    </section>
  )
}

/** Filas tipo lista (métodos de pago, más vendidos): punto, nombre, cantidad y monto. */
function ListRows({ widths, numbered }: { widths: string[]; numbered?: boolean }) {
  return (
    <div className="flex flex-col gap-1">
      {widths.map((w, i) => (
        <div key={i} className="flex items-center gap-3 px-2.5 py-2">
          {numbered ? <Skeleton className="h-3 w-3" /> : <Skeleton className="size-2.5 rounded-[3px]" />}
          <Skeleton className={`h-3.5 ${w}`} />
          <span className="flex-1" />
          <Skeleton className="h-3 w-10" />
          <Skeleton className="h-3.5 w-16" />
        </div>
      ))}
    </div>
  )
}

// Curva de muestra del gráfico (proporciones de 0 a 1), solo para dar la forma.
const CURVE = [0.18, 0.22, 0.2, 0.34, 0.3, 0.46, 0.42, 0.58, 0.52, 0.66, 0.6, 0.74, 0.7, 0.62, 0.68]
const LIVE = [2, 3, 2, 4, 3, 5, 4, 3, 6, 4, 5, 3, 4, 6, 5, 7, 4, 5, 6, 4, 3, 5, 6, 7, 5, 4, 6, 5, 7, 8]

function ChartSkeleton() {
  const w = 1000
  const h = 210
  const pts = CURVE.map((v, i) => [(i / (CURVE.length - 1)) * w, h - v * (h - 20)] as const)
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  return (
    <div className="relative h-[250px] pb-[26px] pl-[52px] pr-2 pt-3">
      <div className="absolute left-0 top-3 flex h-[211px] flex-col justify-between">
        {[0, 1, 2].map(i => (
          <Skeleton key={i} className="h-2.5 w-9" />
        ))}
      </div>
      <div className="relative h-full w-full">
        {[0, 1, 2].map(i => (
          <div key={i} className="absolute inset-x-0 border-t border-dashed border-gray-100" style={{ top: `${i * 50}%` }} />
        ))}
        <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full animate-pulse" aria-hidden>
          <path d={`${line} L${w},${h} L0,${h} Z`} fill="#f3f4f6" />
          <path d={line} fill="none" stroke="#e5e7eb" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        </svg>
      </div>
      <div className="absolute inset-x-[52px] bottom-0 flex justify-between">
        {[0, 1, 2, 3, 4, 5].map(i => (
          <Skeleton key={i} className="h-2.5 w-8" />
        ))}
      </div>
    </div>
  )
}

/** Misma forma que el Dashboard cargado (encabezado, filtros, métricas, gráfico y paneles), así no salta al llegar los datos. */
export function DashboardSkeleton({ pageTitleClass = '' }: { pageTitleClass?: string }) {
  return (
    <div className="mx-auto max-w-[1180px]" role="status" aria-label="Cargando métricas">
      {/* Encabezado */}
      <header className="mb-5 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0 flex-1">
          <Skeleton className={`mb-2.5 h-3 w-20 ${pageTitleClass}`} />
          <Skeleton className="h-6 w-[min(420px,85%)] md:h-7" />
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="size-8 rounded-xl" />
          <Skeleton className="size-8 rounded-xl" />
        </div>
      </header>

      {/* Filtros */}
      <div className="mb-4 flex items-center gap-2 py-2.5">
        <Skeleton className="h-9 w-40 rounded-xl" />
        <Skeleton className="h-9 w-44 rounded-xl" />
      </div>

      {/* Métricas */}
      <div className="mb-3 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[0, 1, 2, 3].map(i => (
          <div key={i} className={`${CARD} flex min-w-0 flex-col px-5 py-4`}>
            <div className="flex min-h-5 items-center justify-between gap-2">
              <Skeleton className="h-3 w-20" />
              {i < 3 && <Skeleton className="h-4 w-10 rounded-md" />}
            </div>
            <div className="mt-2.5 flex items-end justify-between gap-3">
              <Skeleton className="h-[26px] w-24" />
              <Skeleton className="hidden h-8 w-20 sm:block" />
            </div>
            <Skeleton className="mt-2 h-3 w-16" />
          </div>
        ))}
      </div>

      {/* Gráfico */}
      <section className={`${CARD} mb-4 px-5 pb-4 pt-4`}>
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <Skeleton className="h-4 w-36" />
            <Skeleton className="mt-1.5 h-3 w-52" />
          </div>
          <Skeleton className="h-8 w-[60px] rounded-lg" />
        </div>
        <ChartSkeleton />
      </section>

      {/* Paneles */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <PanelSkeleton title="w-28" aside="w-24">
            <div className="flex flex-col items-center gap-5 sm:flex-row sm:gap-8">
              <div className="relative size-[176px] shrink-0 animate-pulse rounded-full bg-gray-100">
                <div className="absolute inset-[26px] rounded-full bg-white" />
              </div>
              <div className="w-full min-w-0 flex-1">
                <ListRows widths={['w-28', 'w-20', 'w-16']} />
              </div>
            </div>
          </PanelSkeleton>
        </div>
        <PanelSkeleton title="w-24">
          <div className="mb-4 grid grid-cols-2 gap-3">
            {[0, 1].map(i => (
              <div key={i}>
                <Skeleton className="h-2.5 w-16" />
                <Skeleton className="mt-2 h-5 w-20" />
              </div>
            ))}
          </div>
          <div className="flex h-14 items-end gap-[3px]">
            {LIVE.map((n, i) => (
              <Skeleton key={i} className="flex-1 rounded-[2px]" style={{ height: `${(n / 8) * 100}%` }} />
            ))}
          </div>
          <div className="mt-1.5 flex justify-between">
            <Skeleton className="h-2.5 w-14" />
            <Skeleton className="h-2.5 w-8" />
          </div>
        </PanelSkeleton>
        <div className="lg:col-span-2">
          <PanelSkeleton title="w-32" aside="w-20">
            <ListRows widths={['w-40', 'w-32', 'w-36', 'w-24', 'w-28']} numbered />
          </PanelSkeleton>
        </div>
        <PanelSkeleton title="w-36" aside="w-16">
          <ul className="flex flex-col gap-3">
            {[0, 1, 2, 3].map(i => (
              <li key={i}>
                <div className="mb-1.5 flex items-center gap-2">
                  <Skeleton className="size-2 rounded-full" />
                  <Skeleton className="h-3.5 w-20" />
                  <span className="flex-1" />
                  <Skeleton className="h-3.5 w-6" />
                  <Skeleton className="h-3 w-7" />
                </div>
                <Skeleton className="ml-4 h-1 rounded-full" />
              </li>
            ))}
          </ul>
        </PanelSkeleton>
      </div>
    </div>
  )
}
