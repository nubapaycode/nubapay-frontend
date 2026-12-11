import { fireEvent, render, screen, within } from '@testing-library/react'

import { EventOrganizerSidebar } from '@/components/organizer/EventOrganizerSidebar'
import { ORGANIZER_FULL_TOOLS, ORGANIZER_ZERO_TOOLS } from '@/lib/organizerStaffTools'

jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn(), replace: jest.fn() }) }))

beforeAll(() => {
  window.matchMedia = jest.fn().mockImplementation((query: string) => ({
    matches: true,
    media: query,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  })) as unknown as typeof window.matchMedia
})

function renderSidebar(props: Partial<React.ComponentProps<typeof EventOrganizerSidebar>> = {}) {
  return render(
    <EventOrganizerSidebar
      eventTitle="Festival Uno"
      basePath="/eventos/ev-1"
      pathname="/eventos/ev-1/tickets"
      workspaceMembership="owner"
      tools={ORGANIZER_FULL_TOOLS}
      onLogout={() => {}}
      {...props}
    />,
  )
}

const nav = () => screen.getByRole('navigation', { name: 'Herramientas del evento' })
const toggle = (name: string) => within(nav()).getByRole('button', { name: new RegExp(`^${name}`) })

describe('EventOrganizerSidebar · acordeón de herramientas', () => {
  it('la herramienta de la página actual arranca desplegada, con la sub-herramienta marcada', async () => {
    renderSidebar()
    expect(await within(nav()).findByRole('button', { name: /^Catálogo/ })).toHaveAttribute('aria-expanded', 'true')
    const list = within(nav()).getByRole('list', { name: 'Catálogo' })
    expect(within(list).getAllByRole('link').map(l => l.textContent)).toEqual([
      'Productos y combos',
      'Bloques destacados',
      'Tickets',
    ])
    expect(within(list).getByRole('link', { name: 'Tickets' })).toHaveAttribute('aria-current', 'page')
    expect(within(list).getByRole('link', { name: 'Bloques destacados' })).toHaveAttribute('href', '/eventos/ev-1/bloques')
  })

  it('las demás arrancan plegadas y se despliegan al tocar la fila entera', () => {
    renderSidebar()
    const button = toggle('Clientes')
    expect(button).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(button)
    expect(toggle('Clientes')).toHaveAttribute('aria-expanded', 'true')
    const list = within(nav()).getByRole('list', { name: 'Clientes' })
    expect(within(list).getAllByRole('link').map(l => l.textContent)).toEqual(['Compradores', 'Cortesías', 'Avisos'])
    fireEvent.click(toggle('Clientes'))
    expect(toggle('Clientes')).toHaveAttribute('aria-expanded', 'false')
  })

  it('tocar la herramienta no navega: la persona elige la sub-herramienta antes de entrar', () => {
    renderSidebar()
    const row = toggle('Pedidos')
    expect(row.tagName).toBe('BUTTON')
    expect(row).not.toHaveAttribute('href')
    // Plegada, la lista queda inerte: no se puede tabular ni la leen los lectores de pantalla.
    expect(document.getElementById('nav-sub-pedidos')).toHaveAttribute('inert')
    fireEvent.click(row)
    expect(document.getElementById('nav-sub-pedidos')).not.toHaveAttribute('inert')
    const list = within(nav()).getByRole('list', { name: 'Pedidos' })
    expect(within(list).getByRole('link', { name: 'Arrepentimientos' })).toHaveAttribute(
      'href',
      '/eventos/ev-1/arrepentimientos',
    )
  })

  it('una herramienta con una sola sub-herramienta permitida no es acordeón', () => {
    renderSidebar({
      workspaceMembership: 'staff',
      tools: { ...ORGANIZER_ZERO_TOOLS, storefront: true, dashboard: true },
      pathname: '/eventos/ev-1/resumen',
    })
    expect(within(nav()).getByRole('link', { name: /^Configuración/ })).toHaveAttribute('href', '/eventos/ev-1/tienda')
    expect(within(nav()).queryByRole('button', { name: /^Configuración/ })).not.toBeInTheDocument()
  })
})
