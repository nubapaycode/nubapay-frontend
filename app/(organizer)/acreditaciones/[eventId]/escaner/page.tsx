'use client'

import { useAccreditationEvent } from '@/components/accreditation/AccreditationEventContext'
import { ScannerView } from '@/components/organizer/ScannerView'

/** El escáner de siempre: el QR de la acreditación es un pedido sin cargo del evento. */
export default function AccreditationScannerPage() {
  const { event } = useAccreditationEvent()
  return <ScannerView eventId={event.id} />
}
