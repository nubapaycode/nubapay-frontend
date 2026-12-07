import { AccreditationEventProvider } from '@/components/accreditation/AccreditationEventContext'

export default async function AccreditationEventLayout({
  params,
  children,
}: {
  params: Promise<{ eventId: string }>
  children: React.ReactNode
}) {
  const { eventId } = await params
  return <AccreditationEventProvider eventId={eventId}>{children}</AccreditationEventProvider>
}
