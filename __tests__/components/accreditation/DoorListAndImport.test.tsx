import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { DoorListView } from '@/components/accreditation/DoorListView'
import { ImportAttendeesDrawer } from '@/components/accreditation/ImportAttendeesDrawer'
import { browserFetch } from '@/lib/browserFetch'

jest.mock('@/lib/browserFetch', () => ({ browserFetch: jest.fn() }))
jest.mock('@/components/accreditation/AccreditationEventContext', () => ({
  useAccreditationEvent: () => ({ event: { id: 'e1', slug: 'gala', no_qr: true, counts: { registered: 1, checked_in: 0 }, config: { fields: [] } } }),
}))

const mockFetch = browserFetch as jest.Mock
const json = (body: unknown, ok = true) => ({ ok, json: async () => body })

const FIELDS = [
  { key: 'first_name', type: 'text', label: 'Nombre', required: true, builtin: true },
  { key: 'dni', type: 'text', label: 'DNI', required: true, builtin: true },
  { key: 'email', type: 'text', label: 'Email', required: true, builtin: true },
  { key: 'phone', type: 'text', label: 'Celular', required: false, builtin: true, hidden: true },
  { key: 'menu', type: 'choice', label: 'Menú', required: false, options: ['Clásico', 'Vegetariano'] },
  { key: 'f_mesa', type: 'text', label: 'Mesa', required: false, list_only: true },
  { key: 'f_dia', type: 'text', label: 'Llega', required: false, list_only: true },
]

beforeEach(() => mockFetch.mockReset())

it('busca por DNI y registra el ingreso', async () => {
  let entered = false
  let withGuests = false
  const ana = () => ({ id: 'r1', first_name: 'Ana', last_name: 'Gómez', dni: '30123456', organization: 'ACME', email: 'ana@x.com', phone: null, answers: { menu: 'Vegetariano', f_mesa: '12', f_dia: '2026-12-18' }, checked_in: entered, checked_in_at: entered ? new Date().toISOString() : null, with_guests: withGuests })
  mockFetch.mockImplementation(async (url: string, init?: RequestInit) => {
    if (url.endsWith('/door/marks')) {
      const mark = JSON.parse(String(init?.body))
      expect(mark.id).toBe('r1')
      entered = mark.entered ?? entered
      withGuests = mark.with_guests ?? withGuests
      return json({ attendee: ana() })
    }
    return json({ attendees: [ana()], fields: FIELDS, cursor: 'c1', next: null, total: 1 })
  })
  const user = userEvent.setup()
  render(<DoorListView />)
  const input = screen.getByLabelText('Buscar por nombre, DNI, representante u otro dato')
  await screen.findByText('Gómez, Ana')
  await user.type(input, '999')
  expect(await screen.findByText('No está en la lista')).toBeInTheDocument()
  await user.clear(input)
  await user.type(input, '30123456')
  expect(await screen.findByText('DNI 30.123.456')).toBeInTheDocument()
  // Todos los datos a la vista: los del formulario y las columnas importadas; los vacíos no se muestran.
  for (const [label, value] of [['Email', 'ana@x.com'], ['Menú', 'Vegetariano'], ['Mesa', '12'], ['Llega', '18/12/2026']]) {
    expect(screen.getByText(label).nextElementSibling).toHaveTextContent(value)
  }
  expect(screen.queryByText('Celular')).not.toBeInTheDocument()
  // Buscar no usa la red.
  expect(mockFetch).toHaveBeenCalledTimes(1)
  // "Con invitados" aparece recién al acreditar.
  const guestsName = 'Ana Gómez viene con invitados'
  expect(screen.queryByRole('button', { name: guestsName })).not.toBeInTheDocument()
  await user.click(await screen.findByRole('button', { name: 'Acreditar a Ana Gómez' }))
  expect(await screen.findByText(/Ingresó a las/)).toBeInTheDocument()
  const guests = screen.getByRole('button', { name: guestsName })
  // Un doble toque ni marca invitados ni deshace lo que se acaba de acreditar.
  await user.click(guests)
  expect(guests).toHaveAttribute('aria-pressed', 'false')
  await user.click(screen.getByRole('button', { name: 'Deshacer el ingreso de Ana Gómez' }))
  expect(screen.getByText(/Ingresó a las/)).toBeInTheDocument()
  const later = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 1000)
  await user.click(guests)
  expect(guests).toHaveAttribute('aria-pressed', 'true')
  await waitFor(() => expect(withGuests).toBe(true))
  await user.click(screen.getByRole('button', { name: 'Deshacer el ingreso de Ana Gómez' }))
  later.mockRestore()
  expect(await screen.findByRole('button', { name: 'Acreditar a Ana Gómez' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: guestsName })).not.toBeInTheDocument()
})

