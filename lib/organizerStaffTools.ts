import { PICKUP_POINTS_ENABLED } from '@/lib/features'
import type { OrganizerStaffTools, StaffMembership } from '@/lib/authSession'
import { hasModule, type ModuleKey } from '@/lib/modules'

export const ORGANIZER_FULL_TOOLS: OrganizerStaffTools = {
  dashboard: true,
  storefront: true,
  products: true,
  scanner: true,
  orders: true,
  pickup_points: true,
  regrets: true,
  payments: true,
  courtesies: true,
  attendees: true,
  access_control: true,
  accreditation_admin: true,
  roster: true,
}

export const ORGANIZER_ZERO_TOOLS: OrganizerStaffTools = {
  dashboard: false,
  storefront: false,
  products: false,
  scanner: false,
  orders: false,
  pickup_points: false,
  regrets: false,
  payments: false,
  courtesies: false,
  attendees: false,
  access_control: false,
  accreditation_admin: false,
  roster: false,
}

function coerceTools(raw: Partial<OrganizerStaffTools> | undefined): OrganizerStaffTools {
  const base = { ...ORGANIZER_ZERO_TOOLS }
  if (!raw) return base
  for (const key of Object.keys(base) as (keyof OrganizerStaffTools)[]) {
    if (raw[key] != null) base[key] = Boolean(raw[key])
  }
  return base
}

export function workspaceToolsForEvent(
  membership: 'owner' | 'staff' | undefined,
  eventId: string,
  staffMemberships: StaffMembership[] | undefined,
  /** Preferido: tools del GET /eventos/:id (siempre al día). */
  eventTools?: Partial<OrganizerStaffTools> | null,
): OrganizerStaffTools {
  if (eventTools) {
    if (membership === 'owner') return { ...ORGANIZER_FULL_TOOLS }
    return coerceTools(eventTools)
  }
  if (membership === 'owner') {
    return { ...ORGANIZER_FULL_TOOLS }
  }
  if (membership === 'staff') {
    const id = eventId.toLowerCase()
    const m = staffMemberships?.find(x => x.event_id?.toLowerCase() === id)
    if (m?.tools) return coerceTools(m.tools)
  }
  return { ...ORGANIZER_ZERO_TOOLS }
}

/** Orden alineado con el panel: primera herramienta permitida para abrir el evento. */
const FIRST_ROUTE_FOR_TOOL: { key: keyof OrganizerStaffTools; segment: string; module?: ModuleKey }[] = [
  { key: 'dashboard', segment: 'resumen' },
  { key: 'storefront', segment: 'tienda' },
  { key: 'products', segment: 'productos', module: 'catalogo' },
  { key: 'products', segment: 'tickets', module: 'tickets' },
  { key: 'products', segment: 'parking', module: 'parking' },
  { key: 'scanner', segment: 'escaner' },
  { key: 'orders', segment: 'pedidos' },
  ...(PICKUP_POINTS_ENABLED ? [{ key: 'pickup_points' as const, segment: 'puntos-de-retiro' }] : []),
  { key: 'payments', segment: 'pagos' },
  { key: 'courtesies', segment: 'cortesias' },
]

/** Segmento de ruta (`dashboard`, `orders`, …) o `all` si no hay ninguna herramienta activa. */
export function firstAllowedWorkspaceSegment(
  tools: OrganizerStaffTools,
  /** Módulos del evento; las herramientas de un módulo no habilitado se saltean. */
  modules?: readonly string[] | null,
): string {
  for (const { key, segment, module } of FIRST_ROUTE_FOR_TOOL) {
    if (!tools[key]) continue
    if (module && !hasModule(modules, module)) continue
    return segment
  }
  return 'mis-eventos'
}
