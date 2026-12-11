import { render, screen } from '@testing-library/react'

import { PageSkeleton } from '@/components/ui/Skeleton'

describe('PageSkeleton', () => {
  it('se anuncia como carga con su texto', () => {
    render(<PageSkeleton label="Cargando catálogo…" />)
    const status = screen.getByRole('status', { name: 'Cargando catálogo…' })
    expect(status).toHaveAttribute('aria-busy', 'true')
  })

  it('la variante de filas no dibuja encabezado y respeta la cantidad', () => {
    const { container } = render(<PageSkeleton variant="rows" count={3} withThumb />)
    // 3 filas, cada una con miniatura, dos líneas y el valor de la derecha.
    expect(container.querySelectorAll('.divide-y > div')).toHaveLength(3)
    expect(container.querySelectorAll('.size-10')).toHaveLength(3)
    expect(container.querySelector('.h-7')).toBeNull()
  })

  it('la variante de tarjetas dibuja una por cada una pedida', () => {
    const { container } = render(<PageSkeleton variant="cards" count={4} header={false} />)
    expect(container.querySelectorAll('.grid > div')).toHaveLength(4)
  })
})
