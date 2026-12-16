import { type DoorAttendee, fetchDoorRoster, saveDoorMark } from '@/lib/accreditation'
import { DoorRoster, searchPeople } from '@/lib/doorRoster'

jest.mock('@/lib/accreditation', () => ({ fetchDoorRoster: jest.fn(), saveDoorMark: jest.fn() }))
const fetchRoster = fetchDoorRoster as jest.Mock
const save = saveDoorMark as jest.Mock

const person = (id: string, first_name: string, last_name: string, dni: string, extra: Partial<DoorAttendee> = {}): DoorAttendee => ({
  id, first_name, last_name, dni, organization: null, email: null, phone: null, answers: {}, checked_in: false, checked_in_at: null, with_guests: false, entered_by: [], ...extra,
})
const ANA = person('a', 'Ana', 'Gómez', '30123456')
const BRUNO = person('b', 'Bruno', 'Álvarez', '12301234')
const LEO = person('l', 'Leo', 'Ñáñez', '30123')
const page = (attendees: DoorAttendee[], extra = {}) => ({ ok: true, data: { attendees, fields: [], cursor: 'c1', next: null, ...extra } })

async function loaded(people = [ANA, BRUNO, LEO]) {
  fetchRoster.mockResolvedValueOnce(page(people))
  const roster = new DoorRoster('e1')
  await roster.sync()
  return roster
}
const names = (roster: DoorRoster, q = '', status: '' | 'pending' | 'checked_in' = '') =>
  searchPeople(roster.getState().people, q, status).map(p => p.first_name)
const get = (roster: DoorRoster, id: string) => roster.getState().people.find(p => p.id === id)!
function deferred<T>() {
  let resolve!: (v: T) => void
  return { promise: new Promise<T>(r => (resolve = r)), resolve }
}

beforeEach(() => jest.resetAllMocks())

it('busca por DNI y por nombre, sin tildes ni orden', async () => {
  const r = await loaded()
  expect(names(r)).toEqual(['Bruno', 'Ana', 'Leo'])
  expect(names(r, '30.123')).toEqual(['Leo', 'Ana', 'Bruno'])
  expect(names(r, 'gomez an')).toEqual(['Ana'])
  expect(names(r, 'ÑAÑ')).toEqual(['Leo'])
  expect(names(r, 'ana bruno')).toEqual([])
  // Nombre y DNI a la vez, y gente sin DNI.
  expect(names(r, 'gomez 30123')).toEqual(['Ana'])
  expect(names(await loaded([person('s', 'Sol', 'Paz', ''), { ...ANA, dni: null }]), 'paz')).toEqual(['Sol'])
})

it('sin apellido (una empresa) se ordena y se busca por el nombre', async () => {
  const r = await loaded([ANA, LEO, person('m', 'Banco Macro', '', '')])
  expect(names(r)).toEqual(['Banco Macro', 'Ana', 'Leo'])
  expect(names(r, 'macro')).toEqual(['Banco Macro'])
})

it('baja la lista por tandas y recién al final está completa', async () => {
  const second = deferred<unknown>()
  fetchRoster.mockResolvedValueOnce(page([ANA], { next: 'a' })).mockReturnValueOnce(second.promise)
  const r = new DoorRoster('e1')
  const done = r.sync()
  await Promise.resolve()
  await Promise.resolve()
  expect(r.getState()).toMatchObject({ ready: false, people: [{ id: 'a' }] })
  second.resolve(page([BRUNO], { cursor: 'c2' }))
  await done
  expect(r.getState().ready).toBe(true)
  expect(names(r)).toEqual(['Bruno', 'Ana'])
  // Los cambios se piden desde la primera tanda.
  fetchRoster.mockResolvedValueOnce(page([], { total: 2 }))
  await r.sync()
  expect(fetchRoster).toHaveBeenLastCalledWith('e1', { since: 'c1' })
})

it('el ingreso se ve antes de que responda el servidor', async () => {
  const r = await loaded()
  const answer = deferred<unknown>()
  save.mockReturnValueOnce(answer.promise)
  const done = r.mark('a', true)
  expect(get(r, 'a').checked_in).toBe(true)
  expect(r.getState().saving.has('a')).toBe(true)
  answer.resolve({ ok: true, data: { attendee: { ...ANA, checked_in: true, checked_in_at: '2026-12-14T20:00:00Z' } } })
  await done
  expect(get(r, 'a').checked_in_at).toBe('2026-12-14T20:00:00Z')
  expect(r.getState().saving.size).toBe(0)
})

