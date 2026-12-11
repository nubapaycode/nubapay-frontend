'use client'

import { X } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'

import { OverlayBackdrop } from '@/components/ui/OverlayBackdrop'
import { cn } from '@/lib/utils'

const EXIT_MS = 300

/**
 * Drawer lateral para formularios (crear / editar): panel flotante a la derecha, encabezado con cerrar,
 * cuerpo con scroll y pie fijo para las acciones. Esc lo cierra. El contenido sigue montado mientras sale.
 */
export function FormDrawer({
  open,
  onClose,
  title,
  subtitle,
  footer,
  width = 'md:w-[460px]',
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: ReactNode
  /** Acciones del pie (Cancelar / Guardar). */
  footer?: ReactNode
  /** Ancho en escritorio (clase de Tailwind). */
  width?: string
  children: ReactNode
}) {
  // El contenido queda montado durante la animación de salida.
  const [rendered, setRendered] = useState(open)
  if (open && !rendered) setRendered(true)
  useEffect(() => {
    if (open || !rendered) return
    const id = window.setTimeout(() => setRendered(false), EXIT_MS)
    return () => window.clearTimeout(id)
  }, [open, rendered])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  return (
    <>
      <OverlayBackdrop placement="side" onClick={onClose} visible={open} className="z-40" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        aria-hidden={!open}
        className={cn(
          'fixed inset-y-0 right-0 z-50 flex w-full flex-col overflow-hidden bg-white shadow-[-24px_0_64px_-16px_rgba(16,24,40,0.28)] transition-transform duration-300 md:inset-y-3 md:right-3 md:rounded-2xl md:border md:border-line',
          width,
          open ? 'translate-x-0' : 'pointer-events-none translate-x-[calc(100%+6rem)]',
        )}
        style={{ transitionTimingFunction: 'cubic-bezier(0.32, 0.72, 0, 1)' }}
      >
        {rendered && (
          <>
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-gray-100 px-6 py-4">
              <div className="min-w-0">
                <h2 className="text-[17px] font-medium tracking-tight text-gray-900">{title}</h2>
                {subtitle && <p className="mt-0.5 text-[12.5px] text-gray-500">{subtitle}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar"
                title="Cerrar (Esc)"
                className="-mr-1.5 rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900"
              >
                <X size={16} strokeWidth={2} />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>
            {footer && (
              <div className="flex shrink-0 items-center justify-end gap-2 border-t border-gray-100 px-6 py-4">{footer}</div>
            )}
          </>
        )}
      </div>
    </>
  )
}

/** Botones del pie con el estilo de los formularios del panel. */
export const drawerCancelClass =
  'h-10 rounded-xl px-4 text-[13px] font-medium text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900'
export const drawerPrimaryClass =
  'inline-flex h-10 items-center gap-1.5 rounded-xl px-5 text-[13px] font-medium shadow-[0_1px_2px_rgba(16,24,40,0.08)] transition-[filter,opacity] hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50'
