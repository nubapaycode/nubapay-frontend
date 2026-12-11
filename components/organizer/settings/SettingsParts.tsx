'use client'

import type { ReactNode } from 'react'

import { ORGANIZER_ACCENT_BACKGROUND } from '@/lib/organizerAccentCss'

/*
 * Piezas de las pantallas de ajustes (Configuración › General y Tienda):
 * secciones con el título a la izquierda y la tarjeta a la derecha, filas con interruptor.
 */

export function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean
  onChange: () => void
  label: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      disabled={disabled}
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

/** Sección de ajustes: título y explicación a la izquierda, la tarjeta con los campos a la derecha. */
export function SettingsSection({
  icon,
  title,
  description,
  children,
}: {
  icon: ReactNode
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <section className="nb-rise grid gap-4 border-t border-gray-100 py-8 first:border-t-0 first:pt-0 md:grid-cols-[240px_minmax(0,1fr)] md:gap-10">
      <header className="flex gap-3 md:block">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-600 md:mb-3" aria-hidden>
          {icon}
        </span>
        <div>
          <h2 className="text-[14px] font-medium text-gray-900">{title}</h2>
          <p className="mt-1 text-[12.5px] leading-relaxed text-gray-500">{description}</p>
        </div>
      </header>
      <div className="min-w-0 rounded-2xl border border-line bg-white p-5 shadow-card">{children}</div>
    </section>
  )
}

/** Fila con un interruptor: título, explicación y, si está prendido, contenido extra debajo. */
export function SwitchRow({
  title,
  description,
  checked,
  onChange,
  disabled,
  children,
}: {
  title: string
  description: ReactNode
  checked: boolean
  onChange: () => void
  disabled?: boolean
  children?: ReactNode
}) {
  return (
    <div className="py-4 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[13.5px] font-medium text-gray-900">{title}</p>
          <p className="mt-0.5 text-[12.5px] leading-relaxed text-gray-500">{description}</p>
        </div>
        <Switch checked={checked} onChange={onChange} label={title} disabled={disabled} />
      </div>
      {checked && children && <div className="nb-fade mt-4">{children}</div>}
    </div>
  )
}
