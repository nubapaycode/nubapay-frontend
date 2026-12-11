import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { CustomersView } from '@/components/organizer/CustomersView'
import { type Customer, downloadCustomersCsv, fetchCustomers } from '@/lib/customers'

jest.mock('@/lib/customers', () => ({
  ...jest.requireActual('@/lib/customers'),
  fetchCustomers: jest.fn(),
  downloadCustomersCsv: jest.fn(),
}))

const ana: Customer = {
  email: 'ana@x.com',
  name: 'Ana Pérez',
  phone: '11 5555-1234',
  dni: '30123456',
  gender: 'female',
  birth_date: '1990-05-14',
  age: 36,
  plates: [],
  orders_count: 2,
  courtesies_count: 1,
  units: 3,
  total_paid: 60000,
  first_purchase_at: '2026-11-01T12:00:00Z',
  last_purchase_at: '2026-11-20T12:00:00Z',
  whatsapp_opt_in: true,
}

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(fetchCustomers).mockResolvedValue({ ok: true, data: { customers: [ana], total: 1 } })
  jest.mocked(downloadCustomersCsv).mockResolvedValue({ ok: true })
})

describe('CustomersView', () => {
  it('lista los clientes y al tocar uno muestra todos sus datos', async () => {
    const user = userEvent.setup()
    render(<CustomersView eventId="ev" />)
    expect((await screen.findAllByText('Ana Pérez')).length).toBeGreaterThan(0)
    await user.click(screen.getByRole('button', { name: 'Ver datos de Ana Pérez' }))
    expect(screen.getByRole('dialog', { name: 'Cliente Ana Pérez' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Abrir chat de WhatsApp' })).toHaveAttribute('href', 'https://wa.me/1155551234')
    expect(screen.getAllByText('14/05/1990 (36 años)').length).toBeGreaterThan(0)
    expect(screen.getAllByText('2 (1 cortesía)').length).toBeGreaterThan(0)
  })

  it('busca y exporta con la misma búsqueda', async () => {
    const user = userEvent.setup()
    render(<CustomersView eventId="ev" />)
    await screen.findAllByText('Ana Pérez')
    await user.type(screen.getByLabelText('Buscar clientes'), 'ana')
    await waitFor(() => expect(fetchCustomers).toHaveBeenLastCalledWith('ev', { q: 'ana', page: 1, pageSize: 50 }))
    await user.click(screen.getByRole('button', { name: 'Exportar' }))
    expect(downloadCustomersCsv).toHaveBeenCalledWith('ev', 'ana')
  })

  it('sin compras lo dice', async () => {
    jest.mocked(fetchCustomers).mockResolvedValue({ ok: true, data: { customers: [], total: 0 } })
    render(<CustomersView eventId="ev" />)
    expect(await screen.findByText('Todavía nadie compró.')).toBeInTheDocument()
  })
})
