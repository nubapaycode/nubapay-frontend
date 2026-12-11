import type { OrganizerStaffTools } from '@/lib/authSession'
import { hasModule } from '@/lib/modules'

/** Lo que define qué permisos tienen sentido para el equipo de un evento. */
export type StaffEventKind = { modules?: readonly string[] | null; isAccreditation?: boolean }

export type StaffToolKey = keyof OrganizerStaffTools

/** Secciones del panel de acreditaciones que se pueden dar al equipo. */
export const ACCREDITATION_STAFF_TOOLS: StaffToolKey[] = ['attendees', 'scanner', 'access_control', 'accreditation_admin', 'roster']

/**
 * Permisos que se ofrecen al invitar a alguien, según el tipo de evento. `null` = todavía no se sabe
 * el tipo: se ofrecen todos. Solo cambia lo que se muestra: los permisos ya dados no se tocan.
 */
export function relevantStaffTools(kind: StaffEventKind | null): Set<StaffToolKey> | null {
  if (!kind) return null
  // Acreditación: asistentes, escáner, control de acceso, administración y personal y vehículos.
  if (kind.isAccreditation) return new Set<StaffToolKey>(ACCREDITATION_STAFF_TOOLS)
  // Tienda (`storefront`) es Administración; Arrepentimientos va dentro de Pagos (no se ofrece aparte).
  const tools = new Set<StaffToolKey>(['dashboard', 'storefront', 'products', 'scanner', 'orders', 'payments', 'courtesies'])
  if (hasModule(kind.modules, 'catalogo')) tools.add('pickup_points')
  return tools
}

/** Nombre del permiso `products` según lo que vende el evento (catálogo, tickets, parking). */
export function productsToolLabel(kind: StaffEventKind | null): { label: string; short: string } {
  if (!kind || kind.isAccreditation) return { label: 'Catálogo y promos', short: 'Catálogo' }
  const parts = [
    hasModule(kind.modules, 'catalogo') && 'Catálogo',
    hasModule(kind.modules, 'tickets') && 'Tickets',
    hasModule(kind.modules, 'parking') && 'Parking',
  ].filter((p): p is string => !!p)
  if (parts.length === 0) return { label: 'Catálogo y promos', short: 'Catálogo' }
  if (parts.length === 1 && parts[0] === 'Catálogo') return { label: 'Catálogo y promos', short: 'Catálogo' }
  const label = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} y ${parts[parts.length - 1]}`
  return { label, short: parts.length === 1 ? parts[0] : 'Productos' }
}

/** Deja en false lo que no se ofrece para este tipo de evento. */
export function maskStaffTools(tools: OrganizerStaffTools, relevant: Set<StaffToolKey> | null): OrganizerStaffTools {
  if (!relevant) return tools
  const out = { ...tools }
  for (const k of Object.keys(out) as StaffToolKey[]) if (!relevant.has(k)) out[k] = false
  return out
}
