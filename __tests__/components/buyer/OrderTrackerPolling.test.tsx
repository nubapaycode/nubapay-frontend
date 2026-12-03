import { act, render } from '@testing-library/react'
import { OrderTracker } from '@/components/buyer/OrderTracker'

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
}))
jest.mock('@/components/buyer/CardPaymentBrick', () => ({ CardPaymentBrick: () => null }))
jest.mock('@/components/buyer/MobbexWalletPanel', () => ({ MobbexWalletPanel: () => null }))

const base = {
  order_id: 'o1', order_number: 1, status: 'paid', payment_status: 'approved', total_amount: 100,
  customer_name: 'Ana', payment_method: 'mp', checkout_url: null, processing: false, items: [],
  created_at: '2026-12-01T10:00:00',
}
const fetchMock = jest.fn()
let hidden = false

async function open(order: object) {
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({ ...base, ...order }) })
  const view = render(<OrderTracker orderId="o1" eventId="e1" />)
  await advance(0)
  expect(fetchMock).toHaveBeenCalledTimes(1)
  return view
}
const advance = (ms: number) => act(async () => { await jest.advanceTimersByTimeAsync(ms) })
const setHidden = (value: boolean) =>
  act(async () => {
    hidden = value
    document.dispatchEvent(new Event('visibilitychange'))
    await jest.advanceTimersByTimeAsync(0)
  })

beforeEach(() => {
  jest.useFakeTimers()
  hidden = false
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
  fetchMock.mockReset()
  global.fetch = fetchMock
})
afterEach(() => jest.useRealTimers())

describe('OrderTracker: cada cuánto consulta el pedido', () => {
  it('generándose: cada 1,5 s', async () => {
    await open({ processing: true, status: 'queued', payment_status: 'pending' })
    await advance(1500)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('esperando el pago: cada 6 s', async () => {
    await open({ status: 'pending_payment', payment_status: 'pending' })
    await advance(5900)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await advance(100)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('pagado: cada 2 minutos', async () => {
    await open({})
    await advance(119_000)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await advance(1000)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it.each([{ status: 'delivered' }, { status: 'cancelled' }])('%o: no consulta más', async (order) => {
    await open(order)
    await advance(600_000)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('oculta no consulta y al volver consulta en el momento', async () => {
    await open({ status: 'pending_payment', payment_status: 'pending' })
    await setHidden(true)
    await advance(60_000)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await setHidden(false)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('si falla una consulta, reintenta a los 6 s aunque esté pagado', async () => {
    await open({})
    fetchMock.mockRejectedValueOnce(new Error('red'))
    await advance(120_000)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    await advance(6000)
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('al cerrar la pantalla deja de consultar', async () => {
    const view = await open({ status: 'pending_payment', payment_status: 'pending' })
    view.unmount()
    await advance(60_000)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
