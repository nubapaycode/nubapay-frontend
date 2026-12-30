import { AdminContractorView } from '@/components/admin/accreditation/ContractorView'

export default async function Page({ params }: { params: Promise<{ eventId: string; contractorId: string }> }) {
  const { eventId, contractorId } = await params
  return <AdminContractorView eventId={eventId} contractorId={contractorId} />
}
