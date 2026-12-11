'use client'

import { useAccreditationEvent } from '@/components/accreditation/AccreditationEventContext'
import { AccessControlView } from '@/components/accreditation/roster/AccessControlView'

/** Búsqueda por DNI o patente en la puerta (el dueño, desde el panel de acreditaciones). */
export default function AccreditationAccessControlPage() {
  const { event } = useAccreditationEvent()
  return <AccessControlView eventId={event.id} />
}
