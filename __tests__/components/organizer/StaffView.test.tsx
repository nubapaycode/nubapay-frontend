import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { StaffView } from '@/components/organizer/StaffView'
import { browserFetch } from '@/lib/browserFetch'
import { ORGANIZER_ZERO_TOOLS } from '@/lib/organizerStaffTools'
import { fetchEventStaffList, inviteEventStaff, patchEventStaff } from '@/lib/organizerStaff'

// La pantalla consulta el tipo de evento para saber qué permisos ofrecer.
jest.mock('@/lib/browserFetch', () => ({ browserFetch: jest.fn() }))
jest.mock('@/lib/organizerStaff', () => ({
  deleteEventStaff: jest.fn(),
  fetchEventStaffList: jest.fn(),
  inviteEventStaff: jest.fn(),
  patchEventStaff: jest.fn(),
  resendEventStaffInviteEmail: jest.fn(),
}))

const eventId = 'event-1'
const scanner = { ...ORGANIZER_ZERO_TOOLS, scanner: true }
const member = (id: string, name: string, role: string, tools = scanner) => ({
  id,
  user_id: `u-${id}`,
  email: `${id}@example.com`,
  name,
  role,
  tools,
})

const staff = [
  member('1', 'Ignacio Díaz', 'acreditador general'),
  member('2', 'Orne Boccardo', 'acreditador general'),
  member('3', 'Agustina Binetti', 'acreditadora general'),
  member('4', 'Paula Massi', 'acrediacion general'),
  member('6', 'Jere Valverdi', 'acreditacion general'),
  member('5', 'Facu Oliva', 'Produccion', { ...ORGANIZER_ZERO_TOOLS, dashboard: true, orders: true }),
]

beforeEach(() => {
  jest.clearAllMocks()
  ;(fetchEventStaffList as jest.Mock).mockResolvedValue({ ok: true, staff })
  ;(browserFetch as jest.Mock).mockResolvedValue({
    ok: true,
    json: async () => ({ event: { modules: ['catalogo'], is_accreditation: false } }),
  })
})

async function renderLoaded() {
  render(<StaffView eventId={eventId} />)
  await screen.findByText('Ignacio Díaz')
}

describe('StaffView', () => {
  it('lista el equipo y filtra por rol', async () => {
    await renderLoaded()
    await userEvent.click(screen.getByRole('button', { name: /^Rol/ }))
    await userEvent.click(screen.getByRole('option', { name: /Produccion · 1/ }))
    expect(screen.getByRole('button', { name: /^Rol: Produccion/ })).toBeInTheDocument()
    expect(screen.getByText('Facu Oliva')).toBeInTheDocument()
    expect(screen.queryByText('Ignacio Díaz')).not.toBeInTheDocument()
  })

  it('al invitar, una plantilla completa el rol y las herramientas', async () => {
    ;(inviteEventStaff as jest.Mock).mockResolvedValue({ ok: true, email_sent: true })
    await renderLoaded()
    await userEvent.click(screen.getByRole('button', { name: /Invitar integrante/ }))
    await userEvent.click(screen.getByRole('button', { name: /Barra/ }))
    expect(screen.getByLabelText(/^Rol/)).toHaveValue('Barra')
    await userEvent.type(screen.getByLabelText('Nombre'), 'Nueva Persona')
    await userEvent.type(screen.getByLabelText('Email'), 'nueva@example.com')
    await userEvent.click(screen.getByRole('button', { name: 'Enviar invitación' }))
    await waitFor(() =>
      expect(inviteEventStaff).toHaveBeenCalledWith(eventId, {
        email: 'nueva@example.com',
        name: 'Nueva Persona',
        role: 'Barra',
        tools: { ...ORGANIZER_ZERO_TOOLS, orders: true, scanner: true },
      }),
    )
  })

  it('si el rol ya existe, ofrece copiar sus herramientas', async () => {
    await renderLoaded()
    await userEvent.click(screen.getByRole('button', { name: /Invitar integrante/ }))
    await userEvent.type(screen.getByLabelText(/^Rol/), 'Produccion')
    await userEvent.click(screen.getByRole('button', { name: /Usar las herramientas que ya tiene este rol \(Dashboard, Pedidos\)/ }))
    expect(screen.queryByRole('button', { name: /Usar las herramientas/ })).not.toBeInTheDocument()
  })

  it('la tabla muestra qué herramientas tiene cada uno', async () => {
    await renderLoaded()
    const row = screen.getByText('Facu Oliva').closest('li') as HTMLElement
    expect(within(row).getByText('Dashboard', { selector: '.sr-only' })).toBeInTheDocument()
    expect(within(row).queryByText('Escáner', { selector: '.sr-only' })).not.toBeInTheDocument()
  })

  it('sin nombre ni email no invita y marca los campos', async () => {
    await renderLoaded()
    await userEvent.click(screen.getByRole('button', { name: /Invitar integrante/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Enviar invitación' }))
    expect(await screen.findByText(/Escribí el nombre/)).toBeInTheDocument()
    expect(screen.getByText('Revisá el email.')).toBeInTheDocument()
    expect(inviteEventStaff).not.toHaveBeenCalled()
  })

  it('al tocar un integrante se editan sus herramientas', async () => {
    ;(patchEventStaff as jest.Mock).mockResolvedValue({ ok: true })
    await renderLoaded()
    await userEvent.click(screen.getByRole('button', { name: 'Facu Oliva' }))
    const save = screen.getByRole('button', { name: 'Guardar cambios' })
    expect(save).toBeDisabled()
    await userEvent.click(screen.getByRole('checkbox', { name: /Escáner/ }))
    await userEvent.click(save)
    await waitFor(() =>
      expect(patchEventStaff).toHaveBeenCalledWith(eventId, '5', {
        role: 'Produccion',
        tools: { ...ORGANIZER_ZERO_TOOLS, dashboard: true, orders: true, scanner: true },
      }),
    )
  })

  it('no ofrece quitarse a uno mismo del equipo', async () => {
    localStorage.setItem('nubapay_user', JSON.stringify({ id: 'u-5', name: 'Facu Oliva', email: '5@example.com', role: 'ORGANIZER_STAFF' }))
    try {
      await renderLoaded()
      await userEvent.click(screen.getByRole('button', { name: 'Facu Oliva' }))
      expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Quitar del equipo' })).not.toBeInTheDocument()
      await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
      await userEvent.click(screen.getByRole('button', { name: 'Ignacio Díaz' }))
      expect(await screen.findByRole('button', { name: 'Quitar del equipo' })).toBeInTheDocument()
    } finally {
      localStorage.clear()
    }
  })
})
