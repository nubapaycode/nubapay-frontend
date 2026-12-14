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

beforeEach(() => mockFetch.mockReset())

it('busca por DNI y registra el ingreso', async () => {
  let entered = false
  const ana = () => ({ id: 'r1', first_name: 'Ana', last_name: 'Gómez', dni: '30123456', organization: 'ACME', checked_in: entered, checked_in_at: entered ? new Date().toISOString() : null })
  mockFetch.mockImplementation(async (url: string, init?: RequestInit) => {
    if (url.includes('/check-in')) {
      entered = init?.method === 'POST'
      return json({ attendee: ana(), counts: { registered: 1, checked_in: entered ? 1 : 0 } })
    }
    const q = new URL(url, 'http://x').searchParams.get('q')
    const hit = !q || '30123456'.includes(q)
    return json({ attendees: hit ? [ana()] : [], counts: { registered: 1, checked_in: entered ? 1 : 0 }, pagination: { page: 1, page_size: 50, total: hit ? 1 : 0 } })
  })
  const user = userEvent.setup()
  render(<DoorListView />)
  const input = screen.getByLabelText('Buscar por DNI o nombre')
  await user.type(input, '999')
  expect(await screen.findByText('No está en la lista')).toBeInTheDocument()
  await user.clear(input)
  await user.type(input, '30123456')
  expect(await screen.findByText('DNI 30.123.456')).toBeInTheDocument()
  await user.click(await screen.findByRole('button', { name: 'Acreditar a Ana Gómez' }))
  expect(await screen.findByText(/Ingresó a las/)).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Deshacer el ingreso de Ana Gómez' }))
  expect(await screen.findByRole('button', { name: 'Acreditar a Ana Gómez' })).toBeInTheDocument()
})

it('importar: muestra qué va a pasar y recién guarda al confirmar', async () => {
  const result = { imported: 0, totals: { rows: 3, new: 2, duplicates: 0, errors: 1, warnings: 0 }, issues: [{ level: 'errors', row: 4, name: 'Leo', message: 'Falta DNI' }], ignored_columns: [] }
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
  expect(onImported).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Importar 2 personas' }))
  await waitFor(() => expect(onImported).toHaveBeenCalled())
  expect(dry).toEqual([true, false])
  expect(screen.getByText('Se importaron 2 personas')).toBeInTheDocument()
})
