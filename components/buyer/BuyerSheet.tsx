'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { BUYER_COLORS, BUYER_FONT } from '@/lib/buyerUi'
import { cn } from '@/lib/utils'

interface BuyerSheetProps {
  open: boolean
  onClose: () => void
  title: string
  /** Nombre para lectores de pantalla. */
  label: string
  children: ReactNode
}

/** Hoja del comprador. Mobile: se desliza desde abajo. Desde md: modal centrado. */
export function BuyerSheet({ open, onClose, title, label, children }: BuyerSheetProps) {
  const closeRef = useRef<HTMLButtonElement>(null)

  // Al abrir, el foco entra al selector; al cerrar, vuelve a donde estaba.
  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    closeRef.current?.focus({ preventScroll: true })
    return () => previous?.focus?.({ preventScroll: true })
  }, [open])

  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [open])

  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [open, onClose])

  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] transition-opacity duration-300"
        style={{ opacity: open ? 1 : 0, pointerEvents: open ? 'auto' : 'none' }}
        onClick={onClose}
        aria-hidden
      />

      {/* Mobile: hoja desde abajo. Desde md: modal centrado. Cerrado queda `inert`: fuera del tabulador y de lectores. */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        inert={!open}
        className={cn(
          'fixed inset-x-0 bottom-0 z-50 flex max-h-[80dvh] flex-col rounded-t-[28px] bg-white shadow-2xl',
          'transition-[translate,opacity] duration-300 ease-out motion-reduce:transition-none',
          'md:inset-0 md:m-auto md:h-fit md:w-full md:max-w-md md:rounded-[28px]',
          open ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-full opacity-0 md:translate-y-4',
        )}
        style={{ fontFamily: BUYER_FONT }}
      >
        {/* Handle */}
        <div className="flex flex-shrink-0 justify-center pb-1 pt-3 md:hidden">
          <div className="h-1 w-10 rounded-full bg-black/10" />
        </div>

        {/* Header */}
        <div className="flex flex-shrink-0 items-center justify-between px-5 pb-3 pt-2 md:pt-5">
          <span className="text-[18px] font-medium" style={{ color: BUYER_COLORS.text, letterSpacing: '-0.02em' }}>
            {title}
          </span>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="-mr-1.5 flex h-11 w-11 items-center justify-center rounded-full transition-colors"
            style={{ background: BUYER_COLORS.subtleFill }}
            aria-label="Cerrar"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
              <path d="M2 2l10 10M12 2L2 12" stroke={BUYER_COLORS.text} strokeWidth="1.75" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {/* Contenido */}
        <div className="overflow-y-auto overscroll-contain pb-[max(1.5rem,env(safe-area-inset-bottom))] md:pb-4">
          {children}
        </div>
      </div>
    </>
  )
}
