/**
 * Datos de prueba para desarrollo sin backend.
 * Activar con: NEXT_PUBLIC_MOCK_API=true en .env.local
 */

export const MOCK_EVENT_ID = 'aaaaaaaa-0000-0000-0000-000000000001'
export const MOCK_CATALOG_SLUG = 'demo-fest-2026'

export const mockUser = {
  id: 'user-001',
  email: 'organizador@demo.com',
  name: 'Demo Organizador',
  tenant_subdomain: 'demo',
  partner: null,
  staff_memberships: [
    { event_id: MOCK_EVENT_ID, role: 'admin' },
  ],
  /**
   * Con `MOCK_PARKING_OWNER=true` el usuario demo es dueño de estacionamiento (entra a /estacionamiento y
   * /panel lo redirige ahí). Con `MOCK_ACCREDITATION=true` tiene el panel de acreditaciones (`/acreditaciones`).
   * Sin variables, tiene los módulos por defecto.
   */
  ...(process.env.MOCK_PARKING_OWNER === 'true'
    ? { modules: ['catalogo', 'tickets', 'parking', 'parking_owner'] }
    : process.env.MOCK_ACCREDITATION === 'true'
      ? { modules: ['catalogo', 'tickets', 'parking', 'accreditation'] }
      : {}),
}

/** Cuenta del estacionamiento (`/parking-owner/account`): el evento demo hace de evento base. */
export const mockParkingOwnerAccount = {
  base_event_id: MOCK_EVENT_ID,
  name: 'Estacionamiento Centenario',
  slug: 'estacionamiento-centenario',
  accepts_event_submissions: true,
  counts: { pending: 2, approved: 1, rejected: 0 },
  payments: { mp: true, sipago: false, mobbex: false },
}

export const mockEvent = {
  id: MOCK_EVENT_ID,
  name: 'Demo Fest 2026',
  slug: MOCK_CATALOG_SLUG,
  description: 'Estadio Centenario\n\nTres escenarios, food trucks y barra hasta el cierre.',
  venue: 'Estadio Centenario, Montevideo',
  cover_image_url: 'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?w=1600&q=80',
  starts_at: '2026-07-15T18:00:00Z',
  ends_at: null,
  status: 'active',
  is_active: true,
  membership: 'owner',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  user_id: 'user-001',
  /** Ofrece todo: así se ven las vistas de parking, entradas y catálogo. */
  modules: ['catalogo', 'tickets', 'parking'],
  /** Mercado Pago conectado: el panel no muestra el aviso de conectar pagos. */
  has_mp_token: true,
  has_mp_public_key: true,
  mp_card_enabled: true,
  parking_maps_url: 'https://maps.app.goo.gl/estadio-centenario',
  parking_maps_resolved_url: 'https://www.google.com/maps/place/Estadio+Centenario/@-34.8945,-56.1528,16z',
}

export const mockCategories = [
  { id: 'cat-1', name: 'Cervezas & Tragos', sort_order: 0, is_active: true },
  { id: 'cat-2', name: 'Sin Alcohol', sort_order: 1, is_active: true },
  { id: 'cat-3', name: 'Comidas', sort_order: 2, is_active: true },
  { id: 'cat-4', name: 'Snacks', sort_order: 3, is_active: true },
  { id: 'cat-5', name: 'Postres', sort_order: 4, is_active: true },
]

