import { render, screen } from '@testing-library/react'

import { CategorySheet } from '@/components/buyer/CategorySheet'

const base = {
  open: true,
  onClose: jest.fn(),
  onChange: jest.fn(),
  categories: ['Bebidas', 'Merch'],
  counts: { all: 5, descuentos: 0, combos: 0, Bebidas: 5, Merch: 0 },
}

it('no muestra las opciones en 0 (Descuentos, Combos ni categorías vacías)', () => {
  render(<CategorySheet {...base} active="all" />)
  expect(screen.getByText('Todos')).toBeInTheDocument()
  expect(screen.getByText('Bebidas')).toBeInTheDocument()
  expect(screen.queryByText('Descuentos')).not.toBeInTheDocument()
  expect(screen.queryByText('Combos')).not.toBeInTheDocument()
  expect(screen.queryByText('Merch')).not.toBeInTheDocument()
})

it('muestra Descuentos y Combos cuando tienen algo', () => {
  render(<CategorySheet {...base} counts={{ ...base.counts, descuentos: 2, combos: 1 }} active="all" />)
  expect(screen.getByText('Descuentos')).toBeInTheDocument()
  expect(screen.getByText('Combos')).toBeInTheDocument()
})

it('la categoría activa sigue visible aunque esté en 0', () => {
  render(<CategorySheet {...base} active="Merch" />)
  expect(screen.getByText('Merch')).toBeInTheDocument()
})

it('la categoría elegida no muestra su cantidad', () => {
  const counts = { ...base.counts, all: 7 }
  const { rerender } = render(<CategorySheet {...base} counts={counts} active="Bebidas" />)
  expect(screen.queryByText('5')).not.toBeInTheDocument()
  expect(screen.getByText('7')).toBeInTheDocument()
  rerender(<CategorySheet {...base} counts={counts} active="all" />)
  expect(screen.getByText('5')).toBeInTheDocument()
  expect(screen.queryByText('7')).not.toBeInTheDocument()
})
