'use client'

import { SkeletonRegion, TableSkeleton } from '@/components/organizer/skeletons'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/utils'

/**
 * Skeletons del panel de acreditaciones, con la misma forma que cada pantalla cargada (como el de Resumen):
 * tarjetas de números con su anillo o barra, gráficos, barra de filtros y tablas.
 */

const cardClass = 'rounded-2xl border border-line bg-white shadow-card'

/** Título de la página con su botón de la derecha. */
export function HeadSkeleton({ action = true }: { action?: boolean }) {
  return (
    <div className="mb-6 flex items-center justify-between gap-4">
      <Skeleton className="h-7 w-40" />
      {action && <Skeleton className="h-9 w-28 shrink-0 rounded-xl" />}
    </div>
  )
}

/** Tarjetas de números. `ring`: índices con anillo a la derecha; `bar`: índices con barra abajo. */
export function StatCardsSkeleton({ count, ring = [], bar = [], cols }: { count: number; ring?: number[]; bar?: number[]; cols?: string }) {
  return (
    <div className={cn('grid gap-3', cols ?? (count === 4 ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-1 sm:grid-cols-3'))}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={cn(cardClass, 'flex min-h-[124px] items-center gap-3 p-4')}>
          <div className="flex min-w-0 flex-1 flex-col self-stretch">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-2.5 h-7 w-20" />
            <div className="mt-auto space-y-2 pt-3">
              {bar.includes(i) && <Skeleton className="h-1.5 w-full rounded-full" />}
              <Skeleton className="h-3 w-32" />
            </div>
          </div>
          {ring.includes(i) && <Skeleton className="size-[68px] shrink-0 rounded-full" />}
        </div>
      ))}
    </div>
  )
}

/** Buscador con filtros a la derecha. */
export function ToolbarSkeleton({ filters = ['w-24', 'w-20', 'w-28'] }: { filters?: string[] }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <Skeleton className="h-9 w-full rounded-xl sm:max-w-xs" />
      <div className="flex gap-1.5">
        {filters.map((w, i) => (
          <Skeleton key={i} className={cn('h-8 rounded-lg', w)} />
        ))}
      </div>
    </div>
  )
}

function ChartSkeleton({ bars }: { bars: number }) {
  return (
    <div className={cn(cardClass, 'p-5')}>
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-4 w-44" />
          <Skeleton className="h-3 w-24" />
        </div>
        <Skeleton className="h-3 w-32" />
      </div>
      <div className="mt-6 flex h-44 items-end gap-1.5">
        {Array.from({ length: bars }, (_, i) => (
          <Skeleton key={i} className="flex-1 rounded-b-none rounded-t-[4px]" style={{ height: `${25 + ((i * 37) % 70)}%` }} />
        ))}
      </div>
    </div>
  )
}

/** Resumen: números, dos gráficos y las dos listas. */
export function SummarySkeleton() {
  return (
    <SkeletonRegion label="Cargando el resumen" className="space-y-4">
      <StatCardsSkeleton count={4} ring={[1]} bar={[0]} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <ChartSkeleton bars={18} />
        <ChartSkeleton bars={10} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {[0, 1].map(i => (
          <div key={i} className={cn(cardClass, 'space-y-4 p-5')}>
            <Skeleton className="h-4 w-36" />
            {[0, 1, 2, 3].map(j =>
              i === 0 ? (
                <div key={j} className="space-y-1.5">
                  <Skeleton className="h-3 w-40" />
                  <Skeleton className="h-2 w-full rounded-full" />
                </div>
              ) : (
                <div key={j} className="flex items-center gap-3">
                  <Skeleton className="size-8 rounded-full" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-36" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                  <Skeleton className="h-3 w-16" />
                </div>
              ),
            )}
          </div>
        ))}
      </div>
    </SkeletonRegion>
  )
}

const ATTENDEES_GRID = 'md:grid-cols-[minmax(200px,1.4fr)_minmax(120px,1fr)_140px_110px_24px] md:gap-x-6'

/** Asistentes: tres tarjetas, buscador con filtros y la tabla. */
export function AttendeesPageSkeleton() {
  return (
    <SkeletonRegion label="Cargando asistentes" className="space-y-5">
      <StatCardsSkeleton count={3} ring={[2]} bar={[0, 1]} />
      <ToolbarSkeleton />
      <TableSkeleton
        grid={ATTENDEES_GRID}
        rows={6}
        header={['w-16', 'w-20', 'w-14', 'w-12', '']}
        cells={[
          { type: 'stack', w: ['w-28', 'w-36', 'w-24'], w2: ['w-40', 'w-32', 'w-44'] },
          { type: 'text', w: ['w-24', 'w-16', 'w-28'] },
          { type: 'text', w: 'w-24' },
          { type: 'pill', w: ['w-20', 'w-16'] },
          { type: 'dots' },
        ]}
      />
    </SkeletonRegion>
  )
}

