import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { RegretsView } from '@/components/organizer/RegretsView'
import { fetchOrganizerEventDetail } from '@/lib/organizerEvents'
import { fetchRegret, fetchRegrets, patchOrderStatus, patchRegretStatus } from '@/lib/organizerWorkspace'
import type { Order } from '@/types'

jest.mock('@/lib/organizerWorkspace', () => ({
  fetchRegrets: jest.fn(),
  fetchRegret: jest.fn(),
  patchOrderStatus: jest.fn(),
  patchRegretStatus: jest.fn(),
}))
jest.mock('@/lib/organizerEvents', () => ({ fetchOrganizerEventDetail: jest.fn() }))
jest.mock('@/lib/hooks/usePublicOrigin', () => ({ usePublicOrigin: () => 'https://fiesta.nubapay.app' }))

const regret = {
  id: 'r1',
  eventId: 'e1',
  fullName: 'Ana Pérez',
  email: 'ana@example.com',
  bankAlias: 'ana.perez.mp',
  whatsapp: '+54 9 11 1234 5678',
  purchaseDetail: '2 entradas generales',
  screenshotUrl: 'https://cdn.test/shot.webp',
  status: 'pending' as const,
  createdAt: '2026-11-01T15:00:00',
  orderCount: 2,
}
const other = { ...regret, id: 'r2', fullName: 'Bruno Díaz', email: 'bruno@example.com', orderCount: 0 }

function order(over: Partial<Order>): Order {
  return {
    id: 'o1',
    orderNumber: 12,
    eventId: 'e1',
    customerName: 'Ana Pérez',
    customerEmail: 'ana@example.com',
    items: [{ id: 'i1', productId: 'p1', name: 'Entrada general', price: 5000, quantity: 2 } as never],
    total: 10000,
    status: 'pending',
    qrToken: 'tok',
    createdAt: '2026-11-01T14:00:00',
    updatedAt: '2026-11-01T14:00:00',
    ...over,
  }
}

beforeEach(() => {
  jest.clearAllMocks()
  window.history.replaceState(null, '', '/eventos/e1/arrepentimientos')
  window.matchMedia = jest.fn().mockReturnValue({ matches: true }) as never
  jest.mocked(fetchOrganizerEventDetail).mockResolvedValue({ ok: true, event: { slug: 'fiesta-2026' } as never })
  jest.mocked(fetchRegrets).mockResolvedValue({
    ok: true,
    regrets: [regret, other],
    pagination: { page: 1, page_size: 30, total: 2 },
    pendingCount: 2,
  })
  jest.mocked(fetchRegret).mockImplementation(async (_e, id) => ({
    ok: true,
    regret: id === 'r1' ? regret : other,
    orders: id === 'r1' ? [order({}), order({ id: 'o2', orderNumber: 13, status: 'delivered' })] : [],
  }))
})

