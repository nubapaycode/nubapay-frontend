import { rosterApi } from '@/lib/accreditationRoster'
import { browserFetch } from '@/lib/browserFetch'

jest.mock('@/lib/browserFetch', () => ({ browserFetch: jest.fn() }))
const fetchMock = browserFetch as jest.Mock
const reply = (body: unknown, ok = true) => ({ ok, json: async () => body })
const read = () => rosterApi('e1').readPeople('c1', new File(['x'], 'nomina.xlsx'), null)

beforeEach(() => {
  fetchMock.mockReset()
  jest.useFakeTimers()
})
afterEach(() => jest.useRealTimers())

test('consulta hasta que termina, aunque se corte la red un momento', async () => {
  fetchMock
    .mockResolvedValueOnce(reply({ load_id: 'l1' }))
    .mockResolvedValueOnce(reply({ state: 'reading' }))
    .mockRejectedValueOnce(new Error('red'))
    .mockResolvedValueOnce(reply({ state: 'ready', load_id: 'l1', people: [], vehicles: [] }))
  const result = read()
  await jest.advanceTimersByTimeAsync(10_000)
  expect(await result).toEqual({ ok: true, data: expect.objectContaining({ load_id: 'l1' }) })
  expect(fetchMock).toHaveBeenCalledTimes(4)
  expect(fetchMock.mock.calls[1][0]).toContain('/ai-loads/l1')
})

test('muestra el motivo si no se pudo leer', async () => {
  fetchMock.mockResolvedValueOnce(reply({ load_id: 'l1' })).mockResolvedValueOnce(reply({ state: 'error', error: 'Está dañado' }))
  const result = read()
  await jest.advanceTimersByTimeAsync(3_000)
  expect(await result).toEqual({ ok: false, error: 'Está dañado' })
})

test('si no arranca, no consulta', async () => {
  fetchMock.mockResolvedValueOnce(reply({ error: 'x', code: 'ai_not_configured' }, false))
  expect(await read()).toMatchObject({ ok: false, code: 'ai_not_configured' })
  expect(fetchMock).toHaveBeenCalledTimes(1)
})
