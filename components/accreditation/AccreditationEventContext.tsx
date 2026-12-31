'use client'

import { usePathname } from 'next/navigation'
import { createContext, useCallback, useContext, useEffect, useState } from 'react'

import { AccreditationShell } from '@/components/accreditation/AccreditationShell'
import { type AccreditationEvent, fetchAccreditationEvent } from '@/lib/accreditation'
import { attendeeListFor } from '@/lib/attendeeList'
import { accessRosterFor } from '@/lib/accessRoster'
import { doorRosterFor } from '@/lib/doorRoster'
import { EventRouteSkeleton } from '@/components/accreditation/skeletons'

type Ctx = { event: AccreditationEvent; setEvent: (e: AccreditationEvent) => void; reload: () => Promise<void> }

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
  const pathname = usePathname() ?? ''
  const segment = pathname.split('/')[3] ?? 'resumen'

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

  // La lista de asistencia se empieza a bajar junto con el evento, sin esperarlo.
  const prefetchDoor = segment === 'escaner'
  useEffect(() => {
    if (prefetchDoor) void doorRosterFor(eventId).sync()
  }, [eventId, prefetchDoor])

  // Lo mismo con la nómina del control de acceso.
  const prefetchAccess = segment === 'control'
  useEffect(() => {
    if (prefetchAccess) void accessRosterFor(eventId).sync()
  }, [eventId, prefetchAccess])

  // Lo mismo con la tabla de asistentes.
  const prefetchAttendees = segment === 'asistentes'
  useEffect(() => {
    if (prefetchAttendees) void attendeeListFor(eventId).refresh()
  }, [eventId, prefetchAttendees])

  return (
    <AccreditationShell
      eventId={eventId}
      eventName={event?.name}
      eventSlug={event?.slug}
      noQr={event?.no_qr}
      viewer={
        event ? { membership: event.membership ?? 'owner', tools: event.membership === 'staff' ? (event.tools ?? null) : null } : undefined
      }
    >
      {event ? (
        <AccreditationEventCtx.Provider value={{ event, setEvent, reload }}>{children}</AccreditationEventCtx.Provider>
      ) : error ? (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      ) : (
        // Mientras carga el evento: la forma de la página a la que se entra.
        <EventRouteSkeleton segment={segment} />
      )}
    </AccreditationShell>
  )
}
