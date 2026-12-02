import type { Metadata } from 'next'

import { ParkingLotsSection } from '@/components/parkingOwner/ParkingOwnerSections'

export const metadata: Metadata = { title: 'Playas' }

export default function Page() {
  return <ParkingLotsSection />
}
