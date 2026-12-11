/**
 * Datos de prueba de las herramientas más nuevas (arrepentimientos, compradores, avisos, comisión, reservas
 * de parking). Los usan el modo mock y las capturas de la documentación. Todo es inventado.
 */
import { MOCK_EVENT_ID } from './data'

/** Otros eventos del organizador (Mis eventos y "comparar con"). */
export const mockOtherEvents = [
  {
    id: 'aaaaaaaa-0000-0000-0000-000000000002',
    name: 'Noche de Jazz en el Parque',
    slug: 'noche-de-jazz',
    description: 'Parque Rodó\n\nTres bandas en vivo al aire libre.',
    cover_image_url: 'https://images.unsplash.com/photo-1511192336575-5a79af67a629?w=1200&q=80',
    starts_at: '2026-04-18T21:00:00Z',
    ends_at: null,
    status: 'closed',
    is_active: false,
    membership: 'owner',
    order_count: 1284,
    total_revenue: 9412300,
  },
  {
    id: 'aaaaaaaa-0000-0000-0000-000000000003',
    name: 'Feria Gastronómica de Otoño',
    slug: 'feria-otono',
    description: 'Mercado Agrícola\n\nDos días de comida de autor.',
    cover_image_url: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=1200&q=80',
    starts_at: '2026-05-23T12:00:00Z',
    ends_at: null,
    status: 'closed',
    is_active: false,
    membership: 'owner',
    order_count: 812,
    total_revenue: 3961500,
  },
  {
    id: 'aaaaaaaa-0000-0000-0000-000000000004',
    name: 'Fin de año en la Rambla',
    slug: 'fin-de-ano',
    description: 'Rambla de Pocitos',
    cover_image_url: null,
    starts_at: '2026-12-31T22:00:00Z',
    ends_at: null,
    status: 'draft',
    is_active: true,
    membership: 'owner',
    order_count: 0,
    total_revenue: 0,
  },
]

export const mockRegrets = [
  {
    id: 'reg-1', eventId: MOCK_EVENT_ID, fullName: 'Martín Gómez', email: 'martin.gomez@ejemplo.com', bankAlias: 'martin.gomez.mp',
    whatsapp: '+59899123456', purchaseDetail: '2 entradas General', screenshotUrl: '', status: 'pending',
    createdAt: '2026-07-14T19:42:00Z', orderCount: 1,
  },
  {
    id: 'reg-2', eventId: MOCK_EVENT_ID, fullName: 'Valentina Díaz', email: 'valen.diaz@ejemplo.com', bankAlias: 'valen.diaz.uy',
    whatsapp: '+59898765432', purchaseDetail: 'Combo Clásico y 2 cervezas', screenshotUrl: '', status: 'pending',
    createdAt: '2026-07-14T16:05:00Z', orderCount: 1,
  },
  {
    id: 'reg-3', eventId: MOCK_EVENT_ID, fullName: 'Lucía Romero', email: 'lucia.romero@ejemplo.com', bankAlias: 'lu.romero',
    whatsapp: '+59894111222', purchaseDetail: 'Estacionamiento Auto', screenshotUrl: '', status: 'pending',
    createdAt: '2026-07-13T22:18:00Z', orderCount: 0,
  },
  {
    id: 'reg-4', eventId: MOCK_EVENT_ID, fullName: 'Tomás Benítez', email: 'tomas.b@ejemplo.com', bankAlias: 'tomas.benitez',
    whatsapp: '+59891333444', purchaseDetail: '1 entrada Campo VIP', screenshotUrl: '', status: 'resolved',
    createdAt: '2026-07-12T11:30:00Z', orderCount: 1,
  },
]

