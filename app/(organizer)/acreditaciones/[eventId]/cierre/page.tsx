import type { Metadata } from 'next'

import { EventRecapScreen } from '@/components/organizer/recap/EventRecapScreen'
import { organizerEventSectionMeta } from '@/lib/seo'

export async function generateMetadata(): Promise<Metadata> {
  return organizerEventSectionMeta('Cierre del evento', 'Resumen animado de la acreditación: registros, asistencia y empresas.')
}

export default async function AccreditationRecapPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params
  return <EventRecapScreen eventId={eventId} backHref={`/acreditaciones/${eventId}/resumen`} />
}