export const mockProducts = [
  // ── Cervezas & Tragos ─────────────────────────────────────────────────────
  {
    id: 'prod-1',
    event_id: MOCK_EVENT_ID,
    category_id: 'cat-1',
    category_name: 'Cervezas & Tragos',
    name: 'Cerveza Rubia 500ml',
    description: 'Lager bien fría, ideal para el show',
    price: 1200,
    currency: 'ARS',
    type: 'single' as const,
    is_active: true,
    image_url: 'https://images.unsplash.com/photo-1535958636474-b021ee887b13?w=400&q=80',
    combo_lines: [],
  },
  {
    id: 'prod-2',
    event_id: MOCK_EVENT_ID,
    category_id: 'cat-1',
    category_name: 'Cervezas & Tragos',
    name: 'IPA Artesanal 500ml',
    description: 'Lupulada, amarga y bien fría',
    price: 1800,
    currency: 'ARS',
    type: 'single' as const,
    is_active: true,
    image_url: 'https://images.unsplash.com/photo-1608270586620-248524c67de9?w=400&q=80',
    combo_lines: [],
  },
  {
    id: 'prod-3',
    event_id: MOCK_EVENT_ID,
    category_id: 'cat-1',
    category_name: 'Cervezas & Tragos',
    name: 'Fernet con Coca',
    description: 'Medida doble con Coca-Cola bien fría',
    price: 2500,
    currency: 'ARS',
    type: 'single' as const,
    is_active: true,
    image_url: 'https://images.unsplash.com/photo-1536935338788-846bb9981813?w=400&q=80',
    combo_lines: [],
  },
  {
    id: 'prod-4',
    event_id: MOCK_EVENT_ID,
    category_id: 'cat-1',
    category_name: 'Cervezas & Tragos',
    name: 'Vino en Copa',
    description: 'Copa de Malbec Mendocino',
    price: 2200,
    currency: 'ARS',
    type: 'single' as const,
    is_active: true,
    image_url: 'https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?w=400&q=80',
    combo_lines: [],
  },
  // ── Sin Alcohol ────────────────────────────────────────────────────────────
  {
    id: 'prod-5',
    event_id: MOCK_EVENT_ID,
    category_id: 'cat-2',
    category_name: 'Sin Alcohol',
    name: 'Gaseosa 500ml',
    description: 'Coca-Cola, Sprite o Fanta a elección',
    price: 800,
    currency: 'ARS',
    type: 'single' as const,
    is_active: true,
    image_url: 'https://images.unsplash.com/photo-1581006852262-e4307cf6283a?w=400&q=80',
    combo_lines: [],
  },
  {
    id: 'prod-6',
    event_id: MOCK_EVENT_ID,
    category_id: 'cat-2',
    category_name: 'Sin Alcohol',
    name: 'Agua Mineral 500ml',
    description: 'Con o sin gas',
    price: 500,
    currency: 'ARS',
    type: 'single' as const,
    is_active: true,
    image_url: 'https://images.unsplash.com/photo-1548839140-29a749e1cf4d?w=400&q=80',
    combo_lines: [],
  },
  {
    id: 'prod-7',
    event_id: MOCK_EVENT_ID,
    category_id: 'cat-2',
    category_name: 'Sin Alcohol',
    name: 'Energizante 473ml',
    description: 'Red Bull o Monster para aguantar toda la noche',
    price: 1800,
    currency: 'ARS',
    type: 'single' as const,
    is_active: true,
    image_url: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=400&q=80',
    combo_lines: [],
  },
  {
    id: 'prod-8',
    event_id: MOCK_EVENT_ID,
    category_id: 'cat-2',
    category_name: 'Sin Alcohol',
    name: 'Limonada Natural',
    description: 'Exprimida al momento con jengibre y menta',
    price: 1200,
    currency: 'ARS',
    type: 'single' as const,
    is_active: true,
    image_url: 'https://images.unsplash.com/photo-1621263764928-df1444c5e859?w=400&q=80',
    combo_lines: [],
  },
  // ── Comidas ────────────────────────────────────────────────────────────────
  {
    id: 'prod-9',
    event_id: MOCK_EVENT_ID,
    category_id: 'cat-3',
    category_name: 'Comidas',
    name: 'Hamburguesa Clásica',
    description: 'Pan brioche, carne 180g, lechuga, tomate y cheddar',
    price: 3500,
    currency: 'ARS',
    type: 'single' as const,
    is_active: true,
    image_url: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&q=80',
    combo_lines: [],
  },
  {
    id: 'prod-10',
    event_id: MOCK_EVENT_ID,
    category_id: 'cat-3',
    category_name: 'Comidas',
    name: 'Hamburguesa BBQ',
    description: 'Doble carne, bacon crocante y salsa barbacoa ahumada',
    price: 4800,
    currency: 'ARS',
    type: 'single' as const,
    is_active: true,
    image_url: 'https://images.unsplash.com/photo-1553979459-d2229ba7433b?w=400&q=80',
    combo_lines: [],
  },
  {
    id: 'prod-11',
    event_id: MOCK_EVENT_ID,
    category_id: 'cat-3',
    category_name: 'Comidas',
    name: 'Choripán',
    description: 'Chorizo colorado con chimichurri casero',
    price: 2000,
    currency: 'ARS',
    type: 'single' as const,
    is_active: true,
    image_url: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&q=80',
    combo_lines: [],
  },
  {
    id: 'prod-12',
    event_id: MOCK_EVENT_ID,
    category_id: 'cat-3',
    category_name: 'Comidas',
    name: 'Pizza al Corte (2 porciones)',
    description: 'Mozzarella + tomate o fugazzeta, recién horneada',
    price: 2800,
    currency: 'ARS',
    type: 'single' as const,
    is_active: true,
    image_url: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=400&q=80',
    combo_lines: [],
  },
  // ── Snacks ─────────────────────────────────────────────────────────────────
  {
    id: 'prod-13',
    event_id: MOCK_EVENT_ID,
    category_id: 'cat-4',
    category_name: 'Snacks',
    name: 'Papas Fritas',
    description: 'Porción grande con sal gruesa y dips a elección',
    price: 1400,
    currency: 'ARS',
    type: 'single' as const,
    is_active: true,
    image_url: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=400&q=80',
    combo_lines: [],
  },
  {
    id: 'prod-14',
    event_id: MOCK_EVENT_ID,
    category_id: 'cat-4',
    category_name: 'Snacks',
    name: 'Nachos con Queso',
    description: 'Nachos crocantes con salsa cheddar caliente y jalapeños',
    price: 1800,
    currency: 'ARS',
    type: 'single' as const,
    is_active: true,
    image_url: 'https://images.unsplash.com/photo-1513456852971-30c0b8199d4d?w=400&q=80',
    combo_lines: [],
  },
  {
    id: 'prod-15',
    event_id: MOCK_EVENT_ID,
    category_id: 'cat-4',
    category_name: 'Snacks',
    name: 'Maní Tostado',
    description: 'Bolsa 100g, con sal o picante',
    price: 600,
    currency: 'ARS',
    type: 'single' as const,
    is_active: true,
    image_url: 'https://images.unsplash.com/photo-1536816579748-4ecb3f03d72a?w=400&q=80',
    combo_lines: [],
  },
  // ── Postres ────────────────────────────────────────────────────────────────
  {
    id: 'prod-16',
    event_id: MOCK_EVENT_ID,
    category_id: 'cat-5',
    category_name: 'Postres',
    name: 'Brownie con Helado',
    description: 'Brownie tibio de chocolate con 2 bochas de helado',
    price: 2200,
    currency: 'ARS',
    type: 'single' as const,
    is_active: true,
    image_url: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=400&q=80',
    combo_lines: [],
  },
  {
    id: 'prod-17',
    event_id: MOCK_EVENT_ID,
    category_id: 'cat-5',
    category_name: 'Postres',
    name: 'Helado en Vasito',
    description: '3 bochas a elección: chocolate, vainilla o dulce de leche',
    price: 1400,
    currency: 'ARS',
    type: 'single' as const,
    is_active: true,
    image_url: 'https://images.unsplash.com/photo-1560008581-09826d1de69e?w=400&q=80',
    combo_lines: [],
  },
  // ── Combos ─────────────────────────────────────────────────────────────────
  {
    id: 'combo-1',
    event_id: MOCK_EVENT_ID,
    category_id: null,
    category_name: null,
    name: 'Combo Clásico',
    description: 'Hamburguesa Clásica + Papas + Gaseosa',
    price: 4900,
    currency: 'ARS',
    type: 'combo' as const,
    is_active: true,
    image_url: 'https://images.unsplash.com/photo-1585238342024-78d387f4a707?w=400&q=80',
    combo_lines: [
      { product_id: 'prod-9', quantity: 1, name: 'Hamburguesa Clásica' },
      { product_id: 'prod-13', quantity: 1, name: 'Papas Fritas' },
      { product_id: 'prod-5', quantity: 1, name: 'Gaseosa 500ml' },
    ],
  },
  {
    id: 'combo-2',
    event_id: MOCK_EVENT_ID,
    category_id: null,
    category_name: null,
    name: 'Combo BBQ Premium',
    description: 'Hamburguesa BBQ + Papas + Cerveza Rubia',
    price: 6500,
    currency: 'ARS',
    type: 'combo' as const,
    is_active: true,
    image_url: 'https://images.unsplash.com/photo-1432139509613-5c4255815697?w=400&q=80',
    combo_lines: [
      { product_id: 'prod-10', quantity: 1, name: 'Hamburguesa BBQ' },
      { product_id: 'prod-13', quantity: 1, name: 'Papas Fritas' },
      { product_id: 'prod-1', quantity: 1, name: 'Cerveza Rubia 500ml' },
    ],
  },
  {
    id: 'combo-3',
    event_id: MOCK_EVENT_ID,
    category_id: null,
    category_name: null,
    name: 'Combo Para Dos',
    description: '2 Choripanes + 2 Cervezas + Nachos',
    price: 7200,
    currency: 'ARS',
    type: 'combo' as const,
    is_active: true,
    image_url: 'https://images.unsplash.com/photo-1436076863939-06870fe779c2?w=400&q=80',
    combo_lines: [
      { product_id: 'prod-11', quantity: 2, name: 'Choripán' },
      { product_id: 'prod-1', quantity: 2, name: 'Cerveza Rubia 500ml' },
      { product_id: 'prod-14', quantity: 1, name: 'Nachos con Queso' },
    ],
  },
  {
    id: 'combo-4',
    event_id: MOCK_EVENT_ID,
    category_id: null,
    category_name: null,
    name: 'Combo Familiar',
    description: '4 Hamburguesas Clásicas + 4 Gaseosas + 2 Papas',
    price: 19500,
    currency: 'ARS',
    type: 'combo' as const,
    is_active: true,
    image_url: 'https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?w=400&q=80',
    combo_lines: [
      { product_id: 'prod-9', quantity: 4, name: 'Hamburguesa Clásica' },
      { product_id: 'prod-5', quantity: 4, name: 'Gaseosa 500ml' },
      { product_id: 'prod-13', quantity: 2, name: 'Papas Fritas' },
    ],
  },
]

