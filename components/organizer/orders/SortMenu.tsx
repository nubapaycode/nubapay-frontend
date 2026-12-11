'use client'

import { ArrowDownUp, Check, ChevronDown } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { cn } from '@/lib/utils'

/** Selector de orden con el mismo estilo que `FilterMenu`. Abre hacia la izquierda: suele ir al final de la barra. */
export function SortMenu<T extends string>({
  value,
  options,
  onChange,
  label = 'Ordenar',
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (next: T) => void
  label?: string
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const current = options.find(o => o.value === value) ?? options[0]

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    // El foco entra en la opción elegida, así las flechas arrancan desde ahí.
    listRef.current?.querySelector<HTMLButtonElement>('[aria-selected="true"]')?.focus()
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const onListKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const items = Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? [])
    const i = items.indexOf(document.activeElement as HTMLButtonElement)
    const next = items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]
    next?.focus()
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${current?.label ?? ''}`}
        onClick={() => setOpen(o => !o)}
        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 text-[13px] font-medium text-gray-700 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors hover:bg-gray-50 hover:text-gray-900"
      >
        <ArrowDownUp size={14} strokeWidth={1.75} className="text-gray-400" aria-hidden />
        <span className="truncate">{current?.label}</span>
        <ChevronDown size={13} strokeWidth={2} className={cn('text-gray-400 transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      {open && (
        <div
          ref={listRef}
          role="listbox"
          aria-label={label}
          onKeyDown={onListKey}
          className="nb-pop absolute right-0 top-[calc(100%+6px)] z-30 min-w-[200px] origin-top-right rounded-2xl border border-gray-200 bg-white p-1.5 shadow-[0_12px_32px_-8px_rgba(16,24,40,0.18)]"
        >
          <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-medium text-gray-400">{label}</p>
          {options.map(opt => {
            const active = opt.value === value
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  if (!active) onChange(opt.value)
                  setOpen(false)
                }}
                className={cn(
                  'flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-[13px] outline-none transition-colors focus-visible:bg-gray-50',
                  active ? 'bg-gray-100 font-medium text-gray-900' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900',
                )}
              >
                <span className="truncate">{opt.label}</span>
                <Check size={14} strokeWidth={2.25} className={active ? 'text-gray-900' : 'invisible'} aria-hidden />
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
