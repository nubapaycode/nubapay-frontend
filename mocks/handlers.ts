/**
 * Handlers de mock para el proxy `/api/backend/[[...path]]`.
 * Cada entrada: { method, pattern, handler }.
 *
 * `pattern` puede ser una regexp o una función que recibe los segmentos del path.
 */
import { RECAP_DEMO } from '@/components/organizer/recap/recapDemo'
import type { EventRecapResponse } from '@/lib/eventRecap'
import {
  MOCK_EVENT_ID,
  mockBlocks,
  mockCategories,
  mockCourtesies,
  mockDashboard,
  mockEvent,
  mockOrders,
  mockParkingOwnerAccount,
  mockParkingTickets,
  mockPayments,
  mockPickupPoints,
  mockProducts,
  mockStorefront,
  mockTickets,
  mockUser,
} from './data'
import {
  mockAnnouncementDefaults,
  mockAnnouncementPreviewHtml,
  mockAnnouncements,
  mockCommission,
  mockCustomers,
  mockOtherEvents,
  mockParkingReservations,
  mockRegrets,
} from './toolsData'
import {
  MOCK_ACC_EVENT_ID,
  MOCK_ACC_SLUG,
  mockAccEvent,
  mockAccEvents,
  mockAccStaff,
  mockAccSummary,
  mockAccessLog,
  mockAttendance,
  mockAttendees,
  mockCheck,
  mockContractors,
  mockPublicAccreditation,
  mockRosterList,
} from './accreditationData'

/** Para responder con un error HTTP desde un handler (validaciones, 404…). */
export class MockHttpError extends Error {
  constructor(
    readonly status: number,
    readonly json: unknown,
  ) {
    super(`Mock HTTP ${status}`)
  }
}

type MockHandler = (segments: string[], method: string, body?: unknown, query?: URLSearchParams) => unknown

type MockRoute = {
  method: string | '*'
  match: (segments: string[], method: string) => boolean
  handler: MockHandler
}

