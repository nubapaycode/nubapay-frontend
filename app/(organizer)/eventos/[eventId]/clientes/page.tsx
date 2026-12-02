import type { Metadata } from 'next'

import { CustomersView } from '@/components/organizer/CustomersView'
import { organizerEventSectionMeta } from '@/lib/seo'

export async function generateMetadata(): Promise<Metadata> {
  return organizerEventSectionMeta('Clientes', 'Las personas que compraron, con todos sus datos.')
}

export default async function EventCustomersPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params
  return (
    <main className="w-full min-w-0 max-w-none p-4 pt-10 md:p-6 md:pl-[35px] md:pr-8 md:pt-[64px]">
      <CustomersView eventId={eventId} />
    </main>
  )
}
