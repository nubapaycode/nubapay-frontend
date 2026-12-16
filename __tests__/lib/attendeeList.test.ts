import { type Attendee, type FormField } from '@/lib/accreditation'
import { attendeeListFor, filterAttendees, resetAttendeeLists } from '@/lib/attendeeList'
import { browserFetch } from '@/lib/browserFetch'

jest.mock('@/lib/browserFetch', () => ({ browserFetch: jest.fn() }))
const mockFetch = browserFetch as jest.Mock

const person = (id: string, over: Partial<Attendee> = {}) =>
  ({ id, order_number: 1, first_name: 'Ana', last_name: 'Gómez', organization: null, dni: null, email: null, phone: null, answers: {}, checked_in: false, ...over }) as Attendee
const fields = [
  { key: 'menu', type: 'choice', label: 'Menú', options: ['A', 'B'] },
  { key: 'dias', type: 'choice', label: 'Días', multiple: true, options: ['V', 'S'] },
  { key: 'foto', type: 'checkbox', label: 'Foto' },
] as unknown as FormField[]

/** Un servidor con `n` personas que respeta `page_size` hasta `cap`. */
const serve = (n: number, cap = 10_000) =>
  mockFetch.mockImplementation(async (url: string) => {
    const size = Math.min(cap, Number(new URL(url, 'http://x').searchParams.get('page_size')))
    const attendees = Array.from({ length: Math.min(n, size) }, (_, i) => person(`p${i}`))
    return { ok: true, json: async () => ({ attendees, counts: { registered: n, checked_in: 0 }, fields, pagination: { page: 1, page_size: size, total: n } }) }
  })

beforeEach(() => {
  resetAttendeeLists()
  mockFetch.mockReset()
})

it('busca por nombre sin tildes ni orden, DNI con puntos, organización, email, celular y número', () => {
  const ana = person('a', { dni: '30123456', organization: 'Cámara', email: 'Ana@x.com', phone: '1155', order_number: 42 })
  const all = [ana, person('b', { first_name: 'Leo', last_name: 'Paz' })]
  const find = (q: string) => filterAttendees(all, fields, { q, status: '', answers: {} }).map(a => a.id)
  for (const q of ['gomez ana', 'Gómez, A', '30.123', '30.123.456', 'camara', 'ana@X', '1155', '42']) expect([q, find(q)]).toEqual([q, ['a']])
  expect(find('')).toEqual(['a', 'b'])
  expect(find('nadie')).toEqual([])
})

it('filtra por estado y por respuesta', () => {
  const all = [person('a', { checked_in: true, answers: { menu: 'A', dias: ['V', 'S'], foto: true } }), person('b', { answers: { menu: 'B' } })]
  const find = (status: '' | 'checked_in' | 'pending', answers = {}) => filterAttendees(all, fields, { q: '', status, answers }).map(a => a.id)
  expect(find('checked_in')).toEqual(['a'])
  expect(find('pending')).toEqual(['b'])
  expect(find('', { menu: 'B' })).toEqual(['b'])
  expect(find('', { dias: 'S' })).toEqual(['a'])
  expect(find('', { foto: '0' })).toEqual(['b'])
})

it('con poca gente alcanza un pedido; con más, baja la lista entera', async () => {
  serve(30)
  await attendeeListFor('e1').refresh()
  expect(mockFetch).toHaveBeenCalledTimes(1)
  expect(attendeeListFor('e1').getState().complete).toBe(true)

  mockFetch.mockClear()
  serve(1200)
  await attendeeListFor('e2').refresh()
  expect(mockFetch).toHaveBeenCalledTimes(2)
  expect(attendeeListFor('e2').getState().page?.attendees).toHaveLength(1200)
  expect(attendeeListFor('e2').getState().complete).toBe(true)
})

it('demasiada gente, o un servidor que no manda todo: queda incompleta y busca el servidor', async () => {
  serve(20_000)
  await attendeeListFor('e1').refresh()
  expect(mockFetch).toHaveBeenCalledTimes(1)
  expect(attendeeListFor('e1').getState().complete).toBe(false)

  mockFetch.mockClear()
  serve(300, 100)
  await attendeeListFor('e2').refresh()
  expect(mockFetch).toHaveBeenCalledTimes(1)
  expect(attendeeListFor('e2').getState().complete).toBe(false)
})

it('al dar de baja sale al instante y `reload` no se queda con una respuesta vieja', async () => {
  serve(3)
  const list = attendeeListFor('e1')
  await list.refresh()
  list.remove('p1')
  expect(list.getState().page?.attendees.map(a => a.id)).toEqual(['p0', 'p2'])
  expect(list.getState().page?.counts.registered).toBe(2)
  mockFetch.mockClear()
  void list.refresh()
  await list.reload()
  expect(mockFetch).toHaveBeenCalledTimes(2)
})
