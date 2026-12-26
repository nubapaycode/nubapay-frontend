import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CategoryFilter } from '@/components/buyer/CategoryFilter'

describe('CategoryFilter', () => {
  it('sin filtro muestra "Categorías"', () => {
    render(<CategoryFilter active="all" onOpen={jest.fn()} />)
    expect(screen.getByRole('button', { name: 'Categorías' })).toBeInTheDocument()
  })

  it('con una categoría elegida muestra su nombre', () => {
    render(<CategoryFilter active="Comidas" onOpen={jest.fn()} />)
    expect(screen.getByRole('button', { name: 'Comidas' })).toBeInTheDocument()
  })

  it('traduce las categorías especiales', () => {
    render(<CategoryFilter active="descuentos" onOpen={jest.fn()} />)
    expect(screen.getByRole('button', { name: 'Descuentos' })).toBeInTheDocument()
  })

  it('al hacer click abre el selector', async () => {
    const onOpen = jest.fn()
    render(<CategoryFilter active="all" onOpen={onOpen} />)
    await userEvent.click(screen.getByRole('button', { name: 'Categorías' }))
    expect(onOpen).toHaveBeenCalledTimes(1)
  })
})
