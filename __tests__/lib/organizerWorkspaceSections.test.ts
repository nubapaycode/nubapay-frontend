import type { WorkspaceSectionAccess } from '@/lib/organizerWorkspaceSections'
import { visibleSectionTabs } from '@/lib/organizerWorkspaceSections'
import { ORGANIZER_FULL_TOOLS, ORGANIZER_ZERO_TOOLS } from '@/lib/organizerStaffTools'

const segments = (tabs: { segment: string }[]) => tabs.map(t => t.segment)

const owner: WorkspaceSectionAccess = { membership: 'owner', tools: ORGANIZER_FULL_TOOLS }
const staff = (tools: Partial<typeof ORGANIZER_ZERO_TOOLS> = {}): WorkspaceSectionAccess => ({
  membership: 'staff',
  tools: { ...ORGANIZER_ZERO_TOOLS, ...tools },
})

describe('visibleSectionTabs', () => {
  it('el dueño ve todas las pestañas de cobros', () => {
    expect(segments(visibleSectionTabs('cobros', owner))).toEqual(['pagos', 'metodos-pago', 'cuentas-cobro', 'comision'])
  })

  it('un staff con permiso de pagos solo ve Pagos', () => {
    expect(segments(visibleSectionTabs('cobros', staff({ payments: true })))).toEqual(['pagos'])
  })

  it('un staff sin permiso de productos no ve el catálogo', () => {
    expect(visibleSectionTabs('catalogo', staff())).toEqual([])
  })

  it('el permiso de productos habilita Productos, Bloques y Tickets', () => {
    expect(segments(visibleSectionTabs('catalogo', staff({ products: true })))).toEqual([
      'productos',
      'bloques',
      'tickets',
    ])
  })

  it('las pestañas del catálogo respetan los módulos del evento', () => {
    expect(segments(visibleSectionTabs('catalogo', { ...owner, modules: ['tickets'] }))).toEqual(['tickets'])
    expect(segments(visibleSectionTabs('catalogo', { ...owner, modules: ['catalogo'] }))).toEqual([
      'productos',
      'bloques',
    ])
  })

  it('Pedidos agrupa pedidos (permiso de pedidos) y arrepentimientos (permiso de pagos)', () => {
    expect(segments(visibleSectionTabs('pedidos', staff({ orders: true })))).toEqual(['pedidos'])
    expect(segments(visibleSectionTabs('pedidos', staff({ orders: true, payments: true })))).toEqual(['pedidos', 'arrepentimientos'])
    expect(visibleSectionTabs('pedidos', staff())).toEqual([])
  })

  it('Compradores va con pagos y Cortesías con su permiso; Avisos solo el dueño', () => {
    expect(segments(visibleSectionTabs('clientes', staff({ payments: true, courtesies: true })))).toEqual(['clientes', 'cortesias'])
    expect(segments(visibleSectionTabs('clientes', staff({ courtesies: true })))).toEqual(['cortesias'])
    expect(segments(visibleSectionTabs('clientes', owner))).toEqual(['clientes', 'cortesias', 'avisos'])
  })

  it('Configuración: el dueño ve todo y un staff solo Tienda si tiene ese permiso', () => {
    expect(segments(visibleSectionTabs('configuracion', owner))).toEqual(['configuracion', 'tienda'])
    expect(segments(visibleSectionTabs('configuracion', staff({ storefront: true })))).toEqual(['tienda'])
    expect(visibleSectionTabs('configuracion', staff())).toEqual([])
  })
})
