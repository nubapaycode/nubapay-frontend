'use client'

import { AlertTriangle, CircleCheck, RotateCcw, Send, Trash2, Unplug } from 'lucide-react'
import { type ReactNode, useCallback, useRef, useState } from 'react'

import { Modal } from '@/components/ui/Modal'
import { organizerAccentFilledButtonStyle } from '@/lib/organizerAccentCss'
import { cn } from '@/lib/utils'

const ICONS = { delete: Trash2, warning: AlertTriangle, disconnect: Unplug, send: Send, finish: CircleCheck, reopen: RotateCcw } as const

/**
 * Confirmación del panel: ícono, título, explicación y Cancelar / acción. `tone="danger"` (por defecto)
 * pinta la acción en rojo; `primary`, con el color de acento (para acciones que no destruyen nada).
 */
export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  children,
  confirmLabel,
  busyLabel,
  busy = false,
  confirmDisabled = false,
  error,
  tone = 'danger',
  icon = 'delete',
  containerClassName,
}: {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  /** Explicación: qué pasa y si se puede deshacer. */
  children?: ReactNode
  confirmLabel: string
  /** Texto del botón mientras se hace (ej. "Eliminando…"). */
  busyLabel?: string
  busy?: boolean
  /** Deshabilita la acción (falta algo para poder hacerla; explicarlo en el texto). */
  confirmDisabled?: boolean
  error?: string | null
  tone?: 'danger' | 'primary'
  icon?: keyof typeof ICONS
  containerClassName?: string
}) {
  const Icon = ICONS[icon]
  const close = () => {
    if (!busy) onClose()
  }
  return (
    <Modal isOpen={isOpen} onClose={close} containerClassName={containerClassName} className="max-w-[400px] p-5">
      <div className="flex gap-3.5">
        <span
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-xl',
            tone === 'danger' ? 'bg-red-50 text-red-600' : 'bg-gray-100 text-gray-700',
          )}
          aria-hidden
        >
          <Icon size={17} strokeWidth={1.75} />
        </span>
        <div className="min-w-0 pt-0.5">
          <h2 className="text-[15px] font-medium tracking-tight text-gray-900">{title}</h2>
          {children && <div className="mt-1 text-[13px] leading-relaxed text-gray-500">{children}</div>}
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12.5px] text-red-700">
          {error}
        </p>
      )}
      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={close}
          disabled={busy}
          className="h-10 rounded-xl border border-gray-200 bg-white px-4 text-[13px] font-medium text-gray-700 transition-colors hover:bg-gray-50 hover:text-gray-900 disabled:opacity-50"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy || confirmDisabled}
          autoFocus
          style={tone === 'primary' ? organizerAccentFilledButtonStyle() : undefined}
          className={cn(
            'h-10 rounded-xl px-4 text-[13px] font-medium shadow-[0_1px_2px_rgba(16,24,40,0.08)] transition-[background-color,filter] disabled:opacity-60',
            tone === 'danger' ? 'bg-red-600 text-white hover:bg-red-700' : 'hover:brightness-95',
          )}
        >
          {busy && busyLabel ? busyLabel : confirmLabel}
        </button>
      </div>
    </Modal>
  )
}

type ConfirmOptions = { title: string; body?: ReactNode; confirmLabel?: string; danger?: boolean }

/**
 * Confirmación dentro del panel con la misma forma que `window.confirm`: `await confirm({...})` devuelve
 * `true` si la persona confirma. `dialog` se renderiza una vez en el componente.
 */
export function useConfirm(): [(o: ConfirmOptions) => Promise<boolean>, ReactNode] {
  const [opts, setOpts] = useState<ConfirmOptions | null>(null)
  const resolver = useRef<((v: boolean) => void) | null>(null)
  const confirm = useCallback((o: ConfirmOptions) => {
    setOpts(o)
    return new Promise<boolean>(resolve => {
      resolver.current = resolve
    })
  }, [])
  const close = (v: boolean) => {
    resolver.current?.(v)
    resolver.current = null
    setOpts(null)
  }
  const dialog = (
    <ConfirmDialog
      isOpen={opts !== null}
      onClose={() => close(false)}
      onConfirm={() => close(true)}
      title={opts?.title ?? ''}
      confirmLabel={opts?.confirmLabel ?? 'Confirmar'}
      tone={opts?.danger === false ? 'primary' : 'danger'}
      icon={opts?.danger === false ? 'warning' : 'delete'}
    >
      {opts?.body}
    </ConfirmDialog>
  )
  return [confirm, dialog]
}
