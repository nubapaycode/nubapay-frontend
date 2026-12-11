import { render, screen } from '@testing-library/react'

import { NubapayLoader } from '@/components/ui/NubapayLoader'

describe('NubapayLoader', () => {
  it('se anuncia como estado de carga', () => {
    render(<NubapayLoader />)
    expect(screen.getByRole('status', { name: 'Cargando' })).toBeInTheDocument()
  })

  it('dibuja las dos mitades del símbolo, ambas en negro, cada una con su animación', () => {
    const { container } = render(<NubapayLoader label="Abriendo el evento" size={60} />)
    expect(screen.getByRole('status', { name: 'Abriendo el evento' })).toBeInTheDocument()
    const svg = container.querySelector('svg')!
    expect(svg).toHaveAttribute('width', '60')
    expect(svg).toHaveAttribute('fill', 'currentColor')
    expect([...svg.querySelectorAll('path')].map(p => p.getAttribute('class'))).toEqual([
      'nb-loader-top',
      'nb-loader-bottom',
    ])
  })
})
