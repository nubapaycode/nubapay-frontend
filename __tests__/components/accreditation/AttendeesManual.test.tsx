import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { AddAttendeeDrawer } from '@/components/accreditation/AddAttendeeDrawer'
import { AttendeesView } from '@/components/accreditation/AttendeesView'
import { resetAttendeeLists } from '@/lib/attendeeList'
import { browserFetch } from '@/lib/browserFetch'

const FIELDS = [
  { key: 'first_name', type: 'text', label: 'Nombre', required: true, builtin: true },
  { key: 'last_name', type: 'text', label: 'Apellido', required: true, builtin: true },
  { key: 'dni', type: 'text', label: 'DNI', required: false, builtin: true },
  { key: 'organization', type: 'text', label: 'Organización', required: true, builtin: true },
  { key: 'email', type: 'text', label: 'Email', required: true, builtin: true },
  { key: 'menu', type: 'choice', label: 'Menú', required: true, options: ['Clásico', 'Vegetariano'] },
  { key: 'dias', type: 'choice', label: 'Días', required: false, multiple: true, options: ['Viernes', 'Sábado'] },
  { key: 'foto', type: 'checkbox', label: 'Autorizo fotos', required: false },
  { key: 'vieja', type: 'text', label: 'Oculta', required: false, hidden: true },
]

jest.mock('@/lib/browserFetch', () => ({ browserFetch: jest.fn() }))
const mockEvent = { id: 'e1', slug: 'gala', name: 'Gala', no_qr: true, counts: { registered: 1, checked_in: 0 }, config: { fields: [] as unknown[] } }
jest.mock('@/components/accreditation/AccreditationEventContext', () => ({
  useAccreditationEvent: () => ({ event: mockEvent, reload: async () => {} }),
}))

const mockFetch = browserFetch as jest.Mock
const json = (body: unknown, ok = true) => ({ ok, json: async () => body })
const ANA = { id: 'r1', order_id: 'o1', first_name: 'Ana', last_name: 'Paz', organization: null, dni: null, email: null, phone: null, answers: { menu: 'Clásico' }, checked_in: false, created_at: null }

beforeEach(() => {
  resetAttendeeLists()
  mockFetch.mockReset()
  mockEvent.config.fields = FIELDS
  window.matchMedia = jest.fn().mockReturnValue({ matches: true, addEventListener: jest.fn(), removeEventListener: jest.fn() }) as never
})

it('agrega a una persona con los campos del evento y un dato nuevo, y confirma si el nombre ya está', async () => {
  const sent: Record<string, unknown>[] = []
  mockFetch.mockImplementation(async (_u: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body))
    sent.push(body)
    return body.confirm ? json({ attendee: ANA }) : json({ error: 'Ya hay alguien', code: 'same_name' }, false)
  })
  const onAdded = jest.fn()
  const user = userEvent.setup()
  render(<AddAttendeeDrawer open onClose={() => {}} onAdded={onAdded} />)
  expect(screen.queryByLabelText(/Oculta/)).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Agregar' }))
  expect(screen.getByText('Completá el nombre')).toBeInTheDocument()
  expect(sent).toHaveLength(0)

  await user.type(screen.getByLabelText('Nombre'), 'Ana')
  await user.type(screen.getByLabelText(/Apellido/), 'Paz')
  await user.selectOptions(screen.getByLabelText(/Menú/), 'Clásico')
  await user.click(screen.getByLabelText('Sábado'))
  await user.click(screen.getByRole('button', { name: 'Agregar dato' }))
  await user.type(screen.getByLabelText('Nombre del dato 1'), 'Mesa')
  await user.type(screen.getByLabelText('Valor del dato 1'), '12')
  await user.click(screen.getByRole('button', { name: 'Agregar' }))
  expect(sent[0]).toEqual({ answers: { first_name: 'Ana', last_name: 'Paz', menu: 'Clásico', dias: ['Sábado'] }, extra: [{ label: 'Mesa', value: '12' }], send_email: false, confirm: false })
  await user.click(await screen.findByRole('button', { name: 'Agregar igual' }))
  expect(await screen.findByText('Agregaste a Ana Paz')).toBeInTheDocument()
  expect(sent[1].confirm).toBe(true)
  expect(onAdded).toHaveBeenCalledTimes(1)
})

