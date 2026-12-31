import { AccessRoster, searchAccess, toResult } from '@/lib/accessRoster'
import type { CheckRosterContractor, CheckRosterRow } from '@/lib/accreditationRoster'

const checkRoster = jest.fn()
jest.mock('@/lib/accreditationRoster', () => ({ rosterApi: () => ({ checkRoster }) }))

const id = (n: number) => `${n.toString(16).padStart(8, '0')}-0000-4000-8000-000000000000`
const doc = (key: string, has_file: boolean, extra = {}) => ({ key, label: key, has_file, state: has_file ? 'loaded' : 'missing', ...extra })
const company = (n: number, business_name: string, documents: unknown[] = []) =>
  ({ id: id(n), business_name, documents, files: [] }) as unknown as CheckRosterContractor
const CATERING = company(1, 'Catering Ñandú', [doc('art', true), doc('dni', false), doc('cat', false)])
const person = (n: number, full_name: string, dni: string, over = {}) =>
  ({ type: 'person', verdict: 'allowed', issues: [], files: [], person: { id: id(n), contractor_id: id(1), full_name, dni, documents: [] }, ...over }) as unknown as CheckRosterRow
const VAN = { type: 'vehicle', verdict: 'allowed', issues: [], files: [], vehicle: { id: id(9), contractor_id: id(1), plate: 'AB123CD', brand_model: 'Ford Transit', color: null } } as unknown as CheckRosterRow
const MILENA = person(2, 'Gonzalez Milena Samira', '47350922')
const BRUNO = person(3, 'Álvarez Bruno', '4735092')

const sum = (rows: number[]) => rows.reduce((a, b) => a + b, 0)
const page = (rows: CheckRosterRow[], over = {}) => ({
  ok: true,
  data: { today: '2026-12-15', event_name: 'E', cursor: 'c1', next: null, contractors: [CATERING], rows, last_access: {}, ...over },
})
const changes = (over = {}) => page([], { contractors: [], cursor: 'c2', total: 3, ids_sum: sum([2, 3, 9]), ...over })

async function loaded() {
  checkRoster.mockResolvedValueOnce(page([MILENA, BRUNO, VAN]))
  const r = new AccessRoster('e1')
  await r.sync()
  return r
}
const names = (r: AccessRoster, q: string) => searchAccess(r.getState().entries, q).map(e => e.name)

beforeEach(() => checkRoster.mockReset())

test('busca por cualquier parte del DNI o la patente, el nombre en cualquier orden y la empresa', async () => {
  const r = await loaded()
  expect(names(r, '47')).toEqual([])
  expect(names(r, '47.350.922')).toEqual(['Gonzalez Milena Samira'])
  expect(names(r, '4735')).toEqual(['Álvarez Bruno', 'Gonzalez Milena Samira'])
  expect(names(r, '0922')).toEqual(['Gonzalez Milena Samira'])
  expect(names(r, 'milena gonzalez')).toEqual(['Gonzalez Milena Samira'])
  expect(names(r, 'ALVAREZ')).toEqual(['Álvarez Bruno'])
  expect(names(r, 'ab 123')).toEqual(['Ford Transit'])
  expect(names(r, 'nandu')).toHaveLength(3)
  expect(names(r, 'nandu bruno')).toEqual(['Álvarez Bruno'])
  // Un DNI entero va solo, aunque otro lo contenga.
  expect(names(r, '4735092')).toEqual(['Álvarez Bruno'])
})

test('por tandas se puede buscar enseguida, pero recién al final está completa', async () => {
  let resolve!: (v: unknown) => void
  checkRoster.mockResolvedValueOnce(page([MILENA], { next: id(2) })).mockReturnValueOnce(new Promise(r => (resolve = r)))
  const r = new AccessRoster('e1')
  const done = r.sync()
  await new Promise(f => setTimeout(f))
  expect(r.getState().ready).toBe(false)
  expect(names(r, 'milena')).toHaveLength(1)
  resolve(page([BRUNO], { contractors: [], cursor: 'c9' }))
  await done
  expect(r.getState().ready).toBe(true)
  checkRoster.mockResolvedValueOnce(changes({ total: 2, ids_sum: 5 }))
  await r.sync()
  expect(checkRoster).toHaveBeenLastCalledWith({ since: 'c1' })
})

test('aplica los cambios y los ingresos de otras puertas', async () => {
  const r = await loaded()
  const last = { decision: 'allowed', at: '2026-12-15T12:00:00Z', entries: 1 }
  checkRoster.mockResolvedValueOnce(changes({ rows: [person(2, 'Gonzalez Milena Samira', '47350922', { verdict: 'denied' })], last_access: { [id(3)]: last } }))
  await r.sync()
  const { entries, lastAccess } = r.getState()
  expect(toResult(searchAccess(entries, '47350922')[0], lastAccess)).toMatchObject({ verdict: 'denied', last_access: null })
  expect(toResult(searchAccess(entries, 'bruno')[0], lastAccess).last_access).toEqual(last)
  expect(checkRoster).toHaveBeenCalledTimes(2)
})

test('si se borró uno y entró otro, o cambió el día, baja todo de nuevo', async () => {
  const r = await loaded()
  checkRoster.mockResolvedValueOnce(changes({ rows: [person(5, 'Nuevo', '1234567')], ids_sum: sum([3, 5, 9]) })).mockResolvedValueOnce(page([BRUNO, VAN, person(5, 'Nuevo', '1234567')]))
  await r.sync()
  expect(names(r, 'milena')).toEqual([])
  expect(names(r, 'nuevo')).toHaveLength(1)
  checkRoster.mockResolvedValueOnce(changes({ today: '2026-12-16', ids_sum: sum([3, 5, 9]) })).mockResolvedValueOnce(page([BRUNO], { today: '2026-12-16' }))
  await r.sync()
  expect(r.getState()).toMatchObject({ today: '2026-12-16', ready: true })
})

test('sin red se sigue buscando; al día siguiente ya no, porque el veredicto es del día anterior', async () => {
  jest.useFakeTimers({ now: new Date('2026-12-15T20:00:00Z') })
  const r = await loaded()
  checkRoster.mockResolvedValue({ ok: false, error: 'Sin conexión' })
  await r.sync()
  expect(r.getState()).toMatchObject({ ready: true, error: 'Sin conexión' })
  expect(names(r, 'milena')).toHaveLength(1)
  jest.setSystemTime(new Date('2026-12-16T03:30:00Z'))
  await r.sync()
  expect(r.getState()).toMatchObject({ ready: false, entries: [] })
  jest.useRealTimers()
})

test('la tarjeta junta los archivos propios con los de la empresa', async () => {
  const r = new AccessRoster('e1')
  const own = person(2, 'Ana', '30111222')
  if (own.type === 'person') own.person.documents = [doc('dni', true, { source: 'person' })] as never
  checkRoster.mockResolvedValueOnce(page([own]))
  await r.sync()
  const res = toResult(r.getState().entries[0], {})
  expect(res.type === 'person' && res.person.documents.map(d => [d.key, d.source])).toEqual([['art', 'contractor'], ['dni', 'person']])
})
