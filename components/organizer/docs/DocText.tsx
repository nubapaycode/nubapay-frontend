import { ArrowDown, ArrowLeft, ArrowUp, ChevronRight, type LucideIcon } from 'lucide-react'
import { Fragment } from 'react'

/**
 * Texto de una guía con las flechas dibujadas en SVG, nunca como caracteres.
 * `→` entre dos lugares del menú (Catálogo → Tickets) se muestra como un chevron;
 * `←`, `↑` y `↓` (teclas) como flechas.
 */
const ICONS: Record<string, { Icon: LucideIcon; label: string }> = {
  '→': { Icon: ChevronRight, label: ', ' },
  '←': { Icon: ArrowLeft, label: 'izquierda' },
  '↑': { Icon: ArrowUp, label: 'arriba' },
  '↓': { Icon: ArrowDown, label: 'abajo' },
}

export function DocText({ text }: { text: string }) {
  const parts = text.split(/([→←↑↓])/)
  if (parts.length === 1) return <>{text}</>
  return (
    <>
      {parts.map((p, i) => {
        const icon = ICONS[p]
        if (!icon) return <Fragment key={i}>{p}</Fragment>
        const { Icon, label } = icon
        return (
          <Fragment key={i}>
            <Icon size="1em" strokeWidth={2} className="inline-block -translate-y-[0.08em] align-middle opacity-60" aria-hidden />
            <span className="sr-only">{label}</span>
          </Fragment>
        )
      })}
    </>
  )
}

