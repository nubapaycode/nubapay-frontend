'use client'

import { Check, ChevronDown, UserCheck } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { cn } from '@/lib/utils'

/** Elegir qué representantes entraron en lugar de la persona. Cada toque se guarda; queda abierto para elegir varios. */
export function RepresentativesMenu({
  person,
  options,
  selected,
  onChange,
  className,
}: {
  person: string
  options: string[]
  selected: string[]
  onChange: (names: string[]) => void
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    // En la última persona de la pantalla, la lista quedaría abajo del menú del celular.
    listRef.current?.scrollIntoView?.({ block: 'nearest' })
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  // Siempre en el orden de la lista, sin importar en qué orden se tocaron.
  const toggle = (name: string) => onChange(options.filter(o => (o === name ? !selected.includes(o) : selected.includes(o))))

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Representantes que entraron en lugar de ${person}`}
        onClick={() => setOpen(o => !o)}
        className={cn(
          'inline-flex h-11 w-full touch-manipulation items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-2.5 sm:px-3 text-[13px] font-medium active:scale-[0.97]',
          selected.length ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50 hover:text-gray-900',
        )}
      >
        {selected.length === 0 && <UserCheck size={15} className="shrink-0" aria-hidden />}
        Representante
        {selected.length > 0 && <span className="rounded-md bg-white px-1.5 text-[12px] tabular-nums leading-5 text-gray-900">{selected.length}</span>}
        <ChevronDown size={14} className={cn('shrink-0 opacity-60 transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      {open && (
        <div
          ref={listRef}
          className="nb-pop absolute right-0 top-[calc(100%+6px)] z-10 w-[min(300px,calc(100vw-64px))] scroll-mb-28 scroll-mt-40 rounded-2xl border border-gray-200 bg-white p-1.5 shadow-[0_12px_32px_-8px_rgba(16,24,40,0.18)]"
        >
          <p className="px-2.5 pb-1 pt-1.5 text-[12px] text-gray-500">¿Quién entró en su lugar?</p>
          <div role="listbox" aria-label={`Representantes de ${person}`} aria-multiselectable className="max-h-64 overflow-y-auto">
            {options.map(name => {
              const active = selected.includes(name)
              return (
                <button
                  key={name}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => toggle(name)}
                  className={cn(
                    'flex min-h-11 w-full touch-manipulation items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[14px]',
                    active ? 'font-medium text-gray-900' : 'text-gray-700 hover:bg-gray-50',
                  )}
                >
                  <span
                    className={cn(
                      'flex size-5 shrink-0 items-center justify-center rounded-md border',
                      active ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-300 bg-white',
                    )}
                    aria-hidden
                  >
                    {active && <Check size={13} strokeWidth={3} />}
                  </span>
                  <span className="min-w-0 break-words">{name}</span>
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
