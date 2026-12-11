'use client'

import { Check, ChevronDown, ChevronUp, Copy, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

import { cn } from '@/lib/utils'

/** Duración de la salida del panel (coincide con `.nb-sheet-exit` / `.nb-fade-out` de motionStyles). */
const SHEET_EXIT_MS = 220

/**
 * Panel lateral de detalle (Clientes y próximas vistas): fondo con blur alrededor del panel,
 * barra con anterior/siguiente y cerrar, y atajos Esc, ↑/↓ y K/J.
 * Necesita `<style>{ORGANIZER_MOTION_CSS}</style>` en la vista que lo usa.
 */
export function DetailSheet({
  label,
  itemKey,
  onClose,
  onPrev,
  onNext,
  prevLabel = 'Anterior',
  nextLabel = 'Siguiente',
  actions,
  children,
}: {
  /** Nombre accesible del diálogo. */
  label: string
  /** Cambia al pasar a otro registro: anima el contenido. */
  itemKey: string
  onClose: () => void
  onPrev?: () => void
  onNext?: () => void
  prevLabel?: string
  nextLabel?: string
  /** Botones extra en la barra superior, a la izquierda de cerrar. */
  actions?: ReactNode
  children: ReactNode
}) {
  const [closing, setClosing] = useState(false)
  const closeTimer = useRef<number | null>(null)
  const requestClose = useCallback(() => {
    if (closeTimer.current !== null) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      onClose()
      return
    }
    setClosing(true)
    closeTimer.current = window.setTimeout(() => {
      closeTimer.current = null
      onClose()
    }, SHEET_EXIT_MS)
  }, [onClose])
  useEffect(
    () => () => {
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current)
    },
    [],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return
      if (e.key === 'Escape') requestClose()
      else if ((e.key === 'ArrowUp' || e.key === 'k') && onPrev) {
        e.preventDefault()
        onPrev()
      } else if ((e.key === 'ArrowDown' || e.key === 'j') && onNext) {
        e.preventDefault()
        onNext()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [requestClose, onPrev, onNext])

  const navBtn =
    'rounded-lg p-1.5 text-gray-400 transition-colors enabled:hover:bg-gray-100 enabled:hover:text-gray-900 disabled:opacity-30'

  return (
    <>
      <button
        type="button"
        aria-label="Cerrar detalle"
        onClick={requestClose}
        className={cn('fixed inset-0 z-[70] cursor-default bg-gray-900/10', closing ? 'nb-fade-out' : 'nb-fade')}
      />
      <div
        aria-hidden
        className={cn(
          'pointer-events-none fixed inset-0 z-[70] backdrop-blur-[3px] [mask-image:linear-gradient(to_top,black_45%,transparent_85%)] md:[mask-image:linear-gradient(to_left,black_440px,transparent_900px)]',
          closing ? 'nb-fade-out' : 'nb-fade',
        )}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={cn(
          closing ? 'nb-sheet-exit' : 'nb-sheet',
          'fixed inset-x-0 bottom-0 z-[71] flex max-h-[92dvh] flex-col overflow-hidden rounded-t-3xl border border-line bg-white shadow-[0_-12px_40px_-12px_rgba(16,24,40,0.25)] md:inset-x-auto md:bottom-3 md:right-3 md:top-3 md:max-h-none md:w-[440px] md:rounded-2xl md:shadow-[-24px_0_64px_-16px_rgba(16,24,40,0.28),0_8px_24px_-8px_rgba(16,24,40,0.12)]',
        )}
      >
        <div className="flex items-center justify-between gap-2 border-b border-gray-100 px-4 py-3">
          <div className="flex items-center gap-1">
            <button type="button" onClick={onPrev} disabled={!onPrev} aria-label={prevLabel} title="Anterior (↑)" className={navBtn}>
              <ChevronUp size={16} strokeWidth={2} />
            </button>
            <button type="button" onClick={onNext} disabled={!onNext} aria-label={nextLabel} title="Siguiente (↓)" className={navBtn}>
              <ChevronDown size={16} strokeWidth={2} />
            </button>
          </div>
          <div className="flex items-center gap-1">
            {actions}
            <button
              type="button"
              onClick={requestClose}
              aria-label="Cerrar"
              title="Cerrar (Esc)"
              className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900"
            >
              <X size={16} strokeWidth={2} />
            </button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div key={itemKey} className="nb-swap">
            {children}
          </div>
        </div>
      </aside>
    </>
  )
}

export function SheetSection({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h3 className="text-[12px] font-medium text-gray-500">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  )
}

/** Fila "etiqueta / valor" con botón para copiar (visible al pasar el mouse en escritorio). */
export function SheetRow({
  label,
  value,
  copyable = false,
  children,
}: {
  label: string
  value: ReactNode
  /** Texto a copiar; si falta no se muestra el botón. */
  copyable?: string | false
  /** Acciones extra a la derecha (ej. abrir WhatsApp). */
  children?: ReactNode
}) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="group flex items-center justify-between gap-2 px-3.5 py-2.5">
      <div className="min-w-0">
        <p className="text-[11px] text-gray-400">{label}</p>
        <div className="break-words text-[13px] text-gray-900">{value}</div>
      </div>
      <div className="flex shrink-0 items-center gap-0.5">
        {children}
        {copyable && (
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(copyable).then(() => {
                setCopied(true)
                window.setTimeout(() => setCopied(false), 1400)
              })
            }}
            aria-label={`Copiar ${label.toLowerCase()}`}
            title="Copiar"
            className="rounded-lg p-1.5 text-gray-300 transition-colors hover:bg-gray-100 hover:text-gray-700 focus-visible:text-gray-700 md:opacity-0 md:transition-[opacity,color,background-color] md:focus-visible:opacity-100 md:group-hover:opacity-100"
          >
            {copied ? <Check size={14} strokeWidth={2} className="text-emerald-600" /> : <Copy size={14} strokeWidth={1.75} />}
          </button>
        )}
      </div>
    </div>
  )
}
