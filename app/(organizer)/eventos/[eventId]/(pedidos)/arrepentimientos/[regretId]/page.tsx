import { redirect } from 'next/navigation'

/** El detalle ahora se abre como panel lateral sobre la lista: los enlaces viejos redirigen ahí. */
export default async function EventRegretDetailPage({
  params,
}: {
  params: Promise<{ eventId: string; regretId: string }>
}) {
  const { eventId, regretId } = await params
  redirect(`/eventos/${eventId}/arrepentimientos?solicitud=${encodeURIComponent(regretId)}`)
}
