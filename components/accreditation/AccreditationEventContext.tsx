'use client'

import { createContext, useCallback, useContext, useEffect, useState } from 'react'

import { AccreditationShell } from '@/components/accreditation/AccreditationShell'
import { Spinner } from '@/components/ui/Spinner'
import { type AccreditationEvent, fetchAccreditationEvent } from '@/lib/accreditation'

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
        <div className="flex min-h-[40vh] items-center justify-center">
          <Spinner size="lg" className="text-gray-900" />
        </div>
      )}
    </AccreditationShell>
  )
}
