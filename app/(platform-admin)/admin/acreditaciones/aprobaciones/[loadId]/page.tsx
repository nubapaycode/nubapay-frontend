import { LoadReviewView } from '@/components/admin/accreditation/LoadReviewView'

export default async function Page({ params }: { params: Promise<{ loadId: string }> }) {
  const { loadId } = await params
  return <LoadReviewView loadId={loadId} />
}
