import type { Metadata } from 'next'

import { CustomersSection } from '@/components/parkingOwner/ParkingOwnerSections'

export const metadata: Metadata = { title: 'Clientes' }

export default function Page() {
  return <CustomersSection />
}
