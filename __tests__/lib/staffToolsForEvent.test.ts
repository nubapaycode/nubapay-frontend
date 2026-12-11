import { ORGANIZER_ZERO_TOOLS } from '@/lib/organizerStaffTools'
import { maskStaffTools, productsToolLabel, relevantStaffTools } from '@/lib/staffToolsForEvent'

describe('relevantStaffTools', () => {
  it('sin tipo conocido ofrece todo', () => {
    expect(relevantStaffTools(null)).toBeNull()
  })
  it('acreditación: sus cinco secciones y nada de ventas', () => {
    expect([...relevantStaffTools({ isAccreditation: true })!].sort()).toEqual(
      ['access_control', 'accreditation_admin', 'attendees', 'roster', 'scanner'],
    )
  })
  it('eventos de venta no ofrecen permisos de acreditación', () => {
    const t = relevantStaffTools({ modules: ['catalogo', 'tickets', 'parking'] })!
    expect(['attendees', 'access_control', 'accreditation_admin', 'roster'].some(k => t.has(k as never))).toBe(false)
  })
  it('puntos de retiro solo con catálogo', () => {
    expect(relevantStaffTools({ modules: ['tickets'] })!.has('pickup_points')).toBe(false)
    expect(relevantStaffTools({ modules: ['catalogo', 'tickets'] })!.has('pickup_points')).toBe(true)
    expect(relevantStaffTools({ modules: ['parking'] })!.has('orders')).toBe(true)
  })
  it('tienda es administración, arrepentimientos va con pagos y cortesías es aparte', () => {
    const t = relevantStaffTools({ modules: ['catalogo'] })!
    expect(t.has('storefront')).toBe(true)
    expect(t.has('regrets')).toBe(false)
    expect(t.has('courtesies')).toBe(true)
  })
})

describe('productsToolLabel', () => {
  it('nombra lo que vende el evento', () => {
    expect(productsToolLabel({ modules: ['catalogo'] }).label).toBe('Catálogo y promos')
    expect(productsToolLabel({ modules: ['tickets'] }).label).toBe('Tickets')
    expect(productsToolLabel({ modules: ['tickets', 'parking'] }).label).toBe('Tickets y Parking')
  })
})

describe('maskStaffTools', () => {
  it('apaga lo que no corresponde y no toca el resto', () => {
    const tools = { ...ORGANIZER_ZERO_TOOLS, orders: true, scanner: true }
    expect(maskStaffTools(tools, relevantStaffTools({ isAccreditation: true }))).toEqual({ ...ORGANIZER_ZERO_TOOLS, scanner: true })
    expect(maskStaffTools(tools, null)).toEqual(tools)
  })
})