it('si no se pudo guardar vuelve atrás, avisa y se puede reintentar', async () => {
  const r = await loaded()
  save.mockResolvedValueOnce({ ok: false, error: 'Sin conexión' })
  await r.mark('a', true)
  expect(get(r, 'a').checked_in).toBe(false)
  expect(r.getState().failed).toMatchObject([{ id: 'a', kind: 'check-in', value: true, already: false }])
  // El primer intento sí había llegado: no es un ingreso repetido.
  save.mockResolvedValueOnce({ ok: false, code: 'already', error: 'Ya había ingresado', attendee: { ...ANA, checked_in: true, checked_in_at: 'x' } })
  await r.mark('a', true)
  expect(get(r, 'a').checked_in).toBe(true)
  expect(r.getState().failed).toEqual([])
})

it('si otra puerta se adelantó, avisa y muestra la hora real', async () => {
  const r = await loaded()
  save.mockResolvedValueOnce({ ok: false, code: 'already', error: 'Ya había ingresado a las 20:15', attendee: { ...ANA, checked_in: true, checked_in_at: '2026-12-14T23:15:00Z' } })
  await r.mark('a', true)
  expect(get(r, 'a')).toMatchObject({ checked_in: true, checked_in_at: '2026-12-14T23:15:00Z' })
  expect(r.getState().failed).toMatchObject([{ id: 'a', already: true }])
})

it('una respuesta vieja no pisa lo que se marcó mientras viajaba', async () => {
  const r = await loaded()
  const changes = deferred<unknown>()
  fetchRoster.mockReturnValueOnce(changes.promise)
  const syncing = r.sync()
  save.mockResolvedValueOnce({ ok: true, data: { attendee: { ...ANA, checked_in: true, checked_in_at: 'x' } } })
  await r.mark('a', true)
  changes.resolve(page([ANA, { ...BRUNO, checked_in: true }], { total: 3 }))
  await syncing
  expect(get(r, 'a').checked_in).toBe(true)
  expect(get(r, 'b').checked_in).toBe(true)
})

it('si alguien se borró, baja la lista de nuevo', async () => {
  const r = await loaded()
  fetchRoster.mockResolvedValueOnce(page([], { total: 2 })).mockResolvedValueOnce(page([ANA, LEO]))
  await r.sync()
  expect(names(r)).toEqual(['Ana', 'Leo'])
})

it('sin conexión conserva la lista y se recupera sola', async () => {
  const r = await loaded()
  fetchRoster.mockResolvedValueOnce({ ok: false, error: 'Sin conexión' })
  await r.sync()
  expect(r.getState().error).toBe('Sin conexión')
  expect(names(r)).toHaveLength(3)
  fetchRoster.mockResolvedValueOnce(page([], { total: 3 }))
  await r.sync()
  expect(r.getState().error).toBe('')
})

it('invitados: se ve al instante, vuelve atrás si falla y se puede reintentar', async () => {
  const r = await loaded()
  const pending = deferred<unknown>()
  save.mockReturnValueOnce(pending.promise)
  const saving = r.setGuests('a', true)
  expect(get(r, 'a').with_guests).toBe(true)
  pending.resolve({ ok: false, error: 'Sin conexión' })
  await saving
  expect(get(r, 'a').with_guests).toBe(false)
  expect(r.getState().failed).toMatchObject([{ id: 'a', kind: 'guests', value: true, already: false }])
  // El aviso de los invitados sigue aunque después se acredite a la persona.
  save.mockResolvedValueOnce({ ok: true, data: { attendee: { ...ANA, checked_in: true } } })
  await r.mark('a', true)
  expect(r.getState().failed).toHaveLength(1)
  save.mockResolvedValueOnce({ ok: true, data: { attendee: { ...ANA, checked_in: true, with_guests: true } } })
  await r.setGuests('a', true)
  expect(get(r, 'a')).toMatchObject({ checked_in: true, with_guests: true })
  expect(r.getState().failed).toEqual([])
  expect(r.getState().saving.size).toBe(0)
})

