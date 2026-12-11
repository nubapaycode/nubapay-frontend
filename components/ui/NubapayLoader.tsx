import { cn } from '@/lib/utils'

interface NubapayLoaderProps {
  /** Ancho del símbolo en px (el alto sale de la proporción del logo). */
  size?: number
  /** Texto para lectores de pantalla. */
  label?: string
  className?: string
}

/*
 * Las medias lunas están corridas 28 unidades en x y separadas 12 en y. En cada vuelta:
 * se juntan en un círculo (cada una viaja la mitad: x 14, y 4), el círculo da una vuelta y media rápida
 * y se separan. El símbolo es simétrico a 180° alrededor de (50, 50): 540° termina igual que al empezar.
 * En SVG, los px son unidades del viewBox.
 */
const LOADER_CSS = `
@keyframes nb-loader-spin {
  0%, 30% { transform: rotate(0deg); }
  62%, 100% { transform: rotate(540deg); }
}
@keyframes nb-loader-top {
  0%, 10% { transform: translate(0, 0); }
  28%, 64% { transform: translate(14px, 4px); }
  84%, 100% { transform: translate(0, 0); }
}
@keyframes nb-loader-bottom {
  0%, 10% { transform: translate(0, 0); }
  28%, 64% { transform: translate(-14px, -4px); }
  84%, 100% { transform: translate(0, 0); }
}
@keyframes nb-loader-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.35; }
}
.nb-loader-spin {
  transform-origin: 50px 50px;
  animation: nb-loader-spin 1.6s cubic-bezier(0.8, 0, 0.2, 1) infinite;
}
.nb-loader-top {
  animation: nb-loader-top 1.6s cubic-bezier(0.65, 0, 0.35, 1) infinite;
}
.nb-loader-bottom {
  animation: nb-loader-bottom 1.6s cubic-bezier(0.65, 0, 0.35, 1) infinite;
}
@media (prefers-reduced-motion: reduce) {
  .nb-loader-spin {
    animation: none;
  }
  .nb-loader-top,
  .nb-loader-bottom {
    animation: nb-loader-pulse 1.6s ease-in-out infinite;
  }
}
`

/**
 * Loader de pantalla completa con el símbolo de nubapay, versión todo negro.
 * Las dos medias lunas se juntan en un círculo, giran rápido y se vuelven a separar.
 * Para cargas chicas (botones, filas) seguí usando `Spinner`.
 */
export function NubapayLoader({ size = 44, label = 'Cargando', className }: NubapayLoaderProps) {
  return (
    <div role="status" aria-label={label} className={cn('inline-flex text-[#0A0A0F]', className)}>
      <style>{LOADER_CSS}</style>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="4 12 92 76"
        width={size}
        height={Math.round((size * 76) / 92)}
        fill="currentColor"
        aria-hidden
        className="overflow-visible"
      >
        {/* Mitad de arriba (cara plana abajo) y mitad de abajo (cara plana arriba), como en simbolo-nubapay.svg. */}
        <g className="nb-loader-spin">
          <path className="nb-loader-top" d="M4 44 A32 32 0 0 1 68 44 Z" />
          <path className="nb-loader-bottom" d="M32 56 A32 32 0 0 0 96 56 Z" />
        </g>
      </svg>
    </div>
  )
}
