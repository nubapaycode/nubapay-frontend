import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { StorefrontSettingsView } from '@/components/organizer/StorefrontSettingsView'
import { fetchOrganizerEventDetail, patchOrganizerEvent } from '@/lib/organizerEvents'

jest.mock('@/lib/organizerEvents', () => ({
  fetchOrganizerEventDetail: jest.fn(),
  patchOrganizerEvent: jest.fn(),
}))
jest.mock('@/lib/supabase/uploadEventCover', () => ({ uploadEventCoverImage: jest.fn() }))
jest.mock('@/lib/hooks/usePublicOrigin', () => ({ usePublicOrigin: () => 'https://nubapay.app' }))

const baseEvent = {
  id: 'e1',
  name: 'Fiesta',
  slug: 'fiesta',
  cover_image_url: 'https://img.test/portada.jpg',
  show_category_shortcuts: false,
  modules: ['catalogo', 'tickets'],
}

function mockEvent(over: object = {}) {
  ;(fetchOrganizerEventDetail as jest.Mock).mockResolvedValue({ ok: true, event: { ...baseEvent, ...over } })
}

beforeEach(() => jest.clearAllMocks())

describe('StorefrontSettingsView', () => {
  it('sin portada bloquea el enlace y no muestra links para copiar', async () => {
    mockEvent({ cover_image_url: null })
    render(<StorefrontSettingsView eventId="e1" />)
    expect(await screen.findByText(/Primero subí una portada/)).toBeInTheDocument()
    expect(screen.queryByLabelText('Dirección')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Copiar' })).not.toBeInTheDocument()
  })

  it('con portada muestra un link por módulo', async () => {
    mockEvent()
    render(<StorefrontSettingsView eventId="e1" />)
    expect(await screen.findByText('Catálogo', { selector: 'p' })).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Copiar' })).toHaveLength(2)
    expect(screen.getByRole('link', { name: 'Abrir Catálogo' })).toHaveAttribute('href', expect.stringContaining('fiesta'))
  })

  it('el enlace se normaliza al escribir y se guarda', async () => {
    mockEvent()
    ;(patchOrganizerEvent as jest.Mock).mockResolvedValue({ ok: true, event: { ...baseEvent, slug: 'gran-fiesta-2026' } })
    render(<StorefrontSettingsView eventId="e1" />)
    const input = await screen.findByLabelText('Dirección')
    await userEvent.clear(input)
    await userEvent.type(input, 'Gran Fiesta 2026')
    expect(input).toHaveValue('gran-fiesta-2026')
    expect(screen.getByText(/dejan de funcionar/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(patchOrganizerEvent).toHaveBeenCalledWith('e1', { slug: 'gran-fiesta-2026' }))
  })

  it('el interruptor de categorías se guarda solo', async () => {
    mockEvent()
    ;(patchOrganizerEvent as jest.Mock).mockResolvedValue({ ok: true, event: { ...baseEvent, show_category_shortcuts: true } })
    render(<StorefrontSettingsView eventId="e1" />)
    await userEvent.click(await screen.findByRole('switch', { name: 'Empezar por las categorías' }))
    await waitFor(() => expect(patchOrganizerEvent).toHaveBeenCalledWith('e1', { show_category_shortcuts: true }))
    expect(screen.getByRole('switch', { name: 'Empezar por las categorías' })).toHaveAttribute('aria-checked', 'true')
  })
})
