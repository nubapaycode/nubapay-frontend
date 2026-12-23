import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { EventsView } from '@/components/organizer/EventsView'
import { browserFetch } from '@/lib/browserFetch'

jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
  useParams: () => ({}),
}))

jest.mock('@/lib/browserFetch', () => ({
  browserFetch: jest.fn(),
}))

jest.mock('@/lib/authSession', () => ({
  authHeadersJson: () => ({ Authorization: 'Bearer test', 'Content-Type': 'application/json' }),
  getAuthUser: () => ({ email: 'org@test.com', id: 'u1', name: 'Org', role: 'ORGANIZER' }),
  clearAuthSession: jest.fn(),
}))

const mockBrowserFetch = browserFetch as jest.MockedFunction<typeof browserFetch>

const row = {
  id: '11111111-1111-1111-1111-111111111111',
  name: 'Festival de Verano 2026',
  slug: 'festival-verano-2026',
  description: 'Parque\n\nShow principal',
  cover_image_url: null as string | null,
  starts_at: '2026-01-15T00:00:00',
  ends_at: null as string | null,
  status: 'draft',
  is_active: true,
}

let eventsList: typeof row[] = []

beforeEach(() => {
  mockBrowserFetch.mockClear()
  eventsList = [row]
  mockBrowserFetch.mockImplementation(async (input: RequestInfo | URL, init?) => {
    const u =
      typeof input === 'string'
        ? input
        : input instanceof Request
          ? input.url
          : input instanceof URL
            ? input.href
            : String(input)
    if (u.includes('/events') && (!init?.method || init.method === 'GET')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          events: eventsList,
          pagination: { page: 1, page_size: 8, total: eventsList.length },
        }),
      } as Response
    }
    if (u.includes('/events') && init?.method === 'POST') {
      const created = {
        ...row,
        id: '22222222-2222-2222-2222-222222222222',
        name: 'Nuevo Evento',
      }
      eventsList = [created, ...eventsList]
      return {
        ok: true,
        status: 201,
        json: async () => ({ event: created }),
      } as Response
    }
    if (u.includes(row.id) && init?.method === 'DELETE') {
      eventsList = eventsList.filter(e => e.id !== row.id)
      return { ok: true, status: 200, json: async () => ({ ok: true }) } as Response
    }
    throw new Error(`Unhandled: ${u} ${init?.method}`)
  })
})

