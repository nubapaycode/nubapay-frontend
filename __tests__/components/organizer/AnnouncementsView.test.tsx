import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { AnnouncementsView } from '@/components/organizer/AnnouncementsView'
import {
  countAnnouncementAudience,
  createAnnouncement,
  fetchAllCategories,
  fetchAllWorkspaceProducts,
  fetchAnnouncements,
  fetchTickets,
  previewAnnouncement,
  type WorkspaceAnnouncement,
} from '@/lib/organizerWorkspace'

jest.mock('@/lib/organizerWorkspace', () => ({
  countAnnouncementAudience: jest.fn(),
  createAnnouncement: jest.fn(),
  fetchAllCategories: jest.fn(),
  fetchAllWorkspaceProducts: jest.fn(),
  fetchAnnouncement: jest.fn(),
  fetchAnnouncements: jest.fn(),
  fetchTickets: jest.fn(),
  previewAnnouncement: jest.fn(),
  sendTestAnnouncement: jest.fn(),
}))

const defaults = { accentColor: '#111111', storefrontUrl: 'https://tienda.test/ev', hasCover: false, ownerEmail: 'org@test.com' }

const sent: WorkspaceAnnouncement = {
  id: 'a1',
  subject: 'Cambió el horario',
  title: 'Abrimos a las 22',
  body: 'Hola',
  ctaLabel: null,
  ctaUrl: null,
  accentColor: '#2563eb',
  showCover: false,
  greetByName: true,
  audience: { type: 'all', ids: [] },
  audienceLabel: 'Todos los compradores',
  recipientCount: 40,
  sentCount: 38,
  failedCount: 2,
  status: 'partial',
  error: null,
  createdAt: '2026-12-01T20:00:00',
  finishedAt: null,
}

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(fetchAnnouncements).mockResolvedValue({ ok: true, announcements: [], defaults } as never)
  jest.mocked(fetchAllWorkspaceProducts).mockResolvedValue({ ok: true, products: [] } as never)
  jest.mocked(fetchAllCategories).mockResolvedValue({ ok: true, categories: [] } as never)
  jest.mocked(fetchTickets).mockResolvedValue({ ok: true, tickets: [] } as never)
  jest.mocked(countAnnouncementAudience).mockResolvedValue({ ok: true, count: 12 } as never)
  jest.mocked(previewAnnouncement).mockResolvedValue({ ok: true, html: '<p>preview</p>' } as never)
})

describe('AnnouncementsView', () => {
  it('lista los avisos enviados con su entrega y estado', async () => {
    jest.mocked(fetchAnnouncements).mockResolvedValue({ ok: true, announcements: [sent], defaults } as never)
    render(<AnnouncementsView eventId="ev" />)
    expect(await screen.findByText('Cambió el horario')).toBeInTheDocument()
    expect(screen.getByText('Todos los compradores')).toBeInTheDocument()
    expect(screen.getByText(/2 fallaron/)).toBeInTheDocument()
    expect(screen.getAllByText('Envío parcial').length).toBeGreaterThan(0)
  })

  it('sin avisos invita a escribir el primero y abre el editor', async () => {
    const user = userEvent.setup()
    render(<AnnouncementsView eventId="ev" />)
    await user.click(await screen.findByRole('button', { name: 'Nuevo aviso' }))
    expect(screen.getByRole('dialog', { name: 'Nuevo aviso' })).toBeInTheDocument()
    expect(screen.getByLabelText('Asunto')).toBeInTheDocument()
  })

  it('el editor envía el aviso a la audiencia y lo agrega a la lista', async () => {
    jest.mocked(createAnnouncement).mockResolvedValue({ ok: true, announcement: { ...sent, id: 'a2', subject: 'Nuevo horario', status: 'sending', sentCount: 0, failedCount: 0 } } as never)
    const user = userEvent.setup()
    render(<AnnouncementsView eventId="ev" />)
    await user.click(await screen.findByRole('button', { name: 'Nuevo aviso' }))
    await user.type(screen.getByLabelText('Asunto'), 'Nuevo horario')
    await user.type(screen.getByLabelText('Título'), 'Abrimos 22 hs')
    await user.type(screen.getByLabelText('Mensaje'), 'Los esperamos')
    await user.click(await screen.findByRole('button', { name: 'Enviar a 12 compradores' }))
    await user.click(screen.getByRole('button', { name: 'Enviar ahora' }))
    await waitFor(() =>
      expect(createAnnouncement).toHaveBeenCalledWith(
        'ev',
        expect.objectContaining({ subject: 'Nuevo horario', audience: { type: 'all', ids: [] } }),
      ),
    )
    expect(screen.queryByRole('dialog', { name: 'Nuevo aviso' })).not.toBeInTheDocument()
    expect(screen.getByText('Nuevo horario')).toBeInTheDocument()
  })

  it('Esc cierra el editor y el borrador queda guardado', async () => {
    const user = userEvent.setup()
    render(<AnnouncementsView eventId="ev" />)
    await user.click(await screen.findByRole('button', { name: 'Nuevo aviso' }))
    await user.type(screen.getByLabelText('Asunto'), 'Borrador')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Nuevo aviso' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Seguir con el borrador' }))
    expect(screen.getByLabelText('Asunto')).toHaveValue('Borrador')
  })
})
