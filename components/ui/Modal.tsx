'use client'

import { useEffect } from 'react'
import { OverlayBackdrop } from '@/components/ui/OverlayBackdrop'
import { cn } from '@/lib/utils'

interface ModalProps {
  isOpen: boolean
  onClose: () => void
  title?: string
  className?: string
  /** Capa por encima de otros overlays (ej. drawer z-50). */
  containerClassName?: string
  children: React.ReactNode
}

export function Modal({ isOpen, onClose, title, className, containerClassName, children }: ModalProps) {
  useEffect(() => {
    if (!isOpen) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <div
      data-testid="modal-overlay"
      className={cn(
        'fixed inset-0 z-50 flex items-end justify-center sm:items-center',
        containerClassName,
      )}
      onClick={onClose}
    >
      <OverlayBackdrop placement="center" />
      <div
        className={cn(
          'relative z-10 w-full max-w-md rounded-t-2xl border border-line bg-white p-6 shadow-[0_24px_64px_-16px_rgba(16,24,40,0.3)] sm:rounded-2xl',
          className
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {title && (
          <h2 className="mb-4 text-lg font-medium text-gray-900">{title}</h2>
        )}
        {children}
      </div>
    </div>
  )
}
