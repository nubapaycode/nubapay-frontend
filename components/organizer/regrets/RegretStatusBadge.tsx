import type { RegretStatus } from '@/lib/organizerWorkspace'
import { cn } from '@/lib/utils'

/** Estado de una solicitud de arrepentimiento: punto de color + texto (nunca solo color). */
export function RegretStatusBadge({ status }: { status: RegretStatus }) {
  const resolved = status === 'resolved'
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium',
        resolved ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800',
      )}
    >
      <span className={cn('size-1.5 rounded-full', resolved ? 'bg-emerald-500' : 'bg-amber-400')} aria-hidden />
      {resolved ? 'Gestionada' : 'Pendiente'}
    </span>
  )
}