it('representantes: se eligen varios al acreditar, y en "Faltan" la persona no se va', async () => {
  const base = { dni: null, organization: null, email: null, phone: null, checked_in: false, checked_in_at: null, with_guests: false, entered_by: [] as string[] }
  let ana = { ...base, id: 'r1', first_name: 'Ana', last_name: 'Gómez', answers: { f_rep: 'Leo Ruiz, Eva Paz' } as Record<string, string> }
  const bruno = { ...base, id: 'r2', first_name: 'Bruno', last_name: 'Díaz', answers: {} }
  const sent: unknown[] = []
  mockFetch.mockImplementation(async (url: string, init?: RequestInit) => {
    if (url.endsWith('/door/marks')) {
      const { id, entered, ...mark } = JSON.parse(String(init?.body))
      if (mark.entered_by) sent.push(mark.entered_by)
      if (id === 'r2') return json({ attendee: { ...bruno, checked_in: true } })
      ana = { ...ana, ...mark, ...(entered === undefined ? {} : { checked_in: entered, checked_in_at: new Date().toISOString() }) }
      return json({ attendee: ana })
    }
    return json({ attendees: [ana, bruno], fields: [...FIELDS, { key: 'f_rep', type: 'text', label: 'Representantes', required: false, list_only: true }], cursor: 'c1', next: null, total: 2 })
  })
  let clock = Date.now()
  const now = jest.spyOn(Date, 'now').mockImplementation(() => (clock += 1000))
  const user = userEvent.setup()
  render(<DoorListView />)
  await screen.findByText('Gómez, Ana')
  await user.click(screen.getByRole('button', { name: /^Faltan/ }))
  const menu = 'Representantes que entraron en lugar de Ana Gómez'
  expect(screen.queryByRole('button', { name: menu })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Acreditar a Ana Gómez' }))
  await user.click(await screen.findByRole('button', { name: menu }))
  await user.click(screen.getByRole('option', { name: 'Eva Paz' }))
  await user.click(screen.getByRole('option', { name: 'Leo Ruiz' }))
  expect(screen.getByRole('button', { name: menu })).toHaveTextContent('Representante2')
  expect(screen.getByText('Entró en su lugar:').parentElement).toHaveTextContent('Entró en su lugar: Leo Ruiz, Eva Paz')
  await waitFor(() => expect(sent.at(-1)).toEqual(['Leo Ruiz', 'Eva Paz']))
  // Uno que no está en la lista: se escribe. Si ya estaba (sin tilde o en minúscula), marca ese.
  const other = screen.getByRole('textbox', { name: 'Escribir otro representante de Ana Gómez' })
  expect(screen.getByRole('button', { name: 'Agregar' })).toBeDisabled()
  await user.type(other, '  Carla   Núñez {Enter}')
  await waitFor(() => expect(sent.at(-1)).toEqual(['Leo Ruiz', 'Eva Paz', 'Carla Núñez']))
  expect(other).toHaveValue('')
  await user.click(screen.getByRole('option', { name: 'Carla Núñez' }))
  await waitFor(() => expect(sent.at(-1)).toEqual(['Leo Ruiz', 'Eva Paz']))
  await user.type(other, 'carla nunez{Enter}')
  await waitFor(() => expect(sent.at(-1)).toEqual(['Leo Ruiz', 'Eva Paz', 'Carla Núñez']))
  expect(screen.getAllByRole('option')).toHaveLength(3)
  // Quien no tiene ninguno cargado también lleva el botón, para escribirlo.
  await user.click(screen.getByRole('button', { name: 'Acreditar a Bruno Díaz' }))
  expect(await screen.findByRole('button', { name: 'Bruno Díaz viene con invitados' })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: /lugar de Bruno/ }))
  expect(screen.getByRole('textbox', { name: 'Escribir otro representante de Bruno Díaz' })).toBeInTheDocument()
  now.mockRestore()
})

it('importar: muestra qué va a pasar y recién guarda al confirmar', async () => {
  const result = { imported: 0, totals: { rows: 3, new: 2, duplicates: 0, errors: 1, warnings: 0 }, issues: [{ level: 'errors', row: 4, name: 'Leo', message: 'Falta DNI' }], new_columns: ['Mesa', 'Sector'], ignored_columns: [] }
  const dry: boolean[] = []
  mockFetch.mockImplementation(async (_url: string, init: RequestInit) => {
    const isDry = (init.body as FormData).get('dry_run') === '1'
    dry.push(isDry)
    return json(isDry ? result : { ...result, imported: 2 })
  })
  const onImported = jest.fn()
  const user = userEvent.setup()
  render(<ImportAttendeesDrawer open onClose={() => {}} onImported={onImported} />)
  await user.upload(screen.getByLabelText('Archivo con la lista'), new File(['x'], 'lista.xlsx'))
  expect(await screen.findByText('Se van a importar 2 personas')).toBeInTheDocument()
  expect(within(screen.getByText(/Leo/).closest('li')!).getByText(/Falta DNI/)).toBeInTheDocument()
  expect(screen.getByText('Se crean 2 columnas nuevas')).toBeInTheDocument()
  expect(onImported).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Importar 2 personas' }))
  await waitFor(() => expect(onImported).toHaveBeenCalled())
  expect(dry).toEqual([true, false])
  expect(screen.getByText('Se importaron 2 personas')).toBeInTheDocument()
})
