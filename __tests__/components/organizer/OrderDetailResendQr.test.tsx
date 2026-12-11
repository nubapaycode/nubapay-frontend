import { fireEvent, render, screen, waitFor } from '@testing-library/react'

import { OrderDetailSheet } from '@/components/organizer/orders/OrderDetailSheet'
import type { Order } from '@/types'

const base: Order = {
  id: 'o1',
  orderNumber: 24,
  eventId: 'e1',
  customerName: 'Facu',
  customerEmail: 'facu@example.com',
  items: [],
  total: 1,
  status: 'unredeemed' as Order['status'],
  paymentStatus: 'approved',
  qrToken: 'tok',
  createdAt: '2026-12-09T21:35:00Z',
  updatedAt: '2026-12-09T21:35:00Z',
}

const noop = jest.fn(async () => ({ ok: true as const }))

describe('OrderDetailSheet: Reenviar QR', () => {
  it('reenvía el QR y avisa a quién', async () => {
    const onResendQr = jest.fn(async () => ({ ok: true as const, sentTo: 'facu@example.com' }))
    render(<OrderDetailSheet order={base} onClose={() => {}} onCancelOrder={noop} onResendQr={onResendQr} />)
    fireEvent.click(screen.getByRole('button', { name: /Reenviar QR/ }))
    await waitFor(() => expect(screen.getByRole('button', { name: /Enviado/ })).toBeInTheDocument())
    expect(onResendQr).toHaveBeenCalledWith(base)
    expect(screen.getByText('Enviamos el QR a facu@example.com')).toBeInTheDocument()
  })

  it('muestra el error si no se pudo', async () => {
    const onResendQr = jest.fn(async () => ({ ok: false as const, error: 'Falló el envío' }))
    render(<OrderDetailSheet order={base} onClose={() => {}} onCancelOrder={noop} onResendQr={onResendQr} />)
    fireEvent.click(screen.getByRole('button', { name: /Reenviar QR/ }))
    await waitFor(() => expect(screen.getByRole('button', { name: /No se pudo/ })).toBeInTheDocument())
  })

  it.each([
    ['sin pago aprobado', { paymentStatus: 'pending' }],
    ['cancelado', { status: 'cancelled' as Order['status'] }],
    ['sin email', { customerEmail: null }],
  ])('no aparece en un pedido %s', (_, patch) => {
    render(
      <OrderDetailSheet order={{ ...base, ...patch }} onClose={() => {}} onCancelOrder={noop} onResendQr={jest.fn()} />,
    )
    expect(screen.queryByRole('button', { name: /Reenviar QR/ })).toBeNull()
  })
})
