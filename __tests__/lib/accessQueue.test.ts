import { AccessQueue, withPending } from '@/lib/accessQueue'

const log = jest.fn()
const logged = jest.fn()
let user: string | null = 'u1'
jest.mock('@/lib/accreditationRoster', () => ({ rosterApi: () => ({ log }) }))
jest.mock('@/lib/accessRoster', () => ({ accessRosterFor: () => ({ logged }) }))
jest.mock('@/lib/authSession', () => ({ getAuthUser: () => (user ? { id: user } : null) }))

const OFFLINE = { ok: false, error: 'Sin conexión' }
const OK = { ok: true, data: { ok: true, last_access: { decision: 'allowed', at: 'x', entries: 1 } } }
const entry = (subject_id: string) => ({ subject_type: 'person' as const, subject_id, decision: 'allowed' as const, label: subject_id, detail: '', contractor: '' })

beforeAll(() => {
  let n = 0
  Object.defineProperty(globalThis.crypto, 'randomUUID', { configurable: true, value: () => `id-${++n}` })
})
beforeEach(() => {
  localStorage.clear()
  log.mockReset()
  logged.mockReset()
  user = 'u1'
})

test('sin señal queda guardado aunque se cierre la pantalla, y se manda en orden con el mismo id', async () => {
  log.mockResolvedValue(OFFLINE)
  const q = new AccessQueue('e1', 'u1')
  await q.add(entry('a'))
  await q.add(entry('b'))
  expect(q.getState()).toMatchObject({ stuck: true, sent: 0 })
  const first = log.mock.calls[0][0].id

  const reopened = new AccessQueue('e1', 'u1')
  expect(reopened.getState().items.map(i => i.subject_id)).toEqual(['a', 'b'])
  log.mockReset().mockResolvedValue(OK)
  await reopened.flush()
  expect(log.mock.calls.map(c => c[0].subject_id)).toEqual(['a', 'b'])
  expect(log.mock.calls[0][0].id).toBe(first)
  expect(reopened.getState()).toMatchObject({ items: [], stuck: false, sent: 2 })
  expect(new AccessQueue('e1', 'u1').getState().items).toEqual([])
})

test('manda hace cuánto pasó', async () => {
  const now = jest.spyOn(Date, 'now').mockReturnValue(1_000)
  log.mockResolvedValue(OFFLINE)
  const q = new AccessQueue('e1', 'u1')
  await q.add(entry('a'))
  now.mockReturnValue(61_000)
  await q.flush()
  expect(log.mock.calls[1][0].ago_ms).toBe(60_000)
  now.mockRestore()
})

test('uno que el servidor no acepta no frena a los demás; con la sesión vencida se espera', async () => {
  log.mockResolvedValueOnce({ ok: false, error: 'Ya no está en la nómina', status: 404 }).mockResolvedValueOnce(OK)
  const q = new AccessQueue('e1', 'u1')
  await Promise.all([q.add(entry('a')), q.add(entry('b'))])
  expect(q.getState().items).toMatchObject([{ subject_id: 'a', error: 'Ya no está en la nómina' }])
  q.discardFailed()
  log.mockResolvedValueOnce({ ok: false, error: 'Token vencido', status: 401 })
  await q.add(entry('c'))
  expect(q.getState()).toMatchObject({ problem: 'Token vencido', items: [{ subject_id: 'c' }] })
  expect(q.getState().items[0].error).toBeUndefined()
})

test('si entró otra cuenta no se manda a su nombre', async () => {
  log.mockResolvedValue(OFFLINE)
  const q = new AccessQueue('e1', 'u1')
  await q.add(entry('a'))
  user = 'u2'
  log.mockClear()
  await q.flush()
  expect(log).not.toHaveBeenCalled()
  expect(q.getState().items).toHaveLength(1)
})

test('el último acceso suma lo pendiente', () => {
  const item = { ...entry('a'), id: '1', at: 5_000 }
  expect(withPending(null, [item], 'b')).toBeNull()
  expect(withPending({ decision: 'denied', at: 'x', entries: 2 }, [item], 'a')).toEqual({ decision: 'allowed', at: new Date(5_000).toISOString(), entries: 3 })
})
