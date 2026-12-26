import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { CatalogView } from '@/components/buyer/CatalogView'
import { useCart } from '@/lib/hooks/useCart'
import { mockEvent } from '@/lib/mock/event'
import type { Event } from '@/types'

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
  usePathname: () => '/catalogo/fiesta',
}))
jest.mock('@/lib/hooks/useCart', () => ({ useCart: jest.fn() }))
jest.mock('@/components/buyer/FloatingOrders', () => ({ FloatingOrders: () => null }))

const base = mockEvent.products[0]
const event: Event = {
  ...mockEvent,
  showCategoryShortcuts: true,
  categories: ['Bebidas', 'Comidas'],
  combos: [],
  blocks: [],
  products: [
    { ...base, id: 'b1', name: 'Agua', category: 'Bebidas', promoLabel: undefined },
    { ...base, id: 'c1', name: 'Pancho', category: 'Comidas', promoLabel: undefined },
  ],
}

/** jsdom no dispara popstate al hacer back(): lo simulamos como el navegador. */
function browserBack() {
  act(() => {
    window.history.back()
  })
  return new Promise<void>(resolve =>
    setTimeout(() => {
      act(() => {
        window.dispatchEvent(new PopStateEvent('popstate'))
      })
      resolve()
    }, 20),
  )
}

const gateTitle = () => screen.queryByText('¿Qué estás buscando?')

beforeEach(() => {
  ;(useCart as jest.Mock).mockReturnValue({ items: [], addItem: jest.fn(), updateQuantity: jest.fn(), total: 0, count: 0 })
  window.history.replaceState(null, '', '/catalogo/fiesta')
})

it('elegir una categoría la pone en la URL y "atrás" vuelve a la presentación', async () => {
  const user = userEvent.setup()
  const startLength = window.history.length
  render(<CatalogView event={event} catalogSlug="fiesta" />)

  expect(gateTitle()).toBeInTheDocument()
  // La presentación va antes que el sheet de categorías en el DOM.
  await user.click(screen.getAllByRole('button', { name: /Bebidas/ })[0])

  expect(gateTitle()).not.toBeInTheDocument()
  expect(window.location.search).toBe('?categoria=Bebidas')
  expect(window.history.length).toBe(startLength + 1)
  expect(screen.getByText('Agua')).toBeInTheDocument()
  expect(screen.queryByText('Pancho')).not.toBeInTheDocument()

  await browserBack()
  expect(window.location.search).toBe('')
  expect(gateTitle()).toBeInTheDocument()
})

it('el botón "Categorías" vuelve a la presentación', async () => {
  const user = userEvent.setup()
  render(<CatalogView event={event} catalogSlug="fiesta" />)
  await user.click(screen.getByText(/Ver todos los productos/))
  expect(window.location.search).toBe('?categoria=todo')

  const back = jest.spyOn(window.history, 'back')
  await user.click(screen.getByRole('button', { name: 'Volver a categorías' }))
  expect(back).toHaveBeenCalled()
  back.mockRestore()
})

it('entrando con ?categoria= (volviendo del detalle) muestra esa categoría', () => {
  window.history.replaceState(null, '', '/catalogo/fiesta?categoria=Comidas')
  render(<CatalogView event={event} catalogSlug="fiesta" />)
  expect(gateTitle()).not.toBeInTheDocument()
  expect(screen.getByText('Pancho')).toBeInTheDocument()
  expect(screen.queryByText('Agua')).not.toBeInTheDocument()
})

it('sin historia propia, "Categorías" abre la presentación y limpia la URL', async () => {
  const user = userEvent.setup()
  window.history.replaceState(null, '', '/catalogo/fiesta?categoria=Comidas')
  render(<CatalogView event={event} catalogSlug="fiesta" />)
  await user.click(screen.getByRole('button', { name: 'Volver a categorías' }))
  expect(gateTitle()).toBeInTheDocument()
  expect(window.location.search).toBe('')
})

it('sin presentación de categorías no aparece el botón ni toca la URL', () => {
  render(<CatalogView event={{ ...event, showCategoryShortcuts: false }} catalogSlug="fiesta" />)
  expect(gateTitle()).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Volver a categorías' })).not.toBeInTheDocument()
})

it('la barra superior lleva a los tickets, en la presentación y en el listado', async () => {
  render(<CatalogView event={{ ...event, tickets: [{ id: 't1' }] as unknown as Event['tickets'] }} catalogSlug="fiesta" />)
  const nav = () => screen.getByRole('navigation', { name: 'Otras compras' })
  const link = () => nav().querySelector('a')
  expect(link()).toHaveTextContent('Tickets')
  expect(screen.queryByRole('button', { name: 'Volver a categorías' })).not.toBeInTheDocument()

  await userEvent.click(screen.getByText(/Ver todos los productos/))
  expect(link()).toHaveTextContent('Tickets')
  expect(screen.getByRole('button', { name: 'Volver a categorías' })).toBeInTheDocument()
  expect(screen.queryByText('Ver categorías')).not.toBeInTheDocument()
})