it('el error del servidor va al lado de su campo', async () => {
  mockFetch.mockResolvedValue(json({ error: 'Ingresá un DNI válido', field: 'dni' }, false))
  const user = userEvent.setup()
  render(<AddAttendeeDrawer open onClose={() => {}} onAdded={() => {}} />)
  await user.type(screen.getByLabelText('Nombre'), 'Ana')
  await user.type(screen.getByLabelText(/Apellido/), 'Paz')
  await user.type(screen.getByLabelText(/DNI/), '1')
  await user.click(screen.getByRole('button', { name: 'Agregar' }))
  expect(await screen.findByText('Ingresá un DNI válido')).toBeInTheDocument()
  expect(screen.getByLabelText(/DNI/)).toHaveAttribute('aria-invalid', 'true')
})

it('la tabla no muestra las columnas que nadie tiene cargadas', async () => {
  mockFetch.mockResolvedValue(json({ attendees: [ANA], counts: mockEvent.counts, fields: FIELDS, filled_fields: ['menu'], pagination: { page: 1, page_size: 50, total: 1 } }))
  render(<AttendeesView />)
  await screen.findByText('Ana Paz')
  await waitFor(() =>
    expect(within(screen.getByRole('table')).getAllByRole('columnheader').map(h => h.textContent).filter(Boolean)).toEqual(['Asistente', 'Menú', 'Estado']),
  )
})

it('la flecha de la fila abre el detalle con todos los datos', async () => {
  mockFetch.mockResolvedValue(json({ attendees: [ANA], counts: mockEvent.counts, fields: FIELDS, filled_fields: ['menu'], pagination: { page: 1, page_size: 50, total: 1 } }))
  render(<AttendeesView />)
  await userEvent.click(await screen.findByRole('button', { name: 'Ver datos de Ana Paz' }))
  expect(await screen.findByRole('dialog', { name: 'Asistente Ana Paz' })).toBeInTheDocument()
})

it('debajo del nombre dice quién entró en su lugar, solo si ingresó', async () => {
  const page = (a: object) => json({ attendees: [{ ...ANA, entered_by: ['Leo Ruiz', 'Eva Paz'], ...a }], counts: mockEvent.counts, fields: FIELDS, filled_fields: [], pagination: { page: 1, page_size: 50, total: 1 } })
  mockFetch.mockResolvedValue(page({ checked_in: true }))
  const { unmount } = render(<AttendeesView />)
  expect((await screen.findByText('Entró en su lugar:')).parentElement).toHaveTextContent('Entró en su lugar: Leo Ruiz, Eva Paz')
  unmount()
  resetAttendeeLists()
  mockFetch.mockResolvedValue(page({ checked_in: false }))
  render(<AttendeesView />)
  await screen.findByText('Ana Paz')
  expect(screen.queryByText('Entró en su lugar:')).not.toBeInTheDocument()
})

it('una empresa se agrega sin apellido', async () => {
  mockFetch.mockResolvedValue(json({ attendee: { ...ANA, first_name: 'Banco Macro', last_name: '' } }))
  const user = userEvent.setup()
  render(<AddAttendeeDrawer open onClose={() => {}} onAdded={() => {}} />)
  await user.click(screen.getByRole('button', { name: 'Agregar' }))
  expect(await screen.findByText('Completá el nombre')).toBeInTheDocument()
  expect(mockFetch).not.toHaveBeenCalled()
  await user.type(screen.getByLabelText('Nombre'), 'Banco Macro')
  await user.click(screen.getByRole('button', { name: 'Agregar' }))
  expect(await screen.findByText('Agregaste a Banco Macro')).toBeInTheDocument()
  expect(JSON.parse(mockFetch.mock.calls[0][1].body).answers).toEqual({ first_name: 'Banco Macro' })
})

it('buscador: Enter baja el teclado en el celular y la X borra todo', async () => {
  mockFetch.mockResolvedValue(json({ attendees: [ANA], counts: { registered: 1, checked_in: 0 }, fields: FIELDS, pagination: { page: 1, page_size: 500, total: 1 } }))
  render(<AttendeesView />)
  const input = screen.getByRole('textbox', { name: 'Buscar asistentes' })
  expect(screen.queryByRole('button', { name: 'Borrar búsqueda' })).toBeNull()
  await userEvent.type(input, 'zzz')
  expect(input).toHaveFocus()
  await userEvent.keyboard('{Enter}')
  expect(input).not.toHaveFocus()
  await userEvent.click(screen.getByRole('button', { name: 'Borrar búsqueda' }))
  expect(input).toHaveValue('')
  expect(input).toHaveFocus()
})
