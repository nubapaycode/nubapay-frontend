import { AccreditationGuard } from '@/components/accreditation/AccreditationGuard'

/** Panel de acreditaciones (permiso de cuenta `accreditation`). */
export default function AccreditationLayout({ children }: { children: React.ReactNode }) {
  return <AccreditationGuard>{children}</AccreditationGuard>
}
