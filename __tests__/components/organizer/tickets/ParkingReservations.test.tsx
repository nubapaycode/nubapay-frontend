import { fireEvent, render, screen, waitFor } from '@testing-library/react'

import { ParkingReservations } from '@/components/organizer/tickets/ParkingReservations'
import { fetchParkingReservations, type ParkingReservation } from '@/lib/organizerWorkspace'

jest.mock('@/lib/organizerWorkspace', () => ({
  fetchParkingReservations: jest.fn(),
}))

function makeReservations(n: number): ParkingReservation[] {
  return Array.from({ length: n }, (_, i) => ({
    orderId: `o${i + 1}`,
    orderNumber: i + 1,
    customerName: `Cliente ${i + 1}`,
    customerEmail: null,
    customerPhone: null,
    customerDni: null,
    vehiclePlate: `AA${String(i + 1).padStart(3, '0')}BB`,
    vehicle: 'Auto',
    icon: null,
    entered: false,
    enteredAt: null,
    createdAt: null,
  })) as ParkingReservation[]
}

function mockList(n: number) {
  ;(fetchParkingReservations as jest.Mock).mockResolvedValue({
    ok: true,
    reservations: makeReservations(n),
    counts: { all: n, pending: n, in: 0 },
  })
}

describe('ParkingReservations — paginación', () => {
  beforeEach(() => jest.clearAllMocks())

  it('no muestra la barra si entran en una sola página', async () => {
    mockList(5)
    render(<ParkingReservations eventId="e1" />)
    await screen.findByText('Cliente 1')
    expect(screen.queryByRole('navigation', { name: 'Paginación' })).not.toBeInTheDocument()
  })

  it('muestra 20 por página y navega a la siguiente', async () => {
    mockList(45)
    render(<ParkingReservations eventId="e1" />)
    await screen.findByText('Cliente 1')
    expect(screen.getByText('Cliente 20')).toBeInTheDocument()
    expect(screen.queryByText('Cliente 21')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '3' }))
    expect(await screen.findByText('Cliente 45')).toBeInTheDocument()
    expect(screen.queryByText('Cliente 20')).not.toBeInTheDocument()
  })

  it('vuelve a la primera página al cambiar de estado', async () => {
    mockList(45)
    render(<ParkingReservations eventId="e1" />)
    await screen.findByText('Cliente 1')
    fireEvent.click(screen.getByRole('button', { name: '2' }))
    await screen.findByText('Cliente 21')

    fireEvent.click(screen.getByRole('tab', { name: /Por ingresar/ }))
    await waitFor(() => expect(fetchParkingReservations).toHaveBeenLastCalledWith('e1', { q: '', status: 'pending' }))
    expect(await screen.findByText('Cliente 1')).toBeInTheDocument()
  })
})
