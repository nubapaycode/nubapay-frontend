'use client'

import { useAccreditationEvent } from '@/components/accreditation/AccreditationEventContext'
import { StaffView } from '@/components/organizer/StaffView'

/** Equipo del evento (p. ej. quienes escanean en la puerta). Es el mismo equipo de un evento normal. */
export default function AccreditationTeamPage() {
  const { event } = useAccreditationEvent()
  return <StaffView eventId={event.id} />
}