describe('EventsView', () => {
  it('lista eventos desde la API', async () => {
    render(<EventsView />)
    await waitFor(() => expect(screen.getByText('Festival de Verano 2026')).toBeInTheDocument())
    expect(screen.getByRole('link', { name: /Festival de Verano 2026/ })).toHaveAttribute(
      'href',
      '/eventos/11111111-1111-1111-1111-111111111111/resumen',
    )
  })

  it('elimina un evento tras confirmar en el modal', async () => {
    render(<EventsView />)
    await waitFor(() => expect(screen.getByText('Festival de Verano 2026')).toBeInTheDocument())

    await userEvent.click(screen.getByRole('button', { name: 'Opciones de Festival de Verano 2026' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Eliminar' }))

    // El modal repite el nombre del evento, así que se confirma dentro del modal.
    const modal = await screen.findByTestId('modal-overlay')
    expect(within(modal).getByText('¿Eliminar evento?')).toBeInTheDocument()
    await userEvent.click(within(modal).getByRole('button', { name: 'Eliminar' }))

    await waitFor(() => expect(screen.queryByText('Festival de Verano 2026')).not.toBeInTheDocument())
  })

  it('crea un evento desde el drawer', async () => {
    render(<EventsView />)
    await waitFor(() => expect(screen.getByText('Festival de Verano 2026')).toBeInTheDocument())
    await userEvent.click(screen.getByRole('button', { name: 'Nuevo evento' }))
    await userEvent.type(screen.getByLabelText('Nombre del evento'), 'Nuevo Evento')
    await userEvent.click(screen.getByRole('button', { name: 'Crear evento' }))
    await waitFor(() => expect(screen.getByText('Nuevo Evento')).toBeInTheDocument())
  })

  it('sin nombre no crea el evento y lo marca en el campo', async () => {
    render(<EventsView />)
    await waitFor(() => expect(screen.getByText('Festival de Verano 2026')).toBeInTheDocument())
    await userEvent.click(screen.getByRole('button', { name: 'Nuevo evento' }))
    await userEvent.click(screen.getByRole('button', { name: 'Crear evento' }))
    expect(screen.getByText('Ponele un nombre al evento.')).toBeInTheDocument()
    expect(mockBrowserFetch).not.toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ method: 'POST' }))
  })

  it('muestra el lugar y la fecha en la fila', async () => {
    render(<EventsView />)
    await waitFor(() => expect(screen.getByText('Festival de Verano 2026')).toBeInTheDocument())
    expect(screen.getByText('Parque')).toBeInTheDocument()
    expect(screen.getAllByText(/1[45].*ene.*2026/).length).toBeGreaterThan(0)
  })

  it('finaliza un evento y lo muestra en Eventos anteriores; el equipo no puede finalizar', async () => {
    const staffRow = { ...row, id: '33333333-3333-3333-3333-333333333333', name: 'Evento Ajeno', membership: 'staff' }
    let all: (typeof row)[] = [{ ...row }, staffRow]
    mockBrowserFetch.mockImplementation(async (input, init) => {
      const u = String(input)
      if (init?.method === 'PATCH') {
        const { status } = JSON.parse(String(init.body)) as { status: string }
        all = all.map(e => (u.includes(e.id) ? { ...e, status } : e))
        return { ok: true, json: async () => ({}) } as Response
      }
      const past = u.includes('past=1')
      const list = all.filter(e => (e.status === 'finished') === past)
      return {
        ok: true,
        json: async () => ({
          events: list,
          pagination: { page: 1, page_size: 8, total: list.length },
          past_count: all.filter(e => e.status === 'finished').length,
        }),
      } as Response
    })
    render(<EventsView />)
    await screen.findByText('Festival de Verano 2026')
    await userEvent.click(screen.getByRole('button', { name: 'Opciones de Evento Ajeno' }))
    expect(screen.queryByRole('menuitem', { name: 'Marcar como finalizado' })).not.toBeInTheDocument()
    await userEvent.keyboard('{Escape}')

    await userEvent.click(screen.getByRole('button', { name: 'Opciones de Festival de Verano 2026' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Marcar como finalizado' }))
    await userEvent.click(screen.getByRole('button', { name: 'Finalizar' }))
    await waitFor(() => expect(screen.queryByText('Festival de Verano 2026')).not.toBeInTheDocument())

    await userEvent.click(screen.getByRole('tab', { name: /Anteriores/ }))
    expect(await screen.findByText('Festival de Verano 2026')).toBeInTheDocument()
    expect(screen.queryByText('Evento Ajeno')).not.toBeInTheDocument()
  })
})

it('muestra como pausado el evento que se desactivó en Configuración', async () => {
  eventsList = [
    { ...row, name: 'Abierto' },
    { ...row, id: '2', name: 'Desactivado', is_active: false },
    { ...row, id: '3', name: 'Gala', is_accreditation: true, accepting: false } as typeof row,
    { ...row, id: '4', name: 'Viejo', status: 'finished', is_active: false },
  ]
  render(<EventsView />)
  const stateOf = async (name: string) => within((await screen.findByText(name)).closest('li')!)
  // "Activo" es lo normal: no se muestra.
  expect((await stateOf('Abierto')).queryByText('Activo')).not.toBeInTheDocument()
  expect((await stateOf('Desactivado')).getByText('Pausado')).toBeInTheDocument()
  expect((await stateOf('Gala')).getByText('Registro cerrado')).toBeInTheDocument()
  expect((await stateOf('Viejo')).getByText('Finalizado')).toBeInTheDocument()
})
