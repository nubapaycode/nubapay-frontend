'use client'

import { use } from 'react'

import { AccessControlView } from '@/components/accreditation/roster/AccessControlView'

/** Control de acceso de un evento de acreditación, para el equipo con permiso de escáner. */
export default function EventAccessControlPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = use(params)
  return (
    <main className="w-full min-w-0 p-4 pt-10 md:p-6 md:pl-[35px] md:pr-8 md:pt-[64px]">
      <AccessControlView eventId={eventId} />
    </main>
  )
}
