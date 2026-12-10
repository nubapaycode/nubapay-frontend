import type { Metadata } from 'next'

import { OrganizerBackLink } from '@/components/organizer/OrganizerBackLink'
import { PaymentAccountsView } from '@/components/organizer/PaymentAccountsView'
import { organizerEventSectionMeta } from '@/lib/seo'

export async function generateMetadata(): Promise<Metadata> {
  return organizerEventSectionMeta(
    'Cuentas y topes',
    'Varias cuentas de cobro con tope: cuando una se llena, se cobra con la siguiente.',
  )
}

export default async function PaymentAccountsPage({
  params,
}: {
  params: Promise<{ eventId: string }>
}) {
  const { eventId } = await params
  return (
    <main className="p-4 pt-10 md:p-6 md:pl-[35px] md:pt-[64px]">
      <OrganizerBackLink href={`/eventos/${eventId}/cobros`} label="Volver a Cobros" className="mb-8" />
      <PaymentAccountsView eventId={eventId} />
    </main>
  )
}
