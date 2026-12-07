import { redirect } from 'next/navigation'

export default async function AccreditationEventIndexPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params
  redirect(`/acreditaciones/${eventId}/asistentes`)
}
