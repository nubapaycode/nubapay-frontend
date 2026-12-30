import type { Metadata } from 'next'

import { AdminAccreditationShell } from '@/components/admin/accreditation/AdminAccreditationShell'

export const metadata: Metadata = { title: 'Admin de acreditaciones' }

export default function AdminAccreditationLayout({ children }: { children: React.ReactNode }) {
  return <AdminAccreditationShell>{children}</AdminAccreditationShell>
}