type MockOrderStatus = 'paid' | 'partially_delivered' | 'delivered'

/** Canastas de ejemplo (se elige una por pedido). */
const MOCK_BASKETS: { product_id: string; name: string; price: number; quantity: number; category_name: string }[][] = [
  [
    { product_id: 'prod-1', name: 'Cerveza Rubia 500ml', price: 900, quantity: 2, category_name: 'Cervezas & Tragos' },
    { product_id: 'prod-13', name: 'Papas Fritas', price: 1400, quantity: 1, category_name: 'Snacks' },
  ],
  [{ product_id: 'prod-3', name: 'Fernet con Coca', price: 2500, quantity: 2, category_name: 'Cervezas & Tragos' }],
  [
    { product_id: 'prod-9', name: 'Hamburguesa Clásica', price: 3500, quantity: 1, category_name: 'Comidas' },
    { product_id: 'prod-5', name: 'Gaseosa 500ml', price: 800, quantity: 1, category_name: 'Sin Alcohol' },
  ],
  [
    { product_id: 'prod-2', name: 'IPA Artesanal 500ml', price: 1800, quantity: 3, category_name: 'Cervezas & Tragos' },
    { product_id: 'prod-14', name: 'Nachos con Queso', price: 2200, quantity: 1, category_name: 'Snacks' },
  ],
  [{ product_id: 'prod-6', name: 'Agua Mineral 500ml', price: 800, quantity: 2, category_name: 'Sin Alcohol' }],
  [
    { product_id: 'prod-11', name: 'Choripán', price: 2800, quantity: 2, category_name: 'Comidas' },
    { product_id: 'prod-1', name: 'Cerveza Rubia 500ml', price: 900, quantity: 2, category_name: 'Cervezas & Tragos' },
  ],
]

