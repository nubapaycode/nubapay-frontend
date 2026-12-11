import type { Metadata } from 'next'

import { EventsView } from '@/components/organizer/EventsView'
import { pageMeta } from '@/lib/seo'

export const metadata: Metadata = pageMeta({
  title: 'Mis eventos',
  description: 'Lista de tus eventos para alternar entre ellos sin salir del panel.',
})

export default function EventsListInsideShellPage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-6 pb-24 pt-10">
      <EventsView embedded />
    </main>
  )
}