const CUSTOMER_ROWS: [string, string, string, string, string, string, number, number, number, number, boolean][] = [
  // nombre, email, teléfono, dni, sexo, nacimiento, pedidos, cortesías, unidades, pagado, whatsapp
  ['María García', 'maria.garcia@ejemplo.com', '+59899100200', '4.512.330-1', 'female', '1994-03-12', 4, 0, 9, 38400, true],
  ['Juan López', 'juanlopez@ejemplo.com', '+59898200300', '3.981.442-7', 'male', '1989-08-02', 3, 0, 7, 27100, false],
  ['Ana Martínez', 'ana.martinez@ejemplo.com', '+59894300400', '5.120.871-3', 'female', '1998-11-21', 2, 1, 6, 21800, true],
  ['Carlos Rodríguez', 'carlos.r@ejemplo.com', '+59891400500', '4.004.219-9', 'male', '1991-01-30', 2, 0, 4, 15600, false],
  ['Laura Pérez', 'lauperez@ejemplo.com', '+59899500600', '4.776.103-2', 'female', '1996-06-08', 2, 0, 5, 14900, true],
  ['Sofía Fernández', 'sofi.fernandez@ejemplo.com', '+59898600700', '5.331.920-4', 'female', '2000-09-17', 1, 1, 3, 11200, false],
  ['Martín Gómez', 'martin.gomez@ejemplo.com', '+59899123456', '4.218.665-0', 'male', '1993-04-25', 1, 0, 2, 30000, true],
  ['Valentina Díaz', 'valen.diaz@ejemplo.com', '+59898765432', '5.009.344-8', 'female', '1997-12-03', 1, 0, 3, 8400, false],
  ['Federico Silva', 'fede.silva@ejemplo.com', '+59894777888', '3.870.115-6', 'male', '1987-07-14', 1, 0, 2, 7200, false],
  ['Camila Torres', 'cami.torres@ejemplo.com', '+59891999000', '5.402.778-1', 'female', '2001-02-19', 1, 0, 1, 4500, true],
]

export const mockCustomers = CUSTOMER_ROWS.map(([name, email, phone, dni, gender, birth, orders, courtesies, units, paid, wa], i) => ({
  email,
  name,
  phone,
  dni,
  gender,
  birth_date: birth,
  age: 2026 - Number(birth.slice(0, 4)),
  plates: i === 1 ? ['AB 1234'] : [],
  orders_count: orders,
  courtesies_count: courtesies,
  units,
  total_paid: paid,
  first_purchase_at: `2026-06-${String(2 + i * 2).padStart(2, '0')}T15:20:00Z`,
  last_purchase_at: `2026-07-${String(14 - i).padStart(2, '0')}T21:${String(10 + i * 4).padStart(2, '0')}:00Z`,
  whatsapp_opt_in: wa,
}))

export const mockAnnouncements = [
  {
    id: 'ann-1', subject: 'Abrimos puertas a las 18 h', title: 'Abrimos puertas a las 18 h', body: 'Te esperamos el sábado.',
    ctaLabel: 'Ver catálogo', ctaUrl: 'https://nubapay.app/catalogo/demo-fest-2026', accentColor: '#C6FF00', showCover: true,
    greetByName: true, audience: { type: 'all', ids: [] }, audienceLabel: 'Todos los compradores', recipientCount: 1840,
    sentCount: 1832, failedCount: 8, status: 'partial', error: null, createdAt: '2026-07-14T12:00:00Z', finishedAt: '2026-07-14T12:06:00Z',
  },
  {
    id: 'ann-2', subject: 'Tu estacionamiento: entrá por la puerta 3', title: 'Entrá por la puerta 3', body: 'Cambió el acceso.',
    ctaLabel: null, ctaUrl: null, accentColor: '#111111', showCover: false, greetByName: true,
    audience: { type: 'tickets', ids: ['pk-1', 'pk-2'] }, audienceLabel: 'Auto, Camioneta', recipientCount: 262,
    sentCount: 262, failedCount: 0, status: 'sent', error: null, createdAt: '2026-07-12T18:30:00Z', finishedAt: '2026-07-12T18:31:00Z',
  },
  {
    id: 'ann-3', subject: '2x1 en tragos hasta las 20 h', title: '2x1 en tragos hasta las 20 h', body: 'Solo comprando por la app.',
    ctaLabel: 'Pedir ahora', ctaUrl: 'https://nubapay.app/catalogo/demo-fest-2026', accentColor: '#7C3AED', showCover: true,
    greetByName: false, audience: { type: 'categories', ids: ['cat-1'] }, audienceLabel: 'Cervezas & Tragos', recipientCount: 731,
    sentCount: 731, failedCount: 0, status: 'sent', error: null, createdAt: '2026-07-10T15:00:00Z', finishedAt: '2026-07-10T15:02:00Z',
  },
]

export const mockAnnouncementDefaults = {
  accentColor: '#C6FF00',
  storefrontUrl: 'https://nubapay.app/catalogo/demo-fest-2026',
  hasCover: true,
  ownerEmail: 'organizador@demo.com',
}