const makeMockOrder = (n: number, status: MockOrderStatus, paymentMethod: 'mp' | 'cash' | 'transfer' = 'mp') => {
  const items = MOCK_BASKETS[n % MOCK_BASKETS.length].map(i => ({ ...i, subtotal: i.price * i.quantity }))
  const mins = 17 * 60 + n * 11
  const hh = String(Math.floor(mins / 60)).padStart(2, '0')
  const mm = String(mins % 60).padStart(2, '0')
  return {
    id: `order-${String(n).padStart(8, '0')}-0000-0000-000000000001`,
    order_number: n,
    event_id: MOCK_EVENT_ID,
    customer_name: '',
    status,
    payment_status: 'approved',
    payment_method: paymentMethod,
    qr_token: `qr-${n}`,
    total: items.reduce((s, i) => s + i.subtotal, 0),
    items,
    checkout_url: null,
    created_at: `2026-07-15T${hh}:${mm}:00Z`,
    updated_at: `2026-07-15T${hh}:${mm}:00Z`,
  }
}

const MOCK_CUSTOMERS = [
  ['María García', 'maria.garcia@ejemplo.com'],
  ['Juan López', 'juanlopez@ejemplo.com'],
  ['Ana Martínez', 'ana.martinez@ejemplo.com'],
  ['Carlos Rodríguez', 'carlos.r@ejemplo.com'],
  ['Laura Pérez', 'lauperez@ejemplo.com'],
  ['Sofía Fernández', 'sofi.fernandez@ejemplo.com'],
  ['Martín Gómez', 'martin.gomez@ejemplo.com'],
  ['Valentina Díaz', 'valen.diaz@ejemplo.com'],
] as const

/** Alias en camelCase: el panel del organizador lee los pedidos con estos nombres. */
const withCamelCase = (o: ReturnType<typeof makeMockOrder>) => {
  const [name, email] = MOCK_CUSTOMERS[(o.order_number - 1) % MOCK_CUSTOMERS.length]
  const redeemed = o.status === 'delivered'
  const partial = o.status === 'partially_delivered'
  const items = o.items.map((i, idx) => ({
    ...i,
    id: `${o.id}-item-${idx}`,
    productId: i.product_id,
    categoryName: i.category_name,
    redeemedQuantity: redeemed ? i.quantity : partial && idx === 0 ? i.quantity : 0,
    redeemedAt: redeemed || (partial && idx === 0) ? o.updated_at : null,
  }))
  return {
    ...o,
    customer_name: name,
    items,
    orderNumber: 1040 + o.order_number,
    eventId: o.event_id,
    customerName: name,
    customerEmail: email,
    paymentStatus: o.payment_status,
    paymentMethod: o.payment_method,
    qrToken: o.qr_token,
    createdAt: o.created_at,
    updatedAt: o.updated_at,
  }
}

export const mockOrders = [
  makeMockOrder(12, 'paid', 'mp'),
  makeMockOrder(11, 'paid', 'mp'),
  makeMockOrder(10, 'partially_delivered', 'mp'),
  makeMockOrder(9, 'paid', 'cash'),
  makeMockOrder(8, 'delivered', 'mp'),
  makeMockOrder(7, 'paid', 'transfer'),
  makeMockOrder(6, 'delivered', 'mp'),
  makeMockOrder(5, 'delivered', 'cash'),
  makeMockOrder(4, 'paid', 'mp'),
  makeMockOrder(3, 'delivered', 'mp'),
  makeMockOrder(2, 'partially_delivered', 'mp'),
  makeMockOrder(1, 'delivered', 'mp'),
].map(withCamelCase)

export const mockPayments = mockOrders.map((o, i) => ({
  id: `pay-${i + 1}`,
  order_id: o.id,
  order_number: o.orderNumber,
  customer_name: o.customerName,
  amount: o.total,
  currency: 'ARS',
  status: o.payment_status,
  provider: o.payment_method === 'mp' ? 'MercadoPago' : o.payment_method === 'cash' ? 'cash' : 'transfer',
  channel: o.payment_method,
  paid_at: o.created_at,
  created_at: o.created_at,
}))

