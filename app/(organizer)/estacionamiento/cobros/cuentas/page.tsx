import type { Metadata } from 'next'

import { PaymentAccountsSection } from '@/components/parkingOwner/ParkingOwnerSections'

export const metadata: Metadata = { title: 'Cuentas y topes' }

export default function Page() {
  return <PaymentAccountsSection />
}