const routes: MockRoute[] = [
  // ── Auth ──────────────────────────────────────────────────────────────────
  {
    method: 'GET',
    match: (s) => s[0] === 'auth' && s[1] === 'me',
    handler: () => ({ user: mockUser }),
  },
  {
    method: 'POST',
    match: (s) => s[0] === 'auth' && s[1] === 'login',
    handler: () => ({
      token: 'mock-jwt-token-0000',
      user: mockUser,
    }),
  },

  // ── Estacionamiento (dueño) ───────────────────────────────────────────────
  {
    method: 'GET',
    match: (s) => s[0] === 'parking-owner' && s[1] === 'account',
    handler: () => ({ account: mockParkingOwnerAccount }),
  },

  // ── Acreditaciones ────────────────────────────────────────────────────────
  {
    method: 'GET',
    match: (s) => s[0] === 'accreditation' && s[1] === 'events' && !s[2],
    handler: () => ({ events: mockAccEvents, pagination: { page: 1, page_size: 100, total: mockAccEvents.length } }),
  },
  {
    method: 'GET',
    match: (s) => s[0] === 'accreditation' && s[1] === 'events' && !!s[2] && !s[3],
    handler: (s) => ({ event: { ...(mockAccEvents.find(e => e.id === s[2]) ?? mockAccEvent), config: mockAccEvent.config } }),
  },
  {
    method: 'GET',
    match: (s) => s[0] === 'accreditation' && s[3] === 'summary',
    handler: () => mockAccSummary,
  },
  {
    method: 'GET',
    match: (s) => s[0] === 'accreditation' && s[3] === 'attendees' && !s[4],
    handler: (_s, _m, _b, q) => {
      const term = (q?.get('q') ?? '').toLowerCase()
      const status = q?.get('status')
      let list = mockAttendees
      if (term) list = list.filter(a => `${a.first_name} ${a.last_name} ${a.email} ${a.organization}`.toLowerCase().includes(term))
      if (status === 'checked_in') list = list.filter(a => a.checked_in)
      if (status === 'pending') list = list.filter(a => !a.checked_in)
      for (const [k, v] of q?.entries() ?? []) {
        if (!k.startsWith('f.')) continue
        const key = k.slice(2)
        list = list.filter(a => {
          const ans = (a.answers as Record<string, unknown>)[key]
          return Array.isArray(ans) ? ans.includes(v) : String(ans) === v
        })
      }
      const filtered = list.length !== mockAttendees.length
      return {
        attendees: list,
        counts: mockAccEvent.counts,
        fields: mockAccEvent.config.fields,
        pagination: { page: 1, page_size: 50, total: filtered ? list.length : mockAccEvent.counts.registered },
      }
    },
  },
  {
    method: 'GET',
    match: (s) => s[0] === 'accreditation' && s[3] === 'contractors' && !s[4],
    handler: (_s, _m, _b, q) => mockRosterList(q?.get('q') ?? ''),
  },
  {
    method: 'GET',
    match: (s) => s[0] === 'accreditation' && s[3] === 'contractors' && !!s[4] && !s[5],
    handler: (s) => {
      const contractor = mockContractors.find(c => c.id === s[4])
      if (!contractor) throw new MockHttpError(404, { error: 'No existe la empresa' })
      return { contractor }
    },
  },
  {
    method: 'GET',
    match: (s) => s[0] === 'accreditation' && s[3] === 'attendance',
    handler: () => mockAttendance(),
  },
  {
    method: 'GET',
    match: (s) => s[0] === 'accreditation' && s[3] === 'check' && s[4] === 'recent',
    handler: () => ({ logs: mockAccessLog }),
  },
  {
    method: 'GET',
    match: (s) => s[0] === 'accreditation' && s[3] === 'check' && !s[4],
    handler: (_s, _m, _b, q) => mockCheck(q?.get('q') ?? ''),
  },
  {
    method: 'GET',
    match: (s) => s[0] === 'public' && s[1] === 'accreditation' && s[2] === MOCK_ACC_SLUG && !s[3],
    handler: () => mockPublicAccreditation,
  },
  {
    method: 'POST',
    match: (s) => s[0] === 'public' && s[1] === 'accreditation' && s[2] === MOCK_ACC_SLUG && s[3] === 'register',
    handler: (_s, _m, body) => {
      const answers = ((body as { answers?: Record<string, unknown> } | undefined)?.answers ?? {}) as Record<string, string>
      return {
        ok: true,
        registration: { id: 'reg-new', order_id: '7f3a9c21-5b2e-4d8a-9c1f-3e6b0a4d2f18', first_name: answers.first_name ?? '', email: answers.email ?? '', whatsapp: false },
      }
    },
  },
  // El evento de acreditación visto desde el equipo (`/events/<id>`): define los permisos que se ofrecen.
  {
    method: 'GET',
    match: (s) => s[0] === 'events' && s[1] === MOCK_ACC_EVENT_ID && !s[2],
    handler: () => ({ event: { id: MOCK_ACC_EVENT_ID, title: mockAccEvent.name, is_accreditation: true, modules: [] } }),
  },
  {
    method: 'GET',
    match: (s) => s[0] === 'events' && s[1] === MOCK_ACC_EVENT_ID && s[2] === 'staff',
    handler: () => ({ staff: mockAccStaff }),
  },

  // ── Events ────────────────────────────────────────────────────────────────
  {
    method: 'GET',
    match: (s) => s[0] === 'events' && !s[1],
    handler: (_s, _m, _b, q) => {
      const all = [{ ...mockEvent, order_count: 557, total_revenue: 2500700 }, ...mockOtherEvents]
      // Lista de ocultos vacía; la normal, todos.
      const events = q?.get('hidden') ? [] : all
      return { events, pagination: { page: 1, page_size: 8, total: events.length }, hidden_count: 0 }
    },
  },
  {
    method: 'GET',
    match: (s) => s[0] === 'events' && !!s[1] && !s[2],
    handler: () => ({ event: mockEvent }),
  },

  // ── Staff ─────────────────────────────────────────────────────────────────
  {
    method: 'GET',
    match: (s) => s[0] === 'events' && !!s[1] && s[2] === 'staff',
    handler: () => {
      const t = (o: Record<string, boolean>) => ({
        dashboard: false, storefront: false, products: false, scanner: false, orders: false,
        pickup_points: false, regrets: false, payments: false, ...o,
      })
      return {
        staff: [
          { id: 'staff-1', user_id: 'u-2', email: 'paula.acosta@ejemplo.com', name: 'Paula Acosta', role: 'Producción',
            tools: t({ dashboard: true, products: true, orders: true, regrets: true, payments: true, storefront: true }) },
          { id: 'staff-2', user_id: 'u-3', email: 'nico.barra@ejemplo.com', name: 'Nicolás Ferreira', role: 'Barra',
            tools: t({ scanner: true, orders: true }) },
          { id: 'staff-3', user_id: 'u-4', email: 'agus.barra@ejemplo.com', name: 'Agustina Méndez', role: 'Barra',
            tools: t({ scanner: true, orders: true }) },
          { id: 'staff-4', user_id: 'u-5', email: 'puerta@ejemplo.com', name: 'Diego Castro', role: 'Acreditación',
            tools: t({ scanner: true }) },
        ],
      }
    },
  },

  // ── Dashboard ─────────────────────────────────────────────────────────────
  {
    method: 'GET',
    match: (s) => s[0] === 'events' && s[2] === 'dashboard' && !s[3],
    handler: () => mockDashboard,
  },

  // ── Cierre del evento: la demo principal, en el formato del backend ─────────
  {
    method: 'GET',
    match: (s) => s[0] === 'events' && s[2] === 'recap' && !s[3],
    handler: () => recapDemoAsApi(),
  },

  // ── Orders ────────────────────────────────────────────────────────────────
  {
    method: 'GET',
    match: (s) => s[0] === 'events' && s[2] === 'orders' && !s[3],
    handler: () => ({
      orders: mockOrders,
      pagination: { page: 1, page_size: 40, total: mockOrders.length },
      status_counts: {
        unredeemed: mockOrders.filter((o) => o.status === 'paid').length,
        partially_delivered: mockOrders.filter((o) => (o.status as string) === 'partially_delivered').length,
        delivered: mockOrders.filter((o) => o.status === 'delivered').length,
        cancelled: mockOrders.filter((o) => (o.status as string) === 'cancelled').length,
      },
      summary: {
        revenue: mockOrders.filter((o) => (o.status as string) !== 'cancelled').reduce((a, o) => a + o.total, 0),
        units: mockOrders.reduce((a, o) => a + o.items.reduce((s, i) => s + i.quantity, 0), 0),
        redeemed_units: mockOrders.filter((o) => o.status === 'delivered').reduce((a, o) => a + o.items.reduce((s, i) => s + i.quantity, 0), 0),
      },
    }),
  },
  {
    method: 'GET',
    match: (s) => s[0] === 'events' && s[2] === 'orders' && !!s[3] && !s[4],
    handler: (s) => {
      const order = mockOrders.find((o) => o.id === s[3]) ?? mockOrders[0]
      return { order }
    },
  },
  {
    method: 'PATCH',
    match: (s) => s[0] === 'events' && s[2] === 'orders' && !!s[3] && s[4] === 'status',
    handler: (s, _m, body) => {
      const order = mockOrders.find((o) => o.id === s[3]) ?? mockOrders[0]
      const newStatus = (body as { status?: string })?.status ?? order.status
      return { order: { ...order, status: newStatus } }
    },
  },

  // ── Categories ────────────────────────────────────────────────────────────
  {
    method: 'GET',
    match: (s) => s[0] === 'events' && s[2] === 'categories' && !s[3],
    handler: () => ({
      categories: mockCategories,
      pagination: { page: 1, page_size: 100, total: mockCategories.length },
    }),
  },
  {
    method: 'POST',
    match: (s) => s[0] === 'events' && s[2] === 'categories' && !s[3],
    handler: (_s, _m, body) => {
      const b = body as { name?: string }
      const newCat = { id: `cat-new-${Date.now()}`, name: b?.name ?? 'Nueva', sort_order: 99, is_active: true }
      return { category: newCat }
    },
  },
  {
    method: 'PATCH',
    match: (s) => s[0] === 'events' && s[2] === 'categories' && !!s[3],
    handler: (s, _m, body) => {
      const cat = mockCategories.find((c) => c.id === s[3]) ?? mockCategories[0]
      return { category: { ...cat, ...(body as object) } }
    },
  },
  {
    method: 'DELETE',
    match: (s) => s[0] === 'events' && s[2] === 'categories' && !!s[3],
    handler: () => ({ ok: true }),
  },

  // ── Products ──────────────────────────────────────────────────────────────
  {
    method: 'GET',
    match: (s) => s[0] === 'events' && s[2] === 'products' && s[3] === 'scan-summary',
    handler: () => ({
      products: [
        { name: 'Cerveza Rubia 500ml', purchased: 412, scanned: 371 },
        { name: 'Fernet con Coca', purchased: 268, scanned: 240 },
        { name: 'Hamburguesa Clásica', purchased: 191, scanned: 158 },
        { name: 'Combo Clásico', purchased: 122, scanned: 97 },
        { name: 'Agua Mineral 500ml', purchased: 118, scanned: 118 },
        { name: 'Papas Fritas', purchased: 84, scanned: 52 },
      ],
    }),
  },
  {
    method: 'GET',
    match: (s) => s[0] === 'events' && s[2] === 'products' && !s[3],
    handler: (_s, _m, _b, query) => {
      const type = query?.get('type')
      const categoryId = query?.get('category_id')
      const products = mockProducts.filter(
        (p) => (!type || p.type === type) && (!categoryId || p.category_id === categoryId),
      )
      return { products, pagination: { page: 1, page_size: 100, total: products.length } }
    },
  },
  {
    method: 'POST',
    match: (s) => s[0] === 'events' && s[2] === 'products' && !s[3],
    handler: (_s, _m, body) => {
      const b = body as Record<string, unknown>
      const newProduct = {
        id: `prod-new-${Date.now()}`,
        event_id: MOCK_EVENT_ID,
        category_id: null,
        category_name: null,
        name: b?.name ?? 'Nuevo Producto',
        description: b?.description ?? '',
        price: b?.price ?? 0,
        currency: 'ARS',
        type: 'single' as const,
        is_active: true,
        image_url: null,
        combo_lines: [],
      }
      return { product: newProduct }
    },
  },
  {
    method: 'PATCH',
    match: (s) => s[0] === 'events' && s[2] === 'products' && !!s[3] && !s[4],
    handler: (s, _m, body) => {
      const product = mockProducts.find((p) => p.id === s[3]) ?? mockProducts[0]
      return { product: { ...product, ...(body as object) } }
    },
  },
  {
    method: 'DELETE',
    match: (s) => s[0] === 'events' && s[2] === 'products' && !!s[3] && !s[4],
    handler: () => ({ ok: true }),
  },

  // ── Product promotions ────────────────────────────────────────────────────
  {
    method: 'GET',
    match: (s) => s[0] === 'events' && s[2] === 'products' && s[4] === 'promotion',
    handler: () => ({ promotion: null }),
  },
  {
    method: 'GET',
    match: (s) => s[0] === 'events' && s[2] === 'product-promotions',
    handler: () => ({ promotions: [] }),
  },

  // ── Scanner ───────────────────────────────────────────────────────────────
  {
    method: 'POST',
    match: (s) => s[0] === 'events' && s[2] === 'scan-qr' && s[3] === 'preview',
    handler: (_s, _m, body) => {
      const id = (body as { order_id?: string })?.order_id
      return { order: mockOrders.find((o) => o.id === id) ?? mockOrders[0] }
    },
  },
  {
    method: 'POST',
    match: (s) => s[0] === 'events' && s[2] === 'scan-qr' && !s[3],
    handler: (_s, _m, body) => {
      const b = body as { order_id?: string; item_quantities?: Record<string, number> }
      const order = mockOrders.find((o) => o.id === b?.order_id) ?? mockOrders[0]
      const qty = b?.item_quantities ?? {}
      const items = order.items.map((i) => {
        const add = qty[i.id] ?? 0
        const redeemedQuantity = Math.min(i.quantity, (i.redeemedQuantity ?? 0) + add)
        return { ...i, redeemedQuantity, redeemedAt: add > 0 ? new Date().toISOString() : i.redeemedAt }
      })
      const done = items.every((i) => i.redeemedQuantity >= i.quantity)
      return { order: { ...order, items, status: done ? 'delivered' : 'partially_delivered' } }
    },
  },

  // ── Catalog blocks ────────────────────────────────────────────────────────
  {
    method: 'GET',
    match: (s) => s[0] === 'events' && s[2] === 'blocks' && !s[3],
    handler: () => ({ blocks: mockBlocks }),
  },

  // ── Tickets ───────────────────────────────────────────────────────────────
  {
    method: 'GET',
    match: (s) => s[0] === 'events' && s[2] === 'tickets' && !s[3],
    handler: (_s, _m, _b, query) => ({ tickets: query?.get('kind') === 'parking' ? mockParkingTickets : mockTickets }),
  },

  // ── Cortesías ─────────────────────────────────────────────────────────────
  {
    method: 'GET',
    match: (s) => s[0] === 'events' && s[2] === 'courtesies' && !s[3],
    handler: () => ({ courtesies: mockCourtesies.slice(0, 20) }),
  },
  {
    method: 'POST',
    match: (s) => s[0] === 'events' && s[2] === 'courtesies' && !s[3],
    handler: (segments, _m, body) => {
      const b = (body ?? {}) as {
        kind?: 'parking' | 'ticket'
        ticket_id?: string
        customer_name?: string
        customer_email?: string
        vehicle_plate?: string
        customer_dni?: string
        quantity?: number
      }
      const fail = (error: string, field: string) => {
        throw new MockHttpError(400, { error, field })
      }
      const parking = b.kind === 'parking'
      const types = parking ? mockParkingTickets : mockTickets
      const type = types.find((t) => t.id === b.ticket_id)
      if (!type) throw new MockHttpError(404, { error: 'Ese tipo no existe en el evento' })
      if (!b.customer_name?.trim()) fail('Poné el nombre de la persona', 'customer_name')
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(b.customer_email ?? '')) fail('Revisá el email: ahí le llega el QR', 'customer_email')
      if (parking && !/^[A-Z0-9]{6,7}$/i.test(b.vehicle_plate?.replace(/\s/g, '') ?? '')) fail('Revisá la patente', 'vehicle_plate')
      if (parking && !/^\d{7,8}$/.test(b.customer_dni?.replace(/\D/g, '') ?? '')) fail('Revisá el DNI', 'customer_dni')
      const quantity = parking ? 1 : Math.max(1, Math.floor(b.quantity ?? 1))
      if (quantity > 10) fail('Máximo 10 por cortesía', 'quantity')

      const courtesy = {
        id: `court-${Date.now()}`,
        order_number: Math.max(...mockCourtesies.map((c) => c.order_number ?? 0)) + 1,
        event_id: segments[1],
        event_name: mockEvent.name,
        customer_name: b.customer_name!.trim(),
        customer_email: b.customer_email!.trim(),
        vehicle_plate: parking ? b.vehicle_plate!.replace(/\s/g, '').toUpperCase() : null,
        item: type.name,
        quantity,
        status: 'paid',
        created_at: new Date().toISOString(),
      }
      mockCourtesies.unshift(courtesy)
      return { courtesy }
    },
  },

  // ── Payments ──────────────────────────────────────────────────────────────
  {
    method: 'GET',
    match: (s) => s[0] === 'events' && s[2] === 'payments',
    handler: (_s, _m, _b, query) => {
      const status = query?.get('status')
      const payments = status ? mockPayments.filter((p) => p.status === status) : mockPayments
      return { payments, pagination: { page: 1, page_size: 20, total: payments.length } }
    },
  },

  // ── Pickup points ─────────────────────────────────────────────────────────
  {
    method: 'GET',
    match: (s) => s[0] === 'events' && s[2] === 'pickup-points' && !s[3],
    handler: () => ({
      pickup_points: mockPickupPoints,
      pagination: { page: 1, page_size: 100, total: mockPickupPoints.length },
    }),
  },
  {
    method: 'POST',
    match: (s) => s[0] === 'events' && s[2] === 'pickup-points' && !s[3],
    handler: (_s, _m, body) => {
      const b = body as Record<string, unknown>
      return {
        pickup_point: {
          id: `pp-new-${Date.now()}`,
          event_id: MOCK_EVENT_ID,
          name: b?.name ?? 'Nuevo punto',
          description: b?.description ?? '',
          is_active: true,
          products: [],
        },
      }
    },
  },
  {
    method: 'PATCH',
    match: (s) => s[0] === 'events' && s[2] === 'pickup-points' && !!s[3] && !s[4],
    handler: (s, _m, body) => {
      const pp = mockPickupPoints.find((p) => p.id === s[3]) ?? mockPickupPoints[0]
      return { pickup_point: { ...pp, ...(body as object) } }
    },
  },
  {
    method: 'DELETE',
    match: (s) => s[0] === 'events' && s[2] === 'pickup-points' && !!s[3] && !s[4],
    handler: () => ({ ok: true }),
  },
  {
    method: 'PUT',
    match: (s) => s[0] === 'events' && s[2] === 'pickup-points' && !!s[3] && s[4] === 'products',
    handler: () => ({ ok: true }),
  },

  // ── Storefront (buyer) ────────────────────────────────────────────────────
  {
    method: 'GET',
    match: (s) => s[0] === 'catalog' && s[1] === 'storefront' && !!s[2] && !s[3],
    handler: () => mockStorefront,
  },
  {
    method: 'POST',
    match: (s) => s[0] === 'catalog' && s[1] === 'storefront' && !!s[2] && s[3] === 'orders',
    handler: () => ({
      order_id: `order-mock-${Date.now()}`,
      status: 'pending',
      checkout_url: null,
    }),
  },
  {
    method: 'GET',
    match: (s) => s[0] === 'catalog' && s[1] === 'orders' && !!s[2],
    handler: (s) => {
      const order = mockOrders.find((o) => o.id === s[2]) ?? mockOrders[0]
      return {
        order_id: order.id,
        order_number: order.order_number,
        status: order.status,
        payment_status: order.payment_status,
        total_amount: order.total,
        customer_name: order.customer_name,
        payment_method: order.payment_method,
        checkout_url: null,
        items: order.items.map((i) => ({
          product_id: i.product_id,
          product_name: i.name,
          unit_price: i.price,
          quantity: i.quantity,
          subtotal: i.subtotal,
        })),
        created_at: order.created_at,
      }
    },
  },

  // ── Tenant / partner ──────────────────────────────────────────────────────
  {
    method: 'GET',
    match: (s) => s[0] === 'me' && s[1] === 'tenant',
    handler: () => ({
      tenant: {
        id: 'tenant-001',
        subdomain: 'demo',
        name: 'Demo Corp',
        partner: null,
        domains: [],
      },
    }),
  },
  {
    method: 'GET',
    match: (s) => s[0] === 'public' && s[1] === 'tenant-by-host',
    handler: () => ({
      tenant: {
        id: 'tenant-001',
        subdomain: 'demo',
        name: 'Demo Corp',
        theme: null,
      },
    }),
  },

  // ── Herramientas nuevas (datos de toolsData) ─────────────────────────────
  {
    method: 'GET',
    match: (s) => s[0] === 'events' && s[2] === 'dashboard' && s[3] === 'compare-options',
    handler: () => ({
      events: mockOtherEvents.filter(e => e.status === 'closed').map(e => ({ id: e.id, name: e.name, starts_at: e.starts_at })),
      default_id: null,
    }),
  },
  {
    method: 'GET',
    match: (s) => s[0] === 'events' && s[2] === 'regrets' && !s[3],
    handler: (_s, _m, _b, q) => {
      const status = q?.get('status')
      const regrets = status ? mockRegrets.filter(r => r.status === status) : mockRegrets
      return {
        regrets,
        pagination: { page: 1, page_size: 30, total: regrets.length },
        pending_count: mockRegrets.filter(r => r.status === 'pending').length,
      }
    },
  },
  {
    method: 'GET',
    match: (s) => s[0] === 'events' && s[2] === 'regrets' && !!s[3],
    handler: (s) => {
      const regret = mockRegrets.find(r => r.id === s[3])
      if (!regret) throw new MockHttpError(404, { error: 'Solicitud no encontrada' })
      const orders = mockOrders.filter(o => o.customerEmail === regret.email)
      return { regret, orders }
    },
  },
  {
    method: 'PATCH',
    match: (s) => s[0] === 'events' && s[2] === 'regrets' && !!s[3],
    handler: (s, _m, body) => {
      const regret = mockRegrets.find(r => r.id === s[3])
      if (!regret) throw new MockHttpError(404, { error: 'Solicitud no encontrada' })
      regret.status = (body as { status: string }).status
      return { regret }
    },
  },
  {
    method: 'GET',
    match: (s) => s[0] === 'events' && s[2] === 'customers' && !s[3],
    handler: (_s, _m, _b, q) => {
      const term = (q?.get('q') ?? '').toLowerCase()
      const customers = term
        ? mockCustomers.filter(c => `${c.name} ${c.email} ${c.phone} ${c.dni}`.toLowerCase().includes(term))
        : mockCustomers
      return { customers, pagination: { page: 1, page_size: 50, total: customers.length } }
    },
  },
  {
    method: 'GET',
    match: (s) => s[0] === 'events' && s[2] === 'announcements' && !s[3],
    handler: () => ({ announcements: mockAnnouncements, defaults: mockAnnouncementDefaults }),
  },
  {
    method: 'POST',
    match: (s) => s[0] === 'events' && s[2] === 'announcements' && s[3] === 'audience',
    handler: (_s, _m, body) => {
      const type = (body as { audience?: { type?: string } })?.audience?.type
      return { count: type === 'all' || !type ? 1840 : 731 }
    },
  },
  {
    method: 'POST',
    match: (s) => s[0] === 'events' && s[2] === 'announcements' && s[3] === 'preview',
    handler: () => ({ html: mockAnnouncementPreviewHtml }),
  },
  {
    method: 'GET',
    match: (s) => s[0] === 'events' && s[2] === 'commission',
    handler: () => mockCommission,
  },
  {
    method: 'GET',
    match: (s) => s[0] === 'events' && s[2] === 'parking' && s[3] === 'reservations',
    handler: (_s, _m, _b, q) => {
      const status = q?.get('status') ?? 'all'
      const term = (q?.get('q') ?? '').toLowerCase()
      let reservations = mockParkingReservations
      if (status === 'in') reservations = reservations.filter(r => r.entered)
      if (status === 'pending') reservations = reservations.filter(r => !r.entered)
      if (term) reservations = reservations.filter(r => `${r.customerName} ${r.vehiclePlate} ${r.customerDni}`.toLowerCase().includes(term))
      const entered = mockParkingReservations.filter(r => r.entered).length
      return {
        reservations,
        counts: { all: mockParkingReservations.length, in: entered, pending: mockParkingReservations.length - entered },
      }
    },
  },

  // ── Health ────────────────────────────────────────────────────────────────
  {
    method: 'GET',
    match: (s) => s[0] === 'health',
    handler: () => ({ status: 'ok', service: 'mock', database: { configured: true, ok: true } }),
  },
]

