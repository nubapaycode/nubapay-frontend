import type { Metadata } from 'next'

import { EventsView } from '@/components/organizer/EventsView'
import { pageMeta } from '@/lib/seo'

export const metadata: Metadata = pageMeta({
  title: 'Mis eventos',
  description:
    'Creá y administrá tus eventos: menú digital, pedidos en vivo, cobros y puntos de retiro.',
})

export default function OrganizerEventsPage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-6 pb-24 pt-10">
      <EventsView />
    </main>
  )
}