it('no hay que esperar para volver a tocar: se guarda lo último, en orden', async () => {
  const r = await loaded()
  const first = deferred<unknown>()
  save.mockReturnValueOnce(first.promise)
  const done = r.mark('a', true)
  void r.mark('a', false)
  expect(get(r, 'a').checked_in).toBe(false)
  expect(save).toHaveBeenCalledTimes(1)
  save.mockResolvedValueOnce({ ok: true, data: { attendee: { ...ANA } } })
  first.resolve({ ok: true, data: { attendee: { ...ANA, checked_in: true, checked_in_at: 'x' } } })
  await done
  expect(save.mock.calls.map(c => c[2])).toEqual([{ entered: true }, { entered: false }])
  expect(get(r, 'a')).toMatchObject({ checked_in: false, checked_in_at: null })
  expect(r.getState().saving.size).toBe(0)
})

it('tocar y volver a lo mismo mientras se guarda no manda nada de más', async () => {
  const r = await loaded()
  const first = deferred<unknown>()
  save.mockReturnValueOnce(first.promise)
  const done = r.setGuests('a', true)
  void r.setGuests('a', false)
  void r.setGuests('a', true)
  first.resolve({ ok: true, data: { attendee: { ...ANA, with_guests: true } } })
  await done
  expect(save).toHaveBeenCalledTimes(1)
  expect(get(r, 'a').with_guests).toBe(true)
})

it('acreditar e invitados a la vez: la respuesta de uno no pisa al otro', async () => {
  const r = await loaded()
  const entry = deferred<unknown>()
  const guests = deferred<unknown>()
  save.mockReturnValueOnce(entry.promise).mockReturnValueOnce(guests.promise)
  const a = r.mark('a', true)
  const b = r.setGuests('a', true)
  expect(save).toHaveBeenCalledTimes(2)
  entry.resolve({ ok: true, data: { attendee: { ...ANA, checked_in: true, checked_in_at: 'x', with_guests: false } } })
  await a
  expect(get(r, 'a')).toMatchObject({ checked_in: true, with_guests: true })
  expect(r.getState().saving.has('a')).toBe(true)
  guests.resolve({ ok: false, error: 'Sin conexión' })
  await b
  expect(get(r, 'a')).toMatchObject({ checked_in: true, with_guests: false })
  expect(r.getState().saving.size).toBe(0)
})

it('busca por representante u organización, después de los que coinciden por nombre', async () => {
  const r = await loaded([ANA, BRUNO, { ...LEO, organization: 'Sony', answers: { f_rep: 'Martín Gómez', dias: ['Sábado'], acepta: true } }])
  expect(names(r, 'martin')).toEqual(['Leo'])
  expect(names(r, 'gomez')).toEqual(['Ana', 'Leo'])
  expect(names(r, 'leo sony')).toEqual(['Leo'])
  expect(names(r, 'nadie')).toEqual([])
})

it('representantes: se guarda la última selección y vuelve atrás si falla', async () => {
  const r = await loaded()
  const first = deferred<unknown>()
  save.mockReturnValueOnce(first.promise)
  const done = r.setRepresentatives('a', ['Leo'])
  void r.setRepresentatives('a', ['Leo', 'Eva'])
  expect(get(r, 'a').entered_by).toEqual(['Leo', 'Eva'])
  save.mockResolvedValueOnce({ ok: false, error: 'Sin conexión' })
  first.resolve({ ok: true, data: { attendee: { ...ANA, entered_by: ['Leo'] } } })
  await done
  expect(save.mock.calls.map(c => c[2])).toEqual([{ entered_by: ['Leo'] }, { entered_by: ['Leo', 'Eva'] }])
  expect(get(r, 'a').entered_by).toEqual(['Leo'])
  const [failed] = r.getState().failed
  expect(failed).toMatchObject({ kind: 'representatives', value: ['Leo', 'Eva'] })
  save.mockResolvedValueOnce({ ok: true, data: { attendee: { ...ANA, entered_by: ['Leo', 'Eva'] } } })
  await r.retry(failed)
  expect(get(r, 'a').entered_by).toEqual(['Leo', 'Eva'])
  expect(r.getState().failed).toEqual([])
})