export const mockPickupPoints = [
  {
    id: 'pp-1',
    event_id: MOCK_EVENT_ID,
    name: 'Mostrador Principal',
    description: 'Entrada norte, cerca de la tribuna',
    is_active: true,
    products: [
      { product_id: 'prod-1', name: 'Cerveza Rubia 500ml', type: 'single', is_active: true },
      { product_id: 'prod-2', name: 'IPA Artesanal 500ml', type: 'single', is_active: true },
      { product_id: 'prod-9', name: 'Hamburguesa Clásica', type: 'single', is_active: true },
      { product_id: 'prod-10', name: 'Hamburguesa BBQ', type: 'single', is_active: true },
      { product_id: 'prod-13', name: 'Papas Fritas', type: 'single', is_active: true },
    ],
  },
  {
    id: 'pp-2',
    event_id: MOCK_EVENT_ID,
    name: 'Mostrador Sur',
    description: 'Tribuna sur, planta baja',
    is_active: true,
    products: [
      { product_id: 'prod-5', name: 'Gaseosa 500ml', type: 'single', is_active: true },
      { product_id: 'prod-6', name: 'Agua Mineral 500ml', type: 'single', is_active: true },
      { product_id: 'prod-11', name: 'Choripán', type: 'single', is_active: true },
      { product_id: 'prod-12', name: 'Pizza al Corte', type: 'single', is_active: true },
      { product_id: 'prod-14', name: 'Nachos con Queso', type: 'single', is_active: true },
    ],
  },
  {
    id: 'pp-3',
    event_id: MOCK_EVENT_ID,
    name: 'Bar VIP',
    description: 'Acceso exclusivo palco, vinos y tragos premium',
    is_active: true,
    products: [
      { product_id: 'prod-3', name: 'Fernet con Coca', type: 'single', is_active: true },
      { product_id: 'prod-4', name: 'Vino en Copa', type: 'single', is_active: true },
      { product_id: 'prod-16', name: 'Brownie con Helado', type: 'single', is_active: true },
      { product_id: 'prod-17', name: 'Helado en Vasito', type: 'single', is_active: true },
    ],
  },
  {
    id: 'pp-4',
    event_id: MOCK_EVENT_ID,
    name: 'Snack Corner',
    description: 'Pasillo oeste, nivel campo',
    is_active: true,
    products: [
      { product_id: 'prod-7', name: 'Energizante 473ml', type: 'single', is_active: true },
      { product_id: 'prod-8', name: 'Limonada Natural', type: 'single', is_active: true },
      { product_id: 'prod-15', name: 'Maní Tostado', type: 'single', is_active: true },
    ],
  },
]

const MOCK_HOURLY_REVENUE = [182400, 241900, 318700, 296300, 402800, 455100, 388600, 214900]
const MOCK_HOURLY_ORDERS = [41, 55, 72, 66, 89, 101, 86, 47]

export const mockDashboard = {
  total_revenue: 2500700,
  order_count: 557,
  avg_ticket: 4489.6,
  active_orders: 64,
  delivered_orders: 471,
  by_status: { pending: 0, paid: 52, partially_delivered: 12, delivered: 471, cancelled: 22 },
  hourly: MOCK_HOURLY_REVENUE.map((revenue, i) => ({ hour: `${16 + i}h`, revenue })),
  series: {
    kind: 'hourly' as const,
    points: MOCK_HOURLY_REVENUE.map((revenue, i) => ({ label: `${16 + i}h`, revenue, orders: MOCK_HOURLY_ORDERS[i] })),
  },
  range: null,
  comparison: null,
  filters: { payment: null, product: null },
  payment_breakdown: [
    { key: 'mp' as const, count: 362, revenue: 1689400 },
    { key: 'cash' as const, count: 141, revenue: 571300 },
    { key: 'transfer' as const, count: 54, revenue: 240000 },
  ],
  top_products: [
    { name: 'Cerveza Rubia 500ml', quantity: 412, revenue: 370800 },
    { name: 'Fernet con Coca', quantity: 268, revenue: 670000 },
    { name: 'Hamburguesa Clásica', quantity: 191, revenue: 668500 },
    { name: 'Combo Clásico', quantity: 122, revenue: 597800 },
    { name: 'Agua sin gas', quantity: 118, revenue: 94400 },
    { name: 'Papas Fritas', quantity: 96, revenue: 134400 },
    { name: 'IPA Artesanal 500ml', quantity: 71, revenue: 127800 },
    { name: 'Combo Para Dos', quantity: 33, revenue: 237600 },
  ],
  live: {
    orders_last_hour: 47,
    revenue_last_hour: 214900,
    per_minute: [1, 2, 0, 1, 3, 2, 1, 0, 2, 4, 3, 1, 2, 2, 0, 1, 3, 5, 4, 2, 1, 2, 3, 1, 0, 2, 3, 4, 2, 1],
  },
}

