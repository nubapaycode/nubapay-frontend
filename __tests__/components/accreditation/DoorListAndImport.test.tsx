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
    if (url.includes('/check-in')) {
      entered = init?.method === 'POST'
      return json({ attendee: ana(), counts: { registered: 1, checked_in: entered ? 1 : 0 } })
    }
    if (url.includes('/guests')) {
      withGuests = JSON.parse(String(init?.body)).with_guests
      return json({ attendee: ana() })
    }
    return json({ attendees: [ana()], fields: FIELDS, cursor: 'c1', next: null, total: 1 })
  })
  const user = userEvent.setup()
  render(<DoorListView />)
  const input = screen.getByLabelText('Buscar por nombre, apellido o DNI')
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
  await user.click(await screen.findByRole('button', { name: 'Acreditar a Ana Gómez' }))
  expect(await screen.findByText(/Ingresó a las/)).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Deshacer el ingreso de Ana Gómez' }))
  expect(await screen.findByRole('button', { name: 'Acreditar a Ana Gómez' })).toBeInTheDocument()
  const guests = screen.getByRole('button', { name: 'Ana Gómez viene con invitados' })
  await waitFor(() => expect(guests).toBeEnabled())
  expect(guests).toHaveAttribute('aria-pressed', 'false')
  await user.click(guests)
  await waitFor(() => expect(guests).toHaveAttribute('aria-pressed', 'true'))
  await waitFor(() => expect(withGuests).toBe(true))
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
