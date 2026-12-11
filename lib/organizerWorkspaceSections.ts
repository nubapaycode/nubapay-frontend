import {
  BadgePercent,
  CreditCard,
  Gift,
  Landmark,
  Layers,
  LayoutTemplate,
  type LucideIcon,
  Megaphone,
  MapPinned,
  ParkingSquare,
  Package,
  ReceiptText,
  CalendarCheck,
  SlidersHorizontal,
  Store,
  Ticket,
  Undo2,
  UserRound,
} from 'lucide-react'

import type { OrganizerStaffTools } from '@/lib/authSession'
import { hasModule, type ModuleKey } from '@/lib/modules'

export type WorkspaceSectionKey = 'pedidos' | 'parking' | 'catalogo' | 'clientes' | 'cobros' | 'configuracion'

export type WorkspaceSectionTab = {
  /** Segmento de ruta bajo `/eventos/:eventId/`. */
  segment: string
  label: string
  /** Ícono de la pestaña (pestañas de la página, submenú de la barra y buscador). */
  icon: LucideIcon
  /** Permiso requerido (omitir solo para pestañas `ownerOnly`). */
  tool?: keyof OrganizerStaffTools
  /** Solo visible para el dueño del evento. */
  ownerOnly?: boolean
  /** Módulo que el admin de plataforma tiene que haber habilitado (ej. tickets). */
  module?: ModuleKey
}

export type WorkspaceSectionAccess = {
  membership: 'owner' | 'staff'
  tools: OrganizerStaffTools
  /** Módulos del dueño del evento. Ausente = los de por defecto. */
  modules?: readonly string[] | null
}

/**
 * Secciones con página propia de entrada (tarjetas) en lugar de pestañas.
 * El sidebar apunta a esa página y cada herramienta tiene un link para volver.
 */
export const WORKSPACE_SECTION_HUBS: Partial<Record<WorkspaceSectionKey, string>> = {
  cobros: 'cobros',
}

/** Herramientas agrupadas en una sola entrada del sidebar (con pestañas o con página de entrada). */
export const WORKSPACE_SECTIONS: Record<WorkspaceSectionKey, WorkspaceSectionTab[]> = {
  pedidos: [
    { segment: 'pedidos', label: 'Pedidos', icon: ReceiptText, tool: 'orders' },
    { segment: 'arrepentimientos', label: 'Arrepentimientos', icon: Undo2, tool: 'payments' },
  ],
  parking: [
    { segment: 'parking', label: 'Vehículos', icon: ParkingSquare, tool: 'products', module: 'parking' },
    { segment: 'reservas-parking', label: 'Reservas', icon: CalendarCheck, tool: 'products', module: 'parking' },
    { segment: 'parking-configuracion', label: 'Configuración', icon: MapPinned, tool: 'products', module: 'parking' },
  ],
  catalogo: [
    { segment: 'productos', label: 'Productos y combos', icon: Package, tool: 'products', module: 'catalogo' },
    { segment: 'bloques', label: 'Bloques destacados', icon: LayoutTemplate, tool: 'products', module: 'catalogo' },
    { segment: 'tickets', label: 'Tickets', icon: Ticket, tool: 'products', module: 'tickets' },
  ],
  clientes: [
    { segment: 'clientes', label: 'Compradores', icon: UserRound, tool: 'payments' },
    { segment: 'cortesias', label: 'Cortesías', icon: Gift, tool: 'courtesies' },
    { segment: 'avisos', label: 'Avisos', icon: Megaphone, ownerOnly: true },
  ],
  cobros: [
    { segment: 'pagos', label: 'Pagos', icon: CreditCard, tool: 'payments' },
    { segment: 'metodos-pago', label: 'Métodos de pago', icon: Landmark, ownerOnly: true },
    { segment: 'cuentas-cobro', label: 'Cuentas y topes', icon: Layers, ownerOnly: true },
    { segment: 'comision', label: 'Comisión', icon: BadgePercent, ownerOnly: true },
  ],
  configuracion: [
    { segment: 'configuracion', label: 'General', icon: SlidersHorizontal, ownerOnly: true },
    { segment: 'tienda', label: 'Tienda', icon: Store, tool: 'storefront' },
  ],
}

export function visibleSectionTabs(
  section: WorkspaceSectionKey,
  access: WorkspaceSectionAccess,
): WorkspaceSectionTab[] {
  return WORKSPACE_SECTIONS[section].filter(tab => {
    if (tab.module && !hasModule(access.modules, tab.module)) return false
    if (tab.ownerOnly) return access.membership === 'owner'
    return tab.tool ? Boolean(access.tools[tab.tool]) : false
  })
}