/** Empresas: cuatro tarjetas, filtros y la tabla. */
export function RosterPageSkeleton({ stats = true }: { stats?: boolean }) {
  return (
    <SkeletonRegion label="Cargando empresas" className="space-y-5">
      {stats && <StatCardsSkeleton count={4} ring={[1]} />}
      <ToolbarSkeleton filters={['w-16', 'w-44', 'w-24']} />
      <TableSkeleton
        grid="md:grid-cols-[minmax(0,1fr)_150px_80px_80px_20px] md:gap-x-4"
        rows={5}
        cells={[
          { type: 'stack', w: ['w-40', 'w-32', 'w-48'], w2: ['w-56', 'w-44', 'w-64'] },
          { type: 'text', w: 'w-24' },
          { type: 'text', w: 'w-8' },
          { type: 'text', w: 'w-8' },
          { type: 'empty' },
        ]}
      />
    </SkeletonRegion>
  )
}

/** Asistencia del personal: tres tarjetas, filtros y la tabla. */
export function AttendancePageSkeleton() {
  return (
    <SkeletonRegion label="Cargando la asistencia" className="space-y-5">
      <StatCardsSkeleton count={3} ring={[0]} bar={[1, 2]} />
      <ToolbarSkeleton filters={['w-20', 'w-16', 'w-16', 'w-24']} />
      <TableSkeleton
        grid="md:grid-cols-[minmax(0,1.6fr)_110px_minmax(0,1fr)_150px_110px] md:gap-x-4"
        rows={6}
        cells={[
          { type: 'stack', w: ['w-40', 'w-32', 'w-48'], w2: ['w-28', 'w-36', 'w-24'] },
          { type: 'text', w: 'w-20' },
          { type: 'text', w: 'w-28' },
          { type: 'text', w: 'w-24' },
          { type: 'pill', w: ['w-20', 'w-24'] },
        ]}
      />
    </SkeletonRegion>
  )
}

/** Ajustes (Evento, Formulario): secciones con el título a la izquierda y los campos en una tarjeta. */
export function SettingsPageSkeleton() {
  return (
    <SkeletonRegion label="Cargando" className="space-y-8">
      {[3, 2, 2].map((fields, i) => (
        <div key={i} className="grid gap-4 md:grid-cols-[240px_minmax(0,1fr)] md:gap-8">
          <div className="space-y-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-3 w-48" />
          </div>
          <div className={cn(cardClass, 'space-y-4 p-5')}>
            {Array.from({ length: fields }, (_, j) => (
              <div key={j} className="space-y-2">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-10 w-full rounded-xl" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </SkeletonRegion>
  )
}

/** Control de acceso: el buscador grande y el resultado. */
export function AccessPageSkeleton() {
  return (
    <SkeletonRegion label="Cargando el control" className="space-y-4">
      <Skeleton className="h-14 w-full rounded-2xl" />
      <div className={cn(cardClass, 'p-5')}>
        <div className="flex items-start gap-4">
          <Skeleton className="size-14 shrink-0 rounded-xl" />
          <div className="flex-1 space-y-2.5 pt-1">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-3.5 w-64" />
          </div>
        </div>
      </div>
    </SkeletonRegion>
  )
}

/** Mientras carga el evento: la forma de la página a la que se entra. */
export function EventRouteSkeleton({ segment }: { segment: string }) {
  const body =
    segment === 'asistentes' ? (
      <AttendeesPageSkeleton />
    ) : segment === 'personal' ? (
      <RosterPageSkeleton />
    ) : segment === 'asistencia-personal' ? (
      <AttendancePageSkeleton />
    ) : segment === 'control' ? (
      <AccessPageSkeleton />
    ) : segment === 'evento' || segment === 'formulario' ? (
      <SettingsPageSkeleton />
    ) : (
      <SummarySkeleton />
    )
  return (
    <div className="mx-auto max-w-6xl">
      <HeadSkeleton action={segment !== 'control' && segment !== 'evento'} />
      {body}
    </div>
  )
}
