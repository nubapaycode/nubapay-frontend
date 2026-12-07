'use client'

import { AccreditationEventsView } from '@/components/accreditation/AccreditationEventsView'
import { AccreditationShell } from '@/components/accreditation/AccreditationShell'

export default function AccreditationEventsPage() {
  return (
    <AccreditationShell>
      <AccreditationEventsView />
    </AccreditationShell>
  )
}
