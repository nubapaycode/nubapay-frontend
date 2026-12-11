import { render, screen, within } from '@testing-library/react'

import { CommissionView } from '@/components/organizer/CommissionView'
import { fetchEventCommission, type CommissionSummary } from '@/lib/organizerWorkspace'

jest.mock('@/lib/organizerWorkspace', () => ({
  fetchEventCommission: jest.fn(),
}))

const mockFetch = fetchEventCommission as jest.MockedFunction<typeof fetchEventCommission>

const base: CommissionSummary = {
  range: null,
  total_due: 1500,
  commission: 1000,
  service_fee: 500,
  commission_rate: 0.01,
  revenue: 100000,
  paid_orders: 12,
  cancelled_orders: 2,
  by_day: [
    { date: '2026-12-01', orders: 5, commission: 400, service_fee: 200 },
    { date: '2026-12-03', orders: 7, commission: 600, service_fee: 300 },
  ],
}

describe('CommissionView', () => {
  beforeEach(() => mockFetch.mockReset())

  it('muestra el total, el desglose y cómo se calcula', async () => {
    mockFetch.mockResolvedValue({ ok: true, data: base })
    render(<CommissionView eventId="ev1" />)

    expect(await screen.findByText('Total a pagar a Nubapay')).toBeInTheDocument()
    expect(screen.getByText(/12 pedidos pagos en todo el evento/)).toBeInTheDocument()
    expect(screen.getByText(/2 cancelados no se cuentan/)).toBeInTheDocument()

    const calc = screen.getByRole('heading', { name: 'Cómo se calcula' }).closest('section') as HTMLElement
    expect(within(calc).getByText('Comisión (1%)')).toBeInTheDocument()
    expect(within(calc).getByText('Total a pagar')).toBeInTheDocument()
    expect(within(calc).getByText(/1,5%/)).toBeInTheDocument()

    // Tres días seguidos: el 2 de diciembre se completa con cero.
    const chart = screen.getByRole('heading', { name: 'Por día' }).closest('section') as HTMLElement
    expect(within(chart).getAllByRole('button')).toHaveLength(3)
  })

  it('usa la tasa de los pedidos, no la actual del evento', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      data: { ...base, commission_rate: 0.03, applied_rates: [{ rate: 0.025, base: 100000 }] },
    })
    render(<CommissionView eventId="ev1" />)
    expect(await screen.findByText('Comisión (2,5%)')).toBeInTheDocument()
    expect(screen.getByText('2,5% de las ventas')).toBeInTheDocument()
  })

  it('con tasas distintas muestra el rango y el detalle de cada una', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      data: {
        ...base,
        applied_rates: [
          { rate: 0.01, base: 40000 },
          { rate: 0.02, base: 30000 },
        ],
      },
    })
    render(<CommissionView eventId="ev1" />)
    expect(await screen.findByText('Comisión (1% a 2%)')).toBeInTheDocument()
    expect(screen.getByText('Según la tasa de cada pedido')).toBeInTheDocument()
    expect(screen.getByText(/La tasa cambió durante el evento/)).toBeInTheDocument()
    expect(screen.getByText(/^2% sobre/)).toBeInTheDocument()
  })

  it('sin ventas muestra el estado vacío', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      data: { ...base, total_due: 0, commission: 0, service_fee: 0, revenue: 0, paid_orders: 0, cancelled_orders: 0, by_day: [] },
    })
    render(<CommissionView eventId="ev1" />)
    expect(await screen.findByText('No hay ventas en todo el evento')).toBeInTheDocument()
    expect(screen.queryByText('Cómo se calcula')).not.toBeInTheDocument()
  })

  it('mientras carga muestra el skeleton con el selector de período', () => {
    mockFetch.mockReturnValue(new Promise(() => {}))
    render(<CommissionView eventId="ev1" />)
    expect(screen.getByRole('status', { name: 'Cargando comisión' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Período: Todo el evento' })).toBeInTheDocument()
  })

  it('muestra el error', async () => {
    mockFetch.mockResolvedValue({ ok: false, error: 'Sin permiso' })
    render(<CommissionView eventId="ev1" />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Sin permiso')
  })
})