/**
 * Resuelve la respuesta mock para una petición dada.
 * Devuelve `null` si ninguna ruta coincide.
 */
export function resolveMock(
  segments: string[],
  method: string,
  body?: unknown,
  query?: URLSearchParams,
): { status: number; json: unknown } | null {
  const route = routes.find(
    (r) => (r.method === '*' || r.method === method) && r.match(segments, method),
  )
  if (!route) {
    console.warn(`[MOCK] Sin handler para ${method} /${segments.join('/')}`)
    return { status: 404, json: { error: `Mock: ruta no encontrada: ${method} /${segments.join('/')}` } }
  }
  try {
    const data = route.handler(segments, method, body, query)
    return { status: 200, json: data }
  } catch (err) {
    if (err instanceof MockHttpError) return { status: err.status, json: err.json }
    console.error('[MOCK] Error en handler:', err)
    return { status: 500, json: { error: 'Error en mock handler' } }
  }
}

/** `RECAP_DEMO` en snake_case, como lo devuelve `GET /api/events/<id>/recap`. */
function recapDemoAsApi(): EventRecapResponse {
  const d = RECAP_DEMO
  const att = (a: typeof d.tickets) => (a ? { sold: a.sold, capacity: a.capacity, checked_in: a.checkedIn } : null)
  return {
    kind: d.kind ?? 'catalog',
    event: { name: d.event.name, venue: d.event.venue ?? null, starts_at: d.event.startsAt, cover_url: d.event.coverUrl ?? null },
    total_revenue: d.totalRevenue,
    order_count: d.orderCount,
    delivered_orders: d.deliveredOrders,
    presale: d.presale ?? null,
    hours: d.hours.map(h => ({
      day: h.day ?? d.event.startsAt.slice(0, 10),
      start: h.start,
      revenue: h.revenue,
      orders: h.orders,
      check_ins: h.checkIns ?? 0,
      ...(h.prevRevenue != null ? { prev_revenue: h.prevRevenue } : {}),
    })),
    top_products: d.topProducts.map(p => ({ name: p.name, quantity: p.quantity, revenue: p.revenue, image_url: p.imageUrl ?? null })),
    comparison: d.comparison ? { event_name: d.comparison.eventName, total_revenue: d.comparison.totalRevenue, order_count: d.comparison.orderCount } : null,
    tickets: att(d.tickets),
    parking: att(d.parking ?? null),
    accreditation: att(d.accreditation ?? null),
  }
}