/** HTML del mail de ejemplo, generado con la plantilla real del backend. */
export const mockAnnouncementPreviewHtml = "<!DOCTYPE html>\n<html lang=\"es\">\n<head>\n  <meta charset=\"utf-8\">\n  <meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n  <meta name=\"color-scheme\" content=\"light only\">\n  <meta name=\"supported-color-schemes\" content=\"light only\">\n  <title>Abrimos puertas a las 18 h</title>\n  <link href=\"https://fonts.googleapis.com/css2?family=Geist:wght@400;500&display=swap\" rel=\"stylesheet\">\n  <style>\n    @media (max-width:600px) {\n      .nb-pad { padding-left:24px !important; padding-right:24px !important; }\n      .nb-title { font-size:24px !important; }\n      .nb-cell { display:block !important; width:100% !important; padding:0 !important; }\n      .nb-cell + .nb-cell { padding-top:14px !important; }\n    }\n  </style>\n</head>\n<body style=\"margin:0;padding:0;background:#f4f4f5;font-family:'Geist',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased\">\n  <div style=\"display:none;max-height:0;overflow:hidden;opacity:0;color:transparent\">Te esperamos el s\u00e1bado en el Estadio Centenario. Entr\u00e1 por la puerta norte con tu QR a mano: as\u00ed no hac\u00e9s fila. La barra abre a las 18:30.&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>\n  <table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"background:#f4f4f5\">\n    <tr>\n      <td align=\"center\" style=\"padding:36px 12px 44px\">\n        <table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"max-width:560px\">\n          <tr>\n            <td style=\"padding:0 4px 16px\">\n              <table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\">\n                <tr>\n                  <td valign=\"middle\" style=\"width:24px;font-size:0;line-height:0\"><img src=\"https://nubapay.app/icon-192.png\" width=\"24\" height=\"24\" alt=\"\" style=\"display:block;width:24px;height:24px;border:0;outline:none;border-radius:6px;object-fit:contain\" /></td>\n                  <td valign=\"middle\" style=\"padding-left:9px;font-size:15px;font-weight:500;letter-spacing:-0.01em;color:#18181b\">nubapay</td>\n                </tr>\n              </table>\n            </td>\n          </tr>\n          <tr>\n            <td style=\"background:#ffffff;border:1px solid #e4e4e7;border-radius:16px;overflow:hidden\">\n              <table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\">\n                \n          <tr>\n            <td style=\"padding:8px 8px 0\">\n              <img src=\"https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?w=1200&amp;q=80\" width=\"542\" alt=\"Demo Fest 2026\"\n                   style=\"display:block;width:100%;max-width:542px;height:auto;border:0;outline:none;border-radius:10px\" />\n            </td>\n          </tr>\n                <tr>\n                  <td class=\"nb-pad\" style=\"padding:32px 36px 36px\">\n                    <p style=\"margin:0 0 12px;font-size:13px;line-height:1.4;color:#71717a\">Aviso de Demo Fest 2026</p>\n                    <h1 class=\"nb-title\" style=\"margin:0 0 24px;font-size:28px;line-height:1.2;font-weight:500;letter-spacing:-0.025em;color:#09090b\">Abrimos puertas a las 18 h</h1>\n                    <p style=\"margin:0 0 16px;font-size:15px;line-height:1.65;color:#18181b\">Hola, Mar\u00eda:</p>\n                    <p style=\"margin:0 0 16px;font-size:15px;line-height:1.65;color:#3f3f46\">Te esperamos el s\u00e1bado en el Estadio Centenario.</p><p style=\"margin:0 0 16px;font-size:15px;line-height:1.65;color:#3f3f46\">Entr\u00e1 por la puerta norte con tu QR a mano: as\u00ed no hac\u00e9s fila. La barra abre a las 18:30.</p>\n                    \n              <table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"margin:28px 0 0\">\n                <tr>\n                  <td align=\"center\" bgcolor=\"#C6FF00\" style=\"border-radius:10px;background:#C6FF00\">\n                    <a href=\"https://nubapay.app/catalogo/demo-fest-2026\" target=\"_blank\"\n                       style=\"display:inline-block;padding:13px 22px;font-family:'Geist',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:15px;font-weight:500;line-height:1;color:#111111;text-decoration:none;border-radius:10px\">\n                      Ver cat\u00e1logo&nbsp;&rarr;\n                    </a>\n                  </td>\n                </tr>\n              </table>\n                  </td>\n                </tr>\n                <tr>\n                  <td class=\"nb-pad\" style=\"padding:20px 36px;background:#fafafa;border-top:1px solid #f0f0f1\">\n                    <table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\">\n                      <tr>\n                        <td class=\"nb-cell\" valign=\"top\" style=\"width:50%\">\n                          <p style=\"margin:0;font-size:12px;line-height:1.4;color:#71717a\">Evento</p>\n                          <p style=\"margin:3px 0 0;font-size:14px;line-height:1.4;font-weight:500;color:#18181b\">Demo Fest 2026</p>\n                        </td>\n                  <td class=\"nb-cell\" valign=\"top\" style=\"padding:0 0 0 24px;width:50%\">\n                    <p style=\"margin:0;font-size:12px;line-height:1.4;color:#71717a\">Fecha</p>\n                    <p style=\"margin:3px 0 0;font-size:14px;line-height:1.4;font-weight:500;color:#18181b\">15 de julio de 2026 a las 21:00</p>\n                  </td>\n                      </tr>\n                    </table>\n                  </td>\n                </tr>\n              </table>\n            </td>\n          </tr>\n          <tr>\n            <td align=\"center\" style=\"padding:22px 24px 0\">\n              <p style=\"margin:0;font-size:12px;line-height:1.6;color:#a1a1aa\">\n                Recib\u00eds este aviso porque compraste en Demo Fest 2026.<br>Enviado con nubapay.\n              </p>\n            </td>\n          </tr>\n        </table>\n      </td>\n    </tr>\n  </table>\n</body>\n</html>\n"

