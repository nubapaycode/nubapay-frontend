'use client'

import { X } from 'lucide-react'
import { type ReactNode, useEffect, useId, useRef, useState } from 'react'

import { OverlayBackdrop } from '@/components/ui/OverlayBackdrop'
import { cn } from '@/lib/utils'

interface ModalProps {
  isOpen: boolean
  onClose: () => void
  title?: string
  /** Bajada debajo del título. */
  description?: ReactNode
  /** Oculta la cruz del encabezado (por ejemplo, mientras se guarda algo). */
  hideClose?: boolean
  className?: string
  /** Capa por encima de otros overlays (ej. drawer z-50). */
  containerClassName?: string
  children: ReactNode
}

/** En los tests el modal se desmonta en el acto; en el navegador espera a que termine la salida. */
const EXIT_MS = process.env.NODE_ENV === 'test' ? 0 : 160

const MODAL_CSS = `
@keyframes nb-modal-in { from { opacity: 0; transform: translateY(10px) scale(0.98) } to { opacity: 1; transform: none } }
@keyframes nb-modal-out { from { opacity: 1; transform: none } to { opacity: 0; transform: translateY(6px) scale(0.985) } }
@keyframes nb-sheet-in { from { transform: translateY(100%) } to { transform: none } }
@keyframes nb-sheet-out { from { transform: none } to { transform: translateY(100%) } }
.nb-modal { animation: nb-sheet-in 280ms cubic-bezier(0.32, 0.72, 0, 1) both }
.nb-modal[data-closing] { animation: nb-sheet-out ${EXIT_MS}ms ease-in both }
@media (min-width: 640px) {
  .nb-modal { animation: nb-modal-in 220ms cubic-bezier(0.22, 1, 0.36, 1) both }
  .nb-modal[data-closing] { animation: nb-modal-out ${EXIT_MS}ms ease-in both }
}
@media (prefers-reduced-motion: reduce) { .nb-modal, .nb-modal[data-closing] { animation: none } }
`

/**
 * Modal del panel: centrado en escritorio y hoja que sube desde abajo en celular, con el fondo de los
 * paneles (tinte leve y blur alrededor). Entra y sale animado; Esc o tocar afuera lo cierran.
 */
export function Modal({ isOpen, onClose, title, description, hideClose, className, containerClassName, children }: ModalProps) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)

  // Queda montado mientras dura la salida, con el último contenido (el padre suele vaciarlo al cerrar).
  const [rendered, setRendered] = useState(isOpen)
  if (isOpen && !rendered) setRendered(true)
  if (!isOpen && rendered && EXIT_MS === 0) setRendered(false)
  useEffect(() => {
    if (isOpen || !rendered) return
    const id = window.setTimeout(() => setRendered(false), EXIT_MS)
    return () => window.clearTimeout(id)
  }, [isOpen, rendered])

  const snapshot = useRef<{ title?: string; description?: ReactNode; children: ReactNode }>({ title, description, children })
  useEffect(() => {
    if (isOpen) snapshot.current = { title, description, children }
  })

  useEffect(() => {
    if (!isOpen) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    // Foco adentro del modal (lectores de pantalla y Tab), salvo que un campo ya lo tenga.
    if (!panelRef.current?.contains(document.activeElement)) panelRef.current?.focus({ preventScroll: true })
    return () => {
      document.removeEventListener('keydown', handleKey)
      document.body.style.overflow = prevOverflow
    }
  }, [isOpen, onClose])

  if (!rendered) return null
  const closing = !isOpen
  // eslint-disable-next-line react-hooks/refs -- al cerrar se muestra lo último que tuvo abierto
  const shown = closing ? snapshot.current : { title, description, children }

  return (
    <div
      data-testid="modal-overlay"
      className={cn('fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4', closing && 'pointer-events-none', containerClassName)}
      onClick={onClose}
    >
      <style>{MODAL_CSS}</style>
      <OverlayBackdrop placement="center" visible={!closing} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={shown.title ? titleId : undefined}
        tabIndex={-1}
        data-closing={closing || undefined}
        className={cn(
          'nb-modal relative z-10 max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-line bg-white p-6 shadow-[0_24px_64px_-16px_rgba(16,24,40,0.3)] outline-none sm:rounded-2xl',
          className,
        )}
        onClick={e => e.stopPropagation()}
      >
        {shown.title && (
          <div className="mb-4 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 id={titleId} className="text-[16px] font-medium tracking-tight text-gray-900">
                {shown.title}
              </h2>
              {shown.description && <div className="mt-1 text-[13px] leading-relaxed text-gray-500">{shown.description}</div>}
            </div>
            {!hideClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar"
                title="Cerrar (Esc)"
                className="-mr-1.5 -mt-0.5 shrink-0 rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900"
              >
                <X size={16} strokeWidth={2} />
              </button>
            )}
          </div>
        )}
        {shown.children}
      </div>
    </div>
  )
}
