import { AdminEventView } from '@/components/admin/accreditation/EventsView'

export default async function Page({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params
  return <AdminEventView eventId={eventId} />
}