const COMMISSION_DAYS = [
  ['2026-07-01', 38, 4120, 6840], ['2026-07-02', 51, 5530, 9180], ['2026-07-03', 22, 2410, 3960], ['2026-07-04', 0, 0, 0],
  ['2026-07-05', 64, 7010, 11520], ['2026-07-06', 71, 7820, 12780], ['2026-07-07', 45, 4880, 8100], ['2026-07-08', 33, 3590, 5940],
  ['2026-07-09', 58, 6320, 10440], ['2026-07-10', 92, 10110, 16560], ['2026-07-11', 120, 13240, 21600], ['2026-07-12', 104, 11480, 18720],
  ['2026-07-13', 140, 15420, 25200], ['2026-07-14', 188, 20690, 33840],
] as const

export const mockCommission = {
  range: null,
  commission: COMMISSION_DAYS.reduce((s, d) => s + d[2], 0),
  service_fee: COMMISSION_DAYS.reduce((s, d) => s + d[3], 0),
  total_due: COMMISSION_DAYS.reduce((s, d) => s + d[2] + d[3], 0),
  commission_rate: 0.01,
  applied_rates: [{ rate: 0.01, base: COMMISSION_DAYS.reduce((s, d) => s + d[2], 0) * 100 }],
  service_fee_enabled: true,
  by_day: COMMISSION_DAYS.filter(d => d[1] > 0).map(([date, orders, commission, service_fee]) => ({ date, orders, commission, service_fee })),
  revenue: COMMISSION_DAYS.reduce((s, d) => s + d[2], 0) * 100,
  paid_orders: COMMISSION_DAYS.reduce((s, d) => s + d[1], 0),
  cancelled_orders: 6,
}

const RES = [
  ['María García', 'AB 1234', 'Auto', 'car', true],
  ['Juan López', 'SBC 4521', 'Camioneta', 'van', true],
  ['Ana Martínez', 'MAA 7788', 'Auto', 'car', false],
  ['Carlos Rodríguez', 'B 4410', 'Moto', 'motorcycle', false],
  ['Laura Pérez', 'SAF 1022', 'Auto', 'car', true],
  ['Sofía Fernández', 'SDE 3390', 'Auto', 'car', false],
  ['Federico Silva', 'STU 8812', 'Camioneta', 'van', false],
  ['Camila Torres', 'A 7731', 'Moto', 'motorcycle', true],
] as const

export const mockParkingReservations = RES.map(([name, plate, vehicle, icon, entered], i) => ({
  orderId: `order-pk-${i + 1}`,
  orderNumber: 1210 + i,
  customerName: name,
  customerEmail: `${name.toLowerCase().split(' ')[0]}@ejemplo.com`,
  customerPhone: `+5989${String(9100000 + i * 1311).slice(0, 7)}`,
  customerDni: `4.${String(100 + i * 37)}.${String(210 + i * 11)}-${i}`,
  vehiclePlate: plate,
  vehicle,
  icon,
  entered,
  enteredAt: entered ? `2026-07-15T${String(18 + (i % 3)).padStart(2, '0')}:${String(5 + i * 6).padStart(2, '0')}:00Z` : null,
  createdAt: `2026-07-${String(10 + (i % 5)).padStart(2, '0')}T14:00:00Z`,
}))
