import type { OrganizerStaffTools } from '@/lib/authSession'

export type OrganizerEventRow = {
  id: string
  name: string
  slug: string
  description: string | null
  /** URL absoluta de portada (p. ej. Supabase Storage). */
  cover_image_url: string | null
  starts_at: string | null
  ends_at: string | null
  /** Horas antes de `starts_at` en que se cierra la compra. null = sin cierre. */
  purchase_cutoff_hours?: number | null
  status: string
  is_active: boolean
  notify_pickup_point: boolean
  show_category_shortcuts: boolean
  /** En "Mis eventos": true si el usuario lo ocultó de su lista. */
  hidden?: boolean
  /** Dueño del evento o integrante invitado (staff). */
  membership?: 'owner' | 'staff'
  /** Permisos del usuario como staff (en un evento hijo vienen del rol que tiene en el estacionamiento). */
  tools?: OrganizerStaffTools
  /** Evento base (estacionamiento) del que hereda tipos de vehículo, tienda, equipo y cobros. */
  parent_event_id?: string | null
  /** Evento oculto que guarda la configuración de un estacionamiento. */
  is_parking_base?: boolean
  /** Evento de acreditación (módulo `accreditation`): su panel es /acreditaciones/<id>. */
  is_accreditation?: boolean
  /** Solo en eventos de acreditación: si el formulario recibe registros. */
  accepting?: boolean
  /** true si los cobros (credenciales y medios) son los del estacionamiento y no se editan en el evento. */
  inherits_payments?: boolean
  /** Módulos que ofrece el evento = los habilitados a su dueño. Ausente en respuestas viejas. */
  modules?: string[]
  /** Stats opcionales que el backend puede incluir en el listado. */
  order_count?: number
  active_orders?: number
  total_revenue?: number
}

/** Respuesta de `GET /api/events/:id` (misma forma que un item de lista). */
export type OrganizerEventDetail = OrganizerEventRow & {
  user_id: string
  /** true si el evento tiene un token de MP propio configurado. El valor nunca se devuelve. */
  has_mp_token: boolean
  /** true si hay Public Key para cobrar la tarjeta en el sitio. El valor nunca se devuelve. */
  has_mp_public_key: boolean
  /** Switch de Métodos de pago. Sin esto, el comprador no ve la tarjeta en el sitio. */
  mp_card_enabled: boolean
  /** true si el evento tiene credenciales de Sipago propias configuradas. El valor nunca se devuelve. */
  has_sipago_credentials: boolean
  /** true si el evento tiene credenciales de Mobbex. El valor nunca se devuelve. */
  has_mobbex_credentials: boolean
  /** true si el organizador acepta pagos en efectivo, confirmados por staff al escanear el QR. */
  cash_enabled: boolean
  /** Link de Google Maps del estacionamiento (módulo Parking). */
  parking_maps_url?: string | null
  /** URL larga de un link corto de Google Maps, para la vista previa. */
  parking_maps_resolved_url?: string | null
  /** Módulos que ofrece el evento = los habilitados a su dueño. Ausente en respuestas viejas. */
  modules?: string[]
  /** true = el comprador paga costo de servicio. false = el organizador paga comisión del 1%. */
  service_fee_enabled: boolean
  created_at: string | null
  updated_at: string | null
  membership?: 'owner' | 'staff'
  /** Permisos efectivos del usuario actual en este evento (dueño = todas). */
  tools?: OrganizerStaffTools
}
