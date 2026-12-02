import { authHeadersJson } from '@/lib/authSession'
import { eventsPaths } from '@/lib/api'
import { browserFetch } from '@/lib/browserFetch'

/** Playa de un estacionamiento. Siempre hay una principal (`is_main`), que se puede renombrar pero no borrar. */
export type ParkingLot = {
  id: string
  name: string
  is_main: boolean
  created_at: string | null
}

type Result<T> = { ok: true; data: T } | { ok: false; error: string; field?: string }

const OFFLINE = 'No se pudo conectar con el servidor. Revisá tu conexión.'

/**
 * Playas del estacionamiento del evento (`eventId` puede ser el base o uno de sus eventos).
 * Un evento que no es de un estacionamiento devuelve una lista vacía.
 */
export async function fetchParkingLots(eventId: string): Promise<Result<ParkingLot[]>> {
  try {
    const res = await browserFetch(eventsPaths.workspace(eventId, 'parking-lots'), { headers: authHeadersJson() })
    const body = (await res.json().catch(() => ({}))) as { parking_lots?: ParkingLot[]; error?: string }
    if (!res.ok) return { ok: false, error: body.error ?? 'No se pudieron cargar las playas' }
    return { ok: true, data: body.parking_lots ?? [] }
  } catch {
    return { ok: false, error: OFFLINE }
  }
}

async function send(url: string, method: string, payload?: unknown): Promise<Result<ParkingLot | null>> {
  try {
    const res = await browserFetch(url, {
      method,
      headers: authHeadersJson(),
      body: payload === undefined ? undefined : JSON.stringify(payload),
    })
    const body = (await res.json().catch(() => ({}))) as { parking_lot?: ParkingLot; error?: string; field?: string }
    if (!res.ok) return { ok: false, error: body.error ?? 'No se pudo guardar la playa', field: body.field }
    return { ok: true, data: body.parking_lot ?? null }
  } catch {
    return { ok: false, error: OFFLINE }
  }
}

/** Las playas se configuran sobre el evento base del estacionamiento. */
export function createParkingLot(baseEventId: string, name: string) {
  return send(eventsPaths.workspace(baseEventId, 'parking-lots'), 'POST', { name })
}

export function renameParkingLot(baseEventId: string, lotId: string, name: string) {
  return send(eventsPaths.workspace(baseEventId, `parking-lots/${lotId}`), 'PATCH', { name })
}

export function deleteParkingLot(baseEventId: string, lotId: string) {
  return send(eventsPaths.workspace(baseEventId, `parking-lots/${lotId}`), 'DELETE')
}
