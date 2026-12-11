import { cn } from '@/lib/utils'

/**
 * Fondo de paneles y modales: un tinte leve sin blur en toda la pantalla y el blur concentrado
 * alrededor del panel, que se desvanece al alejarse.
 * - `side`: panel lateral a la derecha (en celular sube desde abajo).
 * - `center`: modal centrado (en celular, hoja que sube desde abajo).
 * - `top`: diálogo arriba al centro (buscador ⌘K).
 */
export function OverlayBackdrop({
  placement,
  onClick,
  className,
  visible = true,
  tint = true,
}: {
  placement: 'side' | 'center' | 'top'
  onClick?: () => void
  /** Clases extra para las dos capas (z-index, animación de entrada/salida). */
  className?: string
  /** Para fondos que quedan montados y se ocultan con opacidad. */
  visible?: boolean
  /** `false` si el tinte ya lo pone otro elemento (por ejemplo, un botón de cerrar a pantalla completa). */
  tint?: boolean
}) {
  const layer = cn(
    'fixed inset-0 transition-opacity duration-300',
    visible ? 'opacity-100' : 'pointer-events-none opacity-0',
    className,
  )
  return (
    <>
      {tint && <div aria-hidden onClick={onClick} className={cn(layer, 'bg-gray-900/10', onClick && 'cursor-default')} />}
      <div
        aria-hidden
        className={cn(
          layer,
          'pointer-events-none backdrop-blur-[3px]',
          placement === 'top'
            ? '[mask-image:radial-gradient(ellipse_640px_440px_at_50%_28%,black_40%,transparent_100%)]'
            : '[mask-image:linear-gradient(to_top,black_45%,transparent_85%)]',
          placement === 'side' && 'md:[mask-image:linear-gradient(to_left,black_440px,transparent_900px)]',
          placement === 'center' && 'sm:[mask-image:radial-gradient(ellipse_480px_420px_at_center,black_40%,transparent_100%)]',
        )}
      />
    </>
  )
}
