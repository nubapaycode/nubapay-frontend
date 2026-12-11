import type { Metadata } from 'next'

import { CommissionView } from '@/components/organizer/CommissionView'
import { organizerEventSectionMeta } from '@/lib/seo'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ eventId: string }>
}): Promise<Metadata> {
  await params
  return organizerEventSectionMeta(
    'Comisión',
    'Monto total a pagar a Nubapay por tu evento (comisión y costo de servicio), por rango de fechas.',
  )
}

export default async function EventComisionPage({
  params,
}: {
  params: Promise<{ eventId: string }>
}) {
  const { eventId } = await params
  return (
    <main className="p-4 pt-10 md:p-6 md:pl-[35px] md:pt-10">
      <CommissionView eventId={eventId} />
    </main>
  )
}
