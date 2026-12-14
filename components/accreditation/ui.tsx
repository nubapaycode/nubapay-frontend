'use client'

import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Loader2 } from 'lucide-react'

import { ORGANIZER_ACCENT_BACKGROUND, organizerAccentFilledButtonStyle } from '@/lib/organizerAccentCss'
import { cn } from '@/lib/utils'

/** Piezas chicas del panel de acreditaciones (mismo lenguaje visual que el resto del panel). */

export const inputClass =
  'h-11 w-full min-w-0 rounded-xl border border-gray-200 bg-white px-3 text-[16px] sm:h-10 sm:text-[13px] text-gray-900 outline-none transition-[border-color,box-shadow] placeholder:text-gray-300 hover:border-gray-300 focus:border-gray-900 focus:ring-4 focus:ring-gray-900/5 disabled:bg-gray-50 disabled:text-gray-500'

export function FieldLabel({ htmlFor, children, optional }: { htmlFor?: string; children: ReactNode; optional?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-[12px] font-medium text-gray-700">
      {children}
      {optional && <span className="ml-1 font-normal text-gray-400">· opcional</span>}
    </label>
  )
}

export function Hint({ children }: { children: ReactNode }) {
  return <p className="mt-1.5 text-[11.5px] text-gray-400">{children}</p>
}

/**
 * Bloque de contenido. `card` (por defecto): tarjeta con su título arriba. `section`: como en Configuración del
 * panel, título y explicación a la izquierda y el contenido en una tarjeta a la derecha.
 */
export function Panel({
  title,
  description,
  children,
  actions,
  variant = 'card',
}: {
  title: string
  description?: ReactNode
  children: ReactNode
  actions?: ReactNode
  variant?: 'card' | 'section'
}) {
  if (variant === 'section') {
    return (
      <section className="nb-rise grid gap-4 border-t border-gray-100 py-8 first:border-t-0 first:pt-0 md:grid-cols-[240px_minmax(0,1fr)] md:gap-10">
        <header className="flex items-start justify-between gap-3 md:block">
          <div>
            <h2 className="text-[14px] font-medium text-gray-900">{title}</h2>
            {description && <p className="mt-1 text-[12.5px] leading-relaxed text-gray-500">{description}</p>}
          </div>
          {actions && <div className="shrink-0 md:mt-3">{actions}</div>}
        </header>
        <div className="min-w-0 space-y-4 rounded-2xl border border-line bg-white p-5 shadow-card">{children}</div>
      </section>
    )
  }
  return (
    <section className="nb-rise rounded-2xl border border-line bg-white p-5 shadow-card">
      <header className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[14px] font-medium text-gray-900">{title}</h2>
          {description && <p className="mt-0.5 text-[12.5px] leading-relaxed text-gray-500">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </header>
      <div className="space-y-4">{children}</div>
    </section>
  )
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger' | 'ghost'; loading?: boolean }

export function Btn({ variant = 'primary', loading, disabled, className, style, children, ...props }: BtnProps) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      style={variant === 'primary' ? { ...organizerAccentFilledButtonStyle(), ...style } : style}
      className={cn(
        'inline-flex h-9 items-center justify-center gap-1.5 rounded-xl px-3.5 text-[13px] font-medium transition-[background-color,color,filter] disabled:cursor-not-allowed disabled:opacity-50',
        variant === 'primary' && 'shadow-[0_1px_2px_rgba(16,24,40,0.08)] hover:brightness-95',
        variant === 'secondary' && 'border border-gray-200 bg-white text-gray-700 shadow-[0_1px_2px_rgba(16,24,40,0.04)] hover:bg-gray-50 hover:text-gray-900',
        variant === 'danger' && 'border border-red-200 bg-white text-red-600 hover:bg-red-50',
        variant === 'ghost' && 'text-gray-500 hover:bg-gray-100 hover:text-gray-900',
        className,
      )}
      {...props}
    >
      {loading && <Loader2 size={14} className="animate-spin" aria-hidden />}
      {children}
    </button>
  )
}

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="relative h-[22px] w-10 shrink-0 rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-900/20 disabled:cursor-not-allowed disabled:opacity-60"
      style={{ background: checked ? ORGANIZER_ACCENT_BACKGROUND : '#E5E7EB' }}
    >
      <span
        className="absolute top-[3px] size-4 rounded-full bg-white shadow-md ring-1 ring-black/10 transition-[left] duration-200 ease-out"
        style={{ left: checked ? 21 : 3 }}
      />
    </button>
  )
}

export function ErrorNote({ children }: { children: ReactNode }) {
  if (!children) return null
  return (
    <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12.5px] text-red-700">
      {children}
    </p>
  )
}

export function StatusPill({ accepting, status }: { accepting: boolean; status: string }) {
  const closed = !accepting || !['draft', 'active'].includes(status)
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium',
        closed ? 'bg-gray-100 text-gray-600' : 'bg-emerald-50 text-emerald-800',
      )}
    >
      <span className={cn('size-1.5 rounded-full', closed ? 'bg-gray-400' : 'bg-emerald-500')} aria-hidden />
      {closed ? 'Registro cerrado' : 'Registro abierto'}
    </span>
  )
}

export function formatDate(iso: string | null, withTime = true): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (isNaN(d.getTime())) return ''
  const midnight = d.getHours() === 0 && d.getMinutes() === 0
  return new Intl.DateTimeFormat('es-AR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(withTime && !midnight ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(d)
}

/** `2026-12-20T20:00:00` → valor de `<input type="datetime-local">`. */
export function toLocalInput(iso: string | null): string {
  return iso ? iso.slice(0, 16) : ''
}

export function publicUrl(slug: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  return `${origin}/acreditacion/${slug}`
}

/** Confirmación dentro del panel (en lugar de `window.confirm`); vive en `components/ui/ConfirmDialog`. */
export { useConfirm } from '@/components/ui/ConfirmDialog'
