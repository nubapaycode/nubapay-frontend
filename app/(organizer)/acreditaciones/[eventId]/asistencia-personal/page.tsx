'use client'

import { useAccreditationEvent } from '@/components/accreditation/AccreditationEventContext'
import { AttendanceView } from '@/components/accreditation/roster/AttendanceView'
import { usePageTitleClass } from '@/components/organizer/PageTitleContext'
import { cn } from '@/lib/utils'

/** Personal y vehículos › Asistencia: quién ingresó y quién no, según el control de acceso. */
export default function AccreditationRosterAttendancePage() {
  const { event } = useAccreditationEvent()
  const titleClass = usePageTitleClass()
  return (
    <div className="mx-auto max-w-5xl pb-16">
      <h1 className={cn('mb-6 text-[26px] font-medium tracking-tight text-gray-900', titleClass)}>Asistencia</h1>
      <AttendanceView eventId={event.id} />
    </div>
  )
}
