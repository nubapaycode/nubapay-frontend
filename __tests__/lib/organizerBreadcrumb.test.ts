import { organizerBreadcrumb } from '@/lib/organizerBreadcrumb'

const base = '/eventos/ev1'
const at = (path: string) => organizerBreadcrumb(`${base}${path}`, base)

describe('organizerBreadcrumb', () => {
  it('herramientas sueltas: un solo paso', () => {
    expect(at('/resumen')).toEqual([{ label: 'Dashboard' }])
    expect(at('/equipo')).toEqual([{ label: 'Equipo' }])
    expect(at('/cobros')).toEqual([{ label: 'Cobros' }])
  })

  it('sub-herramientas: la sección y la herramienta', () => {
    expect(at('/tickets')).toEqual([{ label: 'Catálogo' }, { label: 'Tickets' }])
    expect(at('/pedidos')).toEqual([{ label: 'Pedidos' }])
    expect(at('/arrepentimientos')).toEqual([{ label: 'Pedidos' }, { label: 'Arrepentimientos' }])
  })

  it('Cobros tiene página de entrada: el paso es un link para volver', () => {
    expect(at('/metodos-pago')).toEqual([{ label: 'Cobros', href: `${base}/cobros` }, { label: 'Métodos de pago' }])
    expect(at('/metodos-pago/mobbex')).toEqual([
      { label: 'Cobros', href: `${base}/cobros` },
      { label: 'Métodos de pago', href: `${base}/metodos-pago` },
      { label: 'Mobbex' },
    ])
  })

  it('páginas de adentro: link a la herramienta', () => {
    expect(at('/arrepentimientos/r1')).toEqual([
      { label: 'Pedidos' },
      { label: 'Arrepentimientos', href: `${base}/arrepentimientos` },
      { label: 'Solicitud' },
    ])
    expect(at('/marca')).toEqual([{ label: 'Cuenta', href: `${base}/cuenta` }, { label: 'Marca y dominios' }])
  })

  it('fuera del panel del evento no hay ubicación', () => {
    expect(organizerBreadcrumb('/eventos', base)).toEqual([])
    expect(at('/desconocida')).toEqual([])
  })
})
