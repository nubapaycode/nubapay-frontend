import { render, screen } from '@testing-library/react'
import { FaceAvatar } from '@/components/ui/FaceAvatar'
import { buildFace } from '@/lib/faceParts'

describe('FaceAvatar', () => {
  it('dibuja la cara con el tamaño pedido y oculta para lectores de pantalla', () => {
    render(<FaceAvatar seed="Ana Pérez" size={40} />)
    const el = screen.getByTestId('face-avatar')
    expect(el).toHaveAttribute('aria-hidden', 'true')
    expect(el).toHaveStyle({ width: '40px', height: '40px' })
    expect(el.querySelector('svg')).toHaveAttribute('viewBox', '0 0 100 100')
  })

  it('la misma semilla da siempre la misma cara, sin importar mayúsculas ni espacios', () => {
    expect(buildFace('Ana Pérez')).toEqual(buildFace('  ana pérez '))
  })

  it('semillas distintas dan caras distintas', () => {
    expect(buildFace('Ana')).not.toEqual(buildFace('Ane'))
  })

  it('una semilla vacía no rompe', () => {
    expect(buildFace('').layers.length).toBeGreaterThan(0)
  })
})
