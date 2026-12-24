import type { Metadata } from 'next'

import { EventRecapScreen } from '@/components/organizer/recap/EventRecapScreen'
import { organizerEventSectionMeta } from '@/lib/seo'

export async function generateMetadata(): Promise<Metadata> {
  return organizerEventSectionMeta('Cierre del evento', 'Resumen animado del evento: lo vendido, el ingreso y lo mejor de la noche.')
}

export default async function EventRecapPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params
  return <EventRecapScreen eventId={eventId} backHref={`/eventos/${eventId}/resumen`} />
}
