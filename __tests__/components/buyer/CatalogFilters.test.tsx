import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { CatalogView } from '@/components/buyer/CatalogView'
import { mockEvent } from '@/lib/mock/event'
import type { Event } from '@/types'

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
  usePathname: () => '/catalogo/fiesta',
}))
jest.mock('@/components/buyer/FloatingOrders', () => ({ FloatingOrders: () => null }))

const base = mockEvent.products[0]
const agua = { ...base, id: 'b1', name: 'Agua', category: 'Bebidas', promoLabel: undefined }
const pancho = { ...base, id: 'c1', name: 'Pancho', category: 'Comidas', promoLabel: undefined }
const event = {
  ...mockEvent,
  showCategoryShortcuts: false,
  categories: ['Bebidas', 'Comidas'],
  combos: [],
  tickets: [],
  products: [agua, pancho],
  blocks: [{ id: 'bl1', title: 'Destacados', bannerImageUrl: null, products: [agua], combos: [] }],
} as unknown as Event

const setup = () => {
  render(<CatalogView event={event} catalogSlug="fiesta" />)
  return screen.getByRole('textbox', { name: 'Buscar productos' })
}

it('los bloques destacados se ven en la vista general y no al buscar', async () => {
  const input = setup()
  expect(screen.getByText('Destacados')).toBeInTheDocument()
  await userEvent.type(input, 'pan')
  expect(screen.queryByText('Destacados')).not.toBeInTheDocument()
  expect(screen.getByText('Pancho')).toBeInTheDocument()
  expect(screen.queryByText('Agua')).not.toBeInTheDocument()
})

it('al elegir una categoría no aparecen los destacados', async () => {
  setup()
  await userEvent.click(screen.getByRole('button', { name: 'Categorías' }))
  await userEvent.click(screen.getByRole('button', { name: /^Comidas/ }))
  expect(screen.queryByText('Destacados')).not.toBeInTheDocument()
  expect(screen.queryByText('Agua')).not.toBeInTheDocument()
})

it('una búsqueda sin coincidencias lo dice, y limpiar filtros restaura el listado', async () => {
  const input = setup()
  await userEvent.type(input, 'zzz')
  expect(screen.getByText('Sin resultados')).toBeInTheDocument()
  expect(screen.queryByText('Sin productos disponibles')).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }))
  expect(screen.getByText('Pancho')).toBeInTheDocument()
})

it('"Precio" abre el selector y ordena el listado', async () => {
  const caro = { ...agua, id: 'b2', name: 'Vino', price: 9000 }
  const barato = { ...agua, id: 'b3', name: 'Soda', price: 100 }
  render(<CatalogView event={{ ...event, blocks: [], products: [caro, barato] }} catalogSlug="fiesta" />)
  const names = () => screen.getAllByRole('heading', { level: 3 }).map(h => h.textContent)
  expect(names()).toEqual(['Vino', 'Soda'])

  await userEvent.click(screen.getByRole('button', { name: 'Ordenar por precio' }))
  expect(screen.getByRole('dialog', { name: 'Ordenar por precio' })).not.toHaveAttribute('inert')
  await userEvent.click(screen.getByText('Menor precio primero'))
  expect(names()).toEqual(['Soda', 'Vino'])
  expect(document.querySelector('[aria-label="Ordenar por precio"][role="dialog"]')).toHaveAttribute('inert')
})