/** Respuesta del storefront para el comprador (GET /catalog/storefront/:slug). */
export const mockStorefront = {
  event: {
    id: MOCK_EVENT_ID,
    name: 'Demo Fest 2026',
    description: 'El mejor festival del año con comidas, bebidas y mucha música. ¡Disfrutá sin filas!',
    coverImageUrl: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=1200&q=80',
    startsAt: '2026-07-15T18:00:00Z',
    venue: 'Estadio Centenario, Montevideo',
  },
  products: [
    // Cervezas & Tragos
    {
      id: 'prod-1',
      name: 'Cerveza Rubia 500ml',
      description: 'Lager bien fría, ideal para el show',
      price: 900,
      listPrice: 1200,
      promoLabel: '25% OFF',
      category: 'Cervezas & Tragos',
      imageUrl: 'https://images.unsplash.com/photo-1535958636474-b021ee887b13?w=400&q=80',
      available: true,
    },
    {
      id: 'prod-2',
      name: 'IPA Artesanal 500ml',
      description: 'Lupulada, amarga y bien fría',
      price: 1800,
      category: 'Cervezas & Tragos',
      imageUrl: 'https://images.unsplash.com/photo-1608270586620-248524c67de9?w=400&q=80',
      available: true,
    },
    {
      id: 'prod-3',
      name: 'Fernet con Coca',
      description: 'Medida doble con Coca-Cola bien fría',
      price: 2500,
      category: 'Cervezas & Tragos',
      imageUrl: 'https://images.unsplash.com/photo-1536935338788-846bb9981813?w=400&q=80',
      available: true,
    },
    {
      id: 'prod-4',
      name: 'Vino en Copa',
      description: 'Copa de Malbec Mendocino',
      price: 2200,
      category: 'Cervezas & Tragos',
      imageUrl: 'https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?w=400&q=80',
      available: true,
    },
    // Sin Alcohol
    {
      id: 'prod-5',
      name: 'Gaseosa 500ml',
      description: 'Coca-Cola, Sprite o Fanta a elección',
      price: 800,
      category: 'Sin Alcohol',
      imageUrl: 'https://images.unsplash.com/photo-1581006852262-e4307cf6283a?w=400&q=80',
      available: true,
    },
    {
      id: 'prod-6',
      name: 'Agua Mineral 500ml',
      description: 'Con o sin gas',
      price: 500,
      category: 'Sin Alcohol',
      imageUrl: 'https://images.unsplash.com/photo-1548839140-29a749e1cf4d?w=400&q=80',
      available: true,
    },
    {
      id: 'prod-7',
      name: 'Energizante 473ml',
      description: 'Red Bull o Monster para aguantar toda la noche',
      price: 1800,
      category: 'Sin Alcohol',
      imageUrl: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=400&q=80',
      available: true,
    },
    {
      id: 'prod-8',
      name: 'Limonada Natural',
      description: 'Exprimida al momento con jengibre y menta',
      price: 1200,
      category: 'Sin Alcohol',
      imageUrl: 'https://images.unsplash.com/photo-1621263764928-df1444c5e859?w=400&q=80',
      available: true,
    },
    // Comidas
    {
      id: 'prod-9',
      name: 'Hamburguesa Clásica',
      description: 'Pan brioche, carne 180g, lechuga, tomate y cheddar',
      price: 2800,
      listPrice: 3500,
      promoLabel: '20% OFF',
      category: 'Comidas',
      imageUrl: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&q=80',
      available: true,
    },
    {
      id: 'prod-10',
      name: 'Hamburguesa BBQ',
      description: 'Doble carne, bacon crocante y salsa barbacoa ahumada',
      price: 4800,
      category: 'Comidas',
      imageUrl: 'https://images.unsplash.com/photo-1553979459-d2229ba7433b?w=400&q=80',
      available: true,
    },
    {
      id: 'prod-11',
      name: 'Choripán',
      description: 'Chorizo colorado con chimichurri casero',
      price: 2000,
      category: 'Comidas',
      imageUrl: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&q=80',
      available: true,
    },
    {
      id: 'prod-12',
      name: 'Pizza al Corte (2 porciones)',
      description: 'Mozzarella + tomate o fugazzeta, recién horneada',
      price: 2800,
      category: 'Comidas',
      imageUrl: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=400&q=80',
      available: true,
    },
    // Snacks
    {
      id: 'prod-13',
      name: 'Papas Fritas',
      description: 'Porción grande con sal gruesa y dips a elección',
      price: 1400,
      category: 'Snacks',
      imageUrl: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=400&q=80',
      available: true,
    },
    {
      id: 'prod-14',
      name: 'Nachos con Queso',
      description: 'Nachos crocantes con salsa cheddar caliente y jalapeños',
      price: 1800,
      category: 'Snacks',
      imageUrl: 'https://images.unsplash.com/photo-1513456852971-30c0b8199d4d?w=400&q=80',
      available: true,
    },
    {
      id: 'prod-15',
      name: 'Maní Tostado',
      description: 'Bolsa 100g, con sal o picante',
      price: 600,
      category: 'Snacks',
      imageUrl: 'https://images.unsplash.com/photo-1536816579748-4ecb3f03d72a?w=400&q=80',
      available: true,
    },
    // Postres
    {
      id: 'prod-16',
      name: 'Brownie con Helado',
      description: 'Brownie tibio de chocolate con 2 bochas de helado',
      price: 2200,
      category: 'Postres',
      imageUrl: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=400&q=80',
      available: true,
    },
    {
      id: 'prod-17',
      name: 'Helado en Vasito',
      description: '3 bochas a elección: chocolate, vainilla o dulce de leche',
      price: 1400,
      category: 'Postres',
      imageUrl: 'https://images.unsplash.com/photo-1560008581-09826d1de69e?w=400&q=80',
      available: true,
    },
  ],
  combos: [
    {
      id: 'combo-1',
      name: 'Combo Clásico',
      description: 'Hamburguesa Clásica + Papas + Gaseosa',
      price: 4900,
      listPrice: 5700,
      promoLabel: '14% OFF',
      imageUrl: 'https://images.unsplash.com/photo-1585238342024-78d387f4a707?w=400&q=80',
      available: true,
      products: [
        { id: 'prod-9', name: 'Hamburguesa Clásica', description: '', price: 3500, category: 'Comidas', imageUrl: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&q=80', available: true, quantity: 1 },
        { id: 'prod-13', name: 'Papas Fritas', description: '', price: 1400, category: 'Snacks', imageUrl: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=400&q=80', available: true, quantity: 1 },
        { id: 'prod-5', name: 'Gaseosa 500ml', description: '', price: 800, category: 'Sin Alcohol', imageUrl: 'https://images.unsplash.com/photo-1581006852262-e4307cf6283a?w=400&q=80', available: true, quantity: 1 },
      ],
    },
    {
      id: 'combo-2',
      name: 'Combo BBQ Premium',
      description: 'Hamburguesa BBQ + Papas + Cerveza Rubia',
      price: 6500,
      listPrice: 7400,
      promoLabel: '12% OFF',
      imageUrl: 'https://images.unsplash.com/photo-1432139509613-5c4255815697?w=400&q=80',
      available: true,
      products: [
        { id: 'prod-10', name: 'Hamburguesa BBQ', description: '', price: 4800, category: 'Comidas', imageUrl: 'https://images.unsplash.com/photo-1553979459-d2229ba7433b?w=400&q=80', available: true, quantity: 1 },
        { id: 'prod-13', name: 'Papas Fritas', description: '', price: 1400, category: 'Snacks', imageUrl: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=400&q=80', available: true, quantity: 1 },
        { id: 'prod-1', name: 'Cerveza Rubia 500ml', description: '', price: 1200, category: 'Cervezas & Tragos', imageUrl: 'https://images.unsplash.com/photo-1535958636474-b021ee887b13?w=400&q=80', available: true, quantity: 1 },
      ],
    },
    {
      id: 'combo-3',
      name: 'Combo Para Dos',
      description: '2 Choripanes + 2 Cervezas + Nachos',
      price: 7200,
      listPrice: 8200,
      promoLabel: '12% OFF',
      imageUrl: 'https://images.unsplash.com/photo-1436076863939-06870fe779c2?w=400&q=80',
      available: true,
      products: [
        { id: 'prod-11', name: 'Choripán', description: '', price: 2000, category: 'Comidas', imageUrl: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&q=80', available: true, quantity: 2 },
        { id: 'prod-1', name: 'Cerveza Rubia 500ml', description: '', price: 1200, category: 'Cervezas & Tragos', imageUrl: 'https://images.unsplash.com/photo-1535958636474-b021ee887b13?w=400&q=80', available: true, quantity: 2 },
        { id: 'prod-14', name: 'Nachos con Queso', description: '', price: 1800, category: 'Snacks', imageUrl: 'https://images.unsplash.com/photo-1513456852971-30c0b8199d4d?w=400&q=80', available: true, quantity: 1 },
      ],
    },
    {
      id: 'combo-4',
      name: 'Combo Familiar',
      description: '4 Hamburguesas Clásicas + 4 Gaseosas + 2 Papas',
      price: 19500,
      listPrice: 23200,
      promoLabel: '16% OFF',
      imageUrl: 'https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?w=400&q=80',
      available: true,
      products: [
        { id: 'prod-9', name: 'Hamburguesa Clásica', description: '', price: 3500, category: 'Comidas', imageUrl: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&q=80', available: true, quantity: 4 },
        { id: 'prod-5', name: 'Gaseosa 500ml', description: '', price: 800, category: 'Sin Alcohol', imageUrl: 'https://images.unsplash.com/photo-1581006852262-e4307cf6283a?w=400&q=80', available: true, quantity: 4 },
        { id: 'prod-13', name: 'Papas Fritas', description: '', price: 1400, category: 'Snacks', imageUrl: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=400&q=80', available: true, quantity: 2 },
      ],
    },
  ],
  // Casos variados para revisar el diseño de /tickets/:slug
  tickets: [
    { id: 'ticket-1', kind: 'ticket' as const, name: 'Entrada General', description: 'Acceso al predio desde las 18:00. Incluye acceso a todos los escenarios.', price: 15000, available: true, remaining: null },
    { id: 'ticket-2', kind: 'ticket' as const, name: 'Entrada VIP', description: 'Acceso preferencial, zona VIP con barra exclusiva, baños privados y vista frontal al escenario principal.', price: 35000, available: true, remaining: 8 },
    { id: 'ticket-3', kind: 'ticket' as const, name: 'Early Bird', description: 'Preventa con precio especial.', price: 10000, available: true, remaining: 0 },
    { id: 'ticket-4', kind: 'ticket' as const, name: 'Estacionamiento', description: 'Un vehículo, válido por todo el evento.', price: 5000, available: true, remaining: 120 },
    { id: 'ticket-5', kind: 'ticket' as const, name: 'Backstage Meet & Greet', description: 'Encuentro con los artistas después del show.', price: 80000, available: false, remaining: null },
    { id: 'ticket-6', kind: 'ticket' as const, name: 'Menor (6 a 12 años)', description: '', price: 7500, available: true, remaining: 42 },
  ],
  service_fee_percent: { ticket: 5, product: 2 },
  theme: null,
}

export const mockBlocks = [
  {
    id: 'block-1',
    title: 'Para arrancar la noche',
    banner_image_url: 'https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?w=1200&q=80',
    sort_order: 0,
    is_active: true,
    products: [
      { product_id: 'prod-1', name: 'Cerveza Rubia 500ml', type: 'single', is_active: true },
      { product_id: 'prod-3', name: 'Fernet con Coca', type: 'single', is_active: true },
      { product_id: 'prod-2', name: 'IPA Artesanal 500ml', type: 'single', is_active: true },
    ],
  },
  {
    id: 'block-2',
    title: 'Combos para compartir',
    banner_image_url: 'https://images.unsplash.com/photo-1550547660-d9450f859349?w=1200&q=80',
    sort_order: 1,
    is_active: true,
    products: [
      { product_id: 'prod-9', name: 'Hamburguesa Clásica', type: 'single', is_active: true },
      { product_id: 'prod-10', name: 'Hamburguesa BBQ', type: 'single', is_active: true },
    ],
  },
]

export const mockTickets = [
  { id: 'tk-1', name: 'General', description: 'Acceso al predio desde las 18 h', price: 15000, currency: 'ARS', stock: 2000, sold: 1240, reserved: 1262, revenue: 18600000, redeemed: 812, sort_order: 0, is_active: true },
  { id: 'tk-2', name: 'Campo VIP', description: 'Sector preferencial frente al escenario', price: 32000, currency: 'ARS', stock: 400, sold: 371, reserved: 380, revenue: 11872000, redeemed: 205, sort_order: 1, is_active: true },
  { id: 'tk-3', name: 'Menor (6 a 12 años)', description: 'Con un adulto responsable', price: 7500, currency: 'ARS', stock: null, sold: 96, reserved: 96, revenue: 720000, redeemed: 41, sort_order: 2, is_active: true },
  { id: 'tk-4', name: 'Preventa', description: 'Primera tanda, agotada', price: 11000, currency: 'ARS', stock: 500, sold: 500, reserved: 500, revenue: 5500000, redeemed: 388, sort_order: 3, is_active: false },
]

/** Tipos de vehículo (`tickets?kind=parking`). */
export const mockParkingTickets = [
  { id: 'pk-1', kind: 'parking', icon: 'car', name: 'Auto', description: 'Un auto, válido por todo el evento', price: 8000, currency: 'ARS', stock: 300, sold: 214, reserved: 220, revenue: 1712000, redeemed: 160, sort_order: 0, is_active: true },
  { id: 'pk-2', kind: 'parking', icon: 'van', name: 'Camioneta', description: 'Pick-up o utilitario', price: 11000, currency: 'ARS', stock: 80, sold: 52, reserved: 55, revenue: 572000, redeemed: 31, sort_order: 1, is_active: true },
  { id: 'pk-3', kind: 'parking', icon: 'motorcycle', name: 'Moto', description: '', price: 4000, currency: 'ARS', stock: null, sold: 96, reserved: 96, revenue: 384000, redeemed: 70, sort_order: 2, is_active: true },
]

/** Cortesías ya generadas (las nuevas se suman arriba mientras corre el servidor). */
export const mockCourtesies = [
  { id: 'court-1', order_number: 1101, event_id: MOCK_EVENT_ID, event_name: 'Demo Fest 2026', customer_name: 'Lucía Romero', customer_email: 'lucia.romero@ejemplo.com', vehicle_plate: 'AE482KD', item: 'Auto', quantity: 1, status: 'paid', created_at: '2026-11-25T21:14:00Z' },
  { id: 'court-2', order_number: 1100, event_id: MOCK_EVENT_ID, event_name: 'Demo Fest 2026', customer_name: 'Prensa · Radio Sur', customer_email: 'produccion@radiosur.com', vehicle_plate: null, item: 'Campo VIP', quantity: 4, status: 'paid', created_at: '2026-11-25T18:40:00Z' },
  { id: 'court-3', order_number: 1097, event_id: MOCK_EVENT_ID, event_name: 'Demo Fest 2026', customer_name: 'Tomás Benítez', customer_email: 'tomas.b@ejemplo.com', vehicle_plate: 'AB123CD', item: 'Camioneta', quantity: 1, status: 'delivered', created_at: '2026-11-24T16:05:00Z' },
  { id: 'court-4', order_number: 1090, event_id: MOCK_EVENT_ID, event_name: 'Demo Fest 2026', customer_name: 'Sofía Fernández', customer_email: 'sofi.fernandez@ejemplo.com', vehicle_plate: null, item: 'General', quantity: 2, status: 'paid', created_at: '2026-11-22T12:30:00Z' },
]
