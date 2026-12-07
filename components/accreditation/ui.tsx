'use client'

import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Loader2 } from 'lucide-react'

import { cn } from '@/lib/utils'

/** Piezas chicas del panel de acreditaciones (mismo lenguaje visual que el resto del panel). */

export const inputClass =
  'w-full min-w-0 rounded-xl border border-black/10 bg-white px-3.5 py-2.5 text-[14px] text-[#0A0A0F] outline-none transition-[border-color,box-shadow] placeholder:text-[#A8A8B3] hover:border-black/20 focus:border-[#0A0A0F] focus:ring-4 focus:ring-black/5 disabled:bg-gray-50 disabled:text-gray-500'

export function FieldLabel({ htmlFor, children, optional }: { htmlFor?: string; children: ReactNode; optional?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-[13px] font-medium text-[#2A2A33]">
      {children}
      {optional && <span className="ml-1 font-normal text-[#9A9AA8]">(opcional)</span>}
    </label>
  )
}

export function Hint({ children }: { children: ReactNode }) {
  return <p className="mt-1.5 text-[12px] text-[#8A8A96]">{children}</p>
}

export function Panel({ title, description, children, actions }: { title: string; description?: ReactNode; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="rounded-2xl border border-black/[0.07] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] sm:p-6">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight text-[#0A0A0F]">{title}</h2>
          {description && <p className="mt-0.5 text-[13px] text-[#8A8A96]">{description}</p>}
        </div>
        {actions}
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  )
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger' | 'ghost'; loading?: boolean }

export function Btn({ variant = 'primary', loading, disabled, className, children, ...props }: BtnProps) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-[13px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        variant === 'primary' && 'bg-[#0A0A0F] text-white hover:bg-black',
        variant === 'secondary' && 'border border-black/10 bg-white text-[#0A0A0F] hover:bg-gray-50',
        variant === 'danger' && 'border border-red-200 bg-white text-red-600 hover:bg-red-50',
        variant === 'ghost' && 'text-[#55555F] hover:bg-gray-100',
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
      className={cn(
        'relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition-colors disabled:opacity-50',
        checked ? 'bg-[#0A0A0F]' : 'bg-gray-300',
      )}
    >
      <span className={cn('inline-block size-5 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-[18px]' : 'translate-x-0.5')} />
    </button>
  )
}

export function ErrorNote({ children }: { children: ReactNode }) {
  if (!children) return null
  return <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-700">{children}</p>
}

export function StatusPill({ accepting, status }: { accepting: boolean; status: string }) {
  const closed = !accepting || !['draft', 'active'].includes(status)
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold',
        closed ? 'bg-gray-100 text-gray-600' : 'bg-green-50 text-green-700',
      )}
    >
      <span className={cn('size-1.5 rounded-full', closed ? 'bg-gray-400' : 'bg-green-500')} aria-hidden />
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
