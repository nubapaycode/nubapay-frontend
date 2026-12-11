'use client'

import { use } from 'react'

import { ContractorDetailView } from '@/components/accreditation/roster/ContractorDetailView'

export default function AccreditationContractorPage({ params }: { params: Promise<{ contractorId: string }> }) {
  const { contractorId } = use(params)
  return <ContractorDetailView contractorId={contractorId} />
}
