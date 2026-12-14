'use client'

import { useEffect, useState } from 'react'

import { CourtesyTableSkeleton, CourtesyView } from '@/components/organizer/CourtesyView'
import { fetchOrganizerEventDetail } from '@/lib/organizerEvents'

/** Cortesías de un evento: espera los módulos del evento para ofrecer solo lo que tiene (parking, entradas, catálogo). */
export function EventCourtesies({ eventId }: { eventId: string }) {
  const [modules, setModules] = useState<string[] | null>(null)

  useEffect(() => {
    let cancelled = false
    void fetchOrganizerEventDetail(eventId).then(res => {
      if (!cancelled) setModules(res.ok ? res.event.modules ?? [] : [])
    })
    return () => {
      cancelled = true
    }
  }, [eventId])

  if (!modules) {
    return <CourtesyTableSkeleton withTabs />
  }
  return <CourtesyView eventId={eventId} modules={modules} />
}
