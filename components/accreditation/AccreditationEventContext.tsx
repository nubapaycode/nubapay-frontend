'use client'

import { createContext, useCallback, useContext, useEffect, useState } from 'react'

import { AccreditationShell } from '@/components/accreditation/AccreditationShell'
import { Skeleton } from '@/components/ui/Skeleton'
import { type AccreditationEvent, fetchAccreditationEvent } from '@/lib/accreditation'
import { SkeletonRegion, TableSkeleton } from '@/components/organizer/skeletons'

type Ctx = {
  event: AccreditationEvent
  setEvent: (e: AccreditationEvent) => void
  reload: () => Promise<void>
}

const AccreditationEventCtx = createContext<Ctx | null>(null)

export function useAccreditationEvent(): Ctx {
  const ctx = useContext(AccreditationEventCtx)
  if (!ctx) throw new Error('useAccreditationEvent fuera de AccreditationEventProvider')
  return ctx
}

/** Carga el evento (con su config) una vez para todas las secciones y arma el marco del panel. */
export function AccreditationEventProvider({ eventId, children }: { eventId: string; children: React.ReactNode }) {
  const [event, setEvent] = useState<AccreditationEvent | null>(null)
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    const r = await fetchAccreditationEvent(eventId)
    if (r.ok) {
      setEvent(r.data)
      setError('')
    } else setError(r.error)
  }, [eventId])

  useEffect(() => {
    let cancelled = false
    void fetchAccreditationEvent(eventId).then(r => {
      if (cancelled) return
      if (r.ok) {
        setEvent(r.data)
        setError('')
      } else setError(r.error)
    })
    return () => {
      cancelled = true
    }
  }, [eventId])

  return (
    <AccreditationShell
      eventId={eventId}
      eventName={event?.name}
      viewer={event ? { membership: event.membership ?? 'owner', tools: event.membership === 'staff' ? (event.tools ?? null) : null } : undefined}
    >
      {event ? (
        <AccreditationEventCtx.Provider value={{ event, setEvent, reload }}>{children}</AccreditationEventCtx.Provider>
      ) : error ? (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      ) : (
        // La primera página del evento es Asistentes: el skeleton tiene su forma.
        <SkeletonRegion label="Cargando el evento" className="mx-auto max-w-6xl">
          <div className="mb-6 flex items-start justify-between gap-4">
            <Skeleton className="h-3.5 w-[min(460px,70%)]" />
            <Skeleton className="h-9 w-32 shrink-0 rounded-xl" />
          </div>
          <div className="mb-5 grid grid-cols-3 gap-3">
            {[0, 1, 2].map(i => (
              <div key={i} className="rounded-2xl border border-black/[0.07] bg-white px-4 py-3">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="mt-2 h-6 w-12" />
              </div>
            ))}
          </div>
          <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
            <Skeleton className="h-10 min-w-0 flex-1 rounded-xl" />
            <Skeleton className="h-10 w-64 shrink-0 rounded-xl" />
          </div>
          <TableSkeleton
            grid="md:grid-cols-[minmax(200px,1.4fr)_minmax(120px,1fr)_140px_110px_24px] md:gap-x-6"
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
      )}
    </AccreditationShell>
  )
}
