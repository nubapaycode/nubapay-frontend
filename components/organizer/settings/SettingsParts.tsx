'use client'

import type { ReactNode } from 'react'

import { ORGANIZER_ACCENT_BACKGROUND, organizerAccentFilledButtonStyle } from '@/lib/organizerAccentCss'
import { cn } from '@/lib/utils'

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

/**
 * Barra de guardado: aparece pegada abajo, centrada sobre el contenido, solo cuando hay cambios.
 * Ponerla al final del contenido de la página (no ocupa lugar: alto 0).
 */
export function SaveBar({
  visible,
  message = 'Tenés cambios sin guardar.',
  saving,
  onDiscard,
  onSave,
  saveLabel = 'Guardar cambios',
}: {
  visible: boolean
  message?: string
  saving?: boolean
  onDiscard: () => void
  onSave: () => void
  saveLabel?: string
}) {
  return (
    <div className="sticky bottom-4 z-30 h-0">
      <div
        className={cn(
          'absolute inset-x-0 bottom-0 flex justify-center transition-[opacity,transform] duration-300',
          visible ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-4 opacity-0',
        )}
        style={{ transitionTimingFunction: 'cubic-bezier(0.22,1,0.36,1)' }}
        aria-hidden={!visible}
      >
        <div className="flex w-full max-w-[560px] items-center gap-3 rounded-2xl border border-gray-200 bg-white/95 py-2.5 pl-4 pr-2.5 shadow-[0_12px_40px_-12px_rgba(16,24,40,0.35)] backdrop-blur">
          <span className="flex min-w-0 flex-1 items-center gap-2 text-[13px] text-gray-700">
            <span className="size-1.5 shrink-0 rounded-full bg-amber-400" aria-hidden />
            <span className="truncate">{message}</span>
          </span>
          <button
            type="button"
            onClick={onDiscard}
            disabled={saving}
            tabIndex={visible ? 0 : -1}
            className="h-9 rounded-xl px-3 text-[13px] font-medium text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900 disabled:opacity-50"
          >
            Descartar
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={saving || !visible}
            tabIndex={visible ? 0 : -1}
            style={organizerAccentFilledButtonStyle()}
            className="h-9 rounded-xl px-4 text-[13px] font-medium shadow-[0_1px_2px_rgba(16,24,40,0.08)] transition-[filter,opacity] hover:brightness-95 disabled:opacity-50"
          >
            {saving ? 'Guardando…' : saveLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
