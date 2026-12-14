import { splitMobileBar, visibleNavItems } from '@/components/organizer/EventOrganizerSidebar'
import type { OrganizerStaffTools } from '@/lib/authSession'
import { ORGANIZER_FULL_TOOLS } from '@/lib/organizerStaffTools'

const bar = (modules: string[], tools: OrganizerStaffTools = ORGANIZER_FULL_TOOLS, membership: 'owner' | 'staff' = 'owner') => {
  const { left, fab, right } = splitMobileBar(visibleNavItems('/e', tools, membership, modules))
  return { left: left.map(i => i.label), fab: fab?.label, right: right.map(i => i.label) }
}

describe('barra inferior', () => {
  it('con todos los módulos: dos accesos, escáner y un acceso (más "Ver más")', () => {
    expect(bar(['catalogo', 'tickets', 'parking'])).toEqual({ left: ['Dashboard', 'Catálogo'], fab: 'Escáner', right: ['Pedidos'] })
  })

  it('sin Catálogo, otra herramienta ocupa su lugar y el escáner sigue en el medio', () => {
    expect(bar(['parking'])).toEqual({ left: ['Dashboard', 'Parking'], fab: 'Escáner', right: ['Pedidos'] })
  })

  it('sin permiso de escáner van todos los accesos seguidos', () => {
    const b = bar(['catalogo'], { ...ORGANIZER_FULL_TOOLS, scanner: false })
    expect(b).toEqual({ left: ['Dashboard', 'Catálogo', 'Pedidos'], fab: undefined, right: [] })
  })
})
