'use client'

import { useAccreditationEvent } from '@/components/accreditation/AccreditationEventContext'
import { DoorListView } from '@/components/accreditation/DoorListView'
import { ScannerView } from '@/components/organizer/ScannerView'

/**
 * Acreditar en la puerta. Con QR, el escáner de siempre (la acreditación es un pedido sin cargo del evento);
 * sin QR, la lista de asistencia con búsqueda por DNI.
 */
export default function AccreditationScannerPage() {
  const { event } = useAccreditationEvent()
  return event.no_qr ? <DoorListView /> : <ScannerView eventId={event.id} />
}
