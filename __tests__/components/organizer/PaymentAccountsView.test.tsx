import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { PaymentAccountsView } from '@/components/organizer/PaymentAccountsView'
import { browserFetch } from '@/lib/browserFetch'

jest.mock('@/lib/browserFetch', () => ({ browserFetch: jest.fn() }))
jest.mock('@/lib/authSession', () => ({
  authHeadersJson: () => ({ Authorization: 'Bearer test', 'Content-Type': 'application/json' }),
}))

const mockFetch = browserFetch as jest.MockedFunction<typeof browserFetch>

const json = (body: unknown, status = 200) =>
  ({ ok: status < 400, status, json: async () => body }) as Response

const mp = {
  provider: 'mp',
  label: 'Mercado Pago',
  primary_connected: true,
  all_full: false,
  accounts: [
    {
      id: 'primary', is_primary: true, label: 'Cuenta principal', cap_amount: 1000000, used_amount: 1000000,
      is_active: true, connected: true, has_public_key: true, is_current: false, can_delete: false,
    },
    {
      id: 'a1', is_primary: false, label: 'Cuenta de Juan', cap_amount: null, used_amount: 25000,
      is_active: true, connected: true, has_public_key: false, is_current: true, can_delete: true,
    },
  ],
}
const sipago = { provider: 'sipago', label: 'Sipago', primary_connected: false, all_full: false, accounts: [] }

beforeEach(() => {
  mockFetch.mockReset()
})

it('muestra las cuentas en orden, la que cobra ahora y el tope', async () => {
  mockFetch.mockResolvedValueOnce(json({ providers: [mp, sipago], pending_hold_minutes: 30 }))
  render(<PaymentAccountsView eventId="ev1" />)

  expect(await screen.findByText('Cuenta de Juan')).toBeInTheDocument()
  expect(screen.getByText('Cobrando ahora')).toBeInTheDocument()
  expect(screen.getByText(/llegó al tope/)).toBeInTheDocument()
  expect(screen.getByText('sin tope')).toBeInTheDocument()
  // Sipago sin cuenta principal: manda a Métodos de pago.
  expect(screen.getByRole('link', { name: /Ir a Métodos de pago/ })).toHaveAttribute('href', '/eventos/ev1/metodos-pago')
})

it('agrega una cuenta con tope en formato argentino', async () => {
  const user = userEvent.setup()
  mockFetch.mockResolvedValueOnce(json({ providers: [mp, sipago], pending_hold_minutes: 30 }))
  render(<PaymentAccountsView eventId="ev1" />)
  await user.click(await screen.findByRole('button', { name: /Agregar cuenta/ }))

  mockFetch.mockResolvedValueOnce(json(mp, 201))
  await user.type(screen.getByPlaceholderText('Ej.: Cuenta de Juan'), 'Cuenta de Ana')
  await user.type(screen.getAllByPlaceholderText('Sin tope')[0], '1.500.000')
  await user.type(screen.getAllByPlaceholderText('APP_USR-…')[0], 'APP_USR-token')
  await user.click(screen.getByRole('button', { name: 'Agregar cuenta' }))

  await waitFor(() => expect(mockFetch).toHaveBeenCalledTimes(2))
  const [url, init] = mockFetch.mock.calls[1]
  expect(String(url)).toContain('/events/ev1/payment-accounts')
  expect(JSON.parse(String(init?.body))).toEqual({
    provider: 'mp',
    label: 'Cuenta de Ana',
    cap_amount: '1500000',
    mp_access_token: 'APP_USR-token',
  })
})