describe('RegretsView', () => {
  it('copia el link público del formulario', async () => {
    const user = userEvent.setup()
    render(<RegretsView eventId="e1" />)

    const button = await screen.findByRole('button', { name: /Copiar link del formulario/ })
    await waitFor(() => expect(button).toBeEnabled())
    await user.click(button)
    expect(await navigator.clipboard.readText()).toBe('https://fiesta.nubapay.app/catalogo/fiesta-2026/arrepentimiento')
    expect(await screen.findByRole('button', { name: /Link copiado/ })).toBeInTheDocument()
  })

  it('lista las solicitudes y marca las que no tienen pedidos con ese e-mail', async () => {
    render(<RegretsView eventId="e1" />)
    expect(await screen.findByRole('button', { name: 'Ver solicitud de Ana Pérez' })).toBeInTheDocument()
    expect(screen.getByText('2 pedidos')).toBeInTheDocument()
    expect(screen.getByText('Sin coincidencias')).toBeInTheDocument()
    expect(within(screen.getByRole('tab', { name: /Pendientes/ })).getByText('2')).toBeInTheDocument()
  })

  it('abre el detalle en un panel, guarda la solicitud en la URL y pasa a la siguiente con ↓', async () => {
    const user = userEvent.setup()
    render(<RegretsView eventId="e1" />)
    await user.click(await screen.findByRole('button', { name: 'Ver solicitud de Ana Pérez' }))

    const panel = screen.getByRole('dialog', { name: 'Arrepentimiento de Ana Pérez' })
    expect(within(panel).getByText('ana.perez.mp')).toBeInTheDocument()
    expect(within(panel).getByRole('link', { name: 'Abrir chat de WhatsApp' })).toHaveAttribute('href', 'https://wa.me/5491112345678')
    expect(await within(panel).findByText('Pedido #12')).toBeInTheDocument()
    expect(window.location.search).toBe('?solicitud=r1')

    await user.keyboard('{ArrowDown}')
    const next = await screen.findByRole('dialog', { name: 'Arrepentimiento de Bruno Díaz' })
    expect(await within(next).findByRole('link', { name: /Buscar “Bruno Díaz” en Pedidos/ })).toHaveAttribute(
      'href',
      '/eventos/e1/pedidos?q=Bruno%20D%C3%ADaz',
    )

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(window.location.search).toBe('')
  })

  it('abre directo la solicitud que viene en la URL', async () => {
    window.history.replaceState(null, '', '/eventos/e1/arrepentimientos?estado=todas&solicitud=r2')
    render(<RegretsView eventId="e1" />)
    expect(await screen.findByRole('dialog', { name: 'Arrepentimiento de Bruno Díaz' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Todas' })).toHaveAttribute('aria-selected', 'true')
    await waitFor(() => expect(fetchRegrets).toHaveBeenCalledWith('e1', expect.objectContaining({ status: undefined })))
  })

  it('pide confirmación dentro del panel, avisa que no devuelve el pago y recién ahí cancela el QR', async () => {
    jest.mocked(patchOrderStatus).mockResolvedValue({ ok: true, order: order({ status: 'cancelled' }) })
    const user = userEvent.setup()
    render(<RegretsView eventId="e1" />)
    await user.click(await screen.findByRole('button', { name: 'Ver solicitud de Ana Pérez' }))
    const panel = screen.getByRole('dialog')

    // Solo el pedido sin entregar se puede cancelar.
    await within(panel).findByText('Ya entregado')
    await user.click(within(panel).getByRole('button', { name: 'Cancelar QR' }))
    expect(patchOrderStatus).not.toHaveBeenCalled()
    expect(within(panel).getByRole('note')).toHaveTextContent('Esto solo cancela el QR y no devuelve el pago')

    await user.click(within(panel).getByRole('button', { name: 'Sí, cancelar QR' }))
    await waitFor(() => expect(patchOrderStatus).toHaveBeenCalledWith('e1', 'o1', 'cancelled'))
    expect(await within(panel).findByText('QR cancelado')).toBeInTheDocument()
    expect(within(panel).getByText(/Cuando devuelvas el pago, marcala como gestionada/)).toBeInTheDocument()
  })

  it('marcar como gestionada actualiza la fila y el contador de pendientes', async () => {
    jest.mocked(patchRegretStatus).mockResolvedValue({ ok: true, regret: { ...regret, status: 'resolved' } })
    const user = userEvent.setup()
    render(<RegretsView eventId="e1" />)
    await user.click(await screen.findByRole('button', { name: 'Ver solicitud de Ana Pérez' }))

    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Marcar como gestionada' }))
    await waitFor(() => expect(patchRegretStatus).toHaveBeenCalledWith('e1', 'r1', 'resolved'))
    expect(await within(screen.getByRole('dialog')).findByRole('button', { name: 'Volver a pendiente' })).toBeInTheDocument()
    expect(within(screen.getByRole('tab', { name: /Pendientes/ })).getByText('1')).toBeInTheDocument()
  })
})
