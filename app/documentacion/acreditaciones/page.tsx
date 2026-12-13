import type { Metadata } from 'next'

import { DocsIndexView } from '@/components/organizer/docs/DocsIndexView'
import { pageMeta } from '@/lib/seo'

export const metadata: Metadata = pageMeta({
  title: 'Documentación de acreditaciones',
  description: 'Guías paso a paso del panel de acreditaciones de Nubapay: formulario, QR, asistentes y control de acceso.',
})

type Props = { searchParams: Promise<{ evento?: string | string[] }> }

/** Inicio de la documentación de acreditaciones, aparte de la del panel. `?evento=` permite volver a ese evento. */
export default async function AccreditationDocsPage({ searchParams }: Props) {
  const { evento } = await searchParams
  const eventId = typeof evento === 'string' && evento.trim() ? evento.trim() : undefined
  return <DocsIndexView spaceKey="acreditaciones" eventId={eventId} />
}
