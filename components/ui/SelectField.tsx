'use client'

import { Check, ChevronDown } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { cn } from '@/lib/utils'

export type SelectOption = { value: string; label: string; hint?: string }

/**
 * Select del panel (reemplaza al `<select>` del navegador): botón con el estilo de los campos y una lista
 * propia. La lista se dibuja por encima de todo, así no la recorta un panel lateral ni un modal.
 * Teclado: ↑/↓ recorren, Enter elige, Esc cierra.
 */
export function SelectField({
  id,
  value,
  onChange,
  options,
  placeholder = 'Elegir…',
  invalid,
  disabled,
  ariaLabel,
  size = 'md',
  className,
}: {
  id?: string
  value: string
  onChange: (v: string) => void
  options: SelectOption[]
  placeholder?: string
  invalid?: boolean
  disabled?: boolean
  ariaLabel?: string
  size?: 'md' | 'sm'
  className?: string
}) {
  const listId = useId()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [pos, setPos] = useState<{ top: number; left: number; width: number; maxHeight: number } | null>(null)
  const current = options.find(o => o.value === value)

  const openList = () => {
    if (disabled || !triggerRef.current) return
    const r = triggerRef.current.getBoundingClientRect()
    const wanted = Math.min(280, options.length * 36 + 8)
    const below = window.innerHeight - r.bottom - 12
    const top = below >= wanted || below >= r.top ? r.bottom + 6 : r.top - 6 - Math.min(wanted, r.top - 12)
    setPos({ top, left: r.left, width: Math.max(r.width, 180), maxHeight: Math.max(120, Math.min(wanted, Math.max(below, r.top - 12))) })
    setActive(Math.max(0, options.findIndex(o => o.value === value)))
    setOpen(true)
  }

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node
      if (!triggerRef.current?.contains(t) && !listRef.current?.contains(t)) setOpen(false)
    }
    const onScroll = (e: Event) => {
      if (!listRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', () => setOpen(false), { once: true })
    return () => {
      document.removeEventListener('mousedown', onDown)
      window.removeEventListener('scroll', onScroll, true)
    }
  }, [open])

  useEffect(() => {
    if (open) listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView?.({ block: 'nearest' })
  }, [open, active])

  const choose = (v: string) => {
    onChange(v)
    setOpen(false)
    triggerRef.current?.focus()
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && open) {
      // Esc cierra solo la lista, no el panel o modal donde está.
      e.stopPropagation()
      e.preventDefault()
      setOpen(false)
      return
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!open) return openList()
      setActive(a => (a + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length)
      return
    }
    if ((e.key === 'Enter' || e.key === ' ') && open) {
      e.preventDefault()
      if (options[active]) choose(options[active].value)
    }
  }

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKeyDown}
        className={cn(
          'flex w-full min-w-0 items-center justify-between gap-2 rounded-xl border bg-white text-left outline-none transition-[border-color,box-shadow] disabled:cursor-not-allowed disabled:bg-gray-50 disabled:opacity-60',
          size === 'sm' ? 'h-8 px-2.5 text-[12px]' : 'h-10 px-3 text-[13px]',
          invalid ? 'border-red-300' : open ? 'border-gray-900 ring-4 ring-gray-900/5' : 'border-gray-200 hover:border-gray-300',
          className,
        )}
      >
        <span className={cn('truncate', current ? 'text-gray-900' : 'text-gray-400')}>{current?.label ?? placeholder}</span>
        <ChevronDown
          size={14}
          strokeWidth={2}
          className={cn('shrink-0 text-gray-400 transition-transform duration-150', open && 'rotate-180')}
          aria-hidden
        />
      </button>
      {open &&
        pos &&
        createPortal(
          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            aria-label={ariaLabel}
            onKeyDown={onKeyDown}
            style={{ top: pos.top, left: pos.left, minWidth: pos.width, maxHeight: pos.maxHeight }}
            className="nb-select-list fixed z-[1000] overflow-y-auto rounded-xl border border-gray-200 bg-white p-1 shadow-[0_12px_32px_-8px_rgba(16,24,40,0.2)]"
          >
            <style>{'@keyframes nb-select-in { from { opacity: 0; transform: translateY(-4px) } to { opacity: 1; transform: none } } .nb-select-list { animation: nb-select-in 140ms cubic-bezier(0.16,1,0.3,1) }'}</style>
            {options.map((o, i) => {
              const selected = o.value === value
              return (
                <li
                  key={o.value || `opt-${i}`}
                  role="option"
                  aria-selected={selected}
                  data-index={i}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={e => e.preventDefault()}
                  onClick={() => choose(o.value)}
                  className={cn(
                    'flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-[13px]',
                    i === active ? 'bg-gray-100 text-gray-900' : 'text-gray-700',
                  )}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{o.label}</span>
                    {o.hint && <span className="block truncate text-[11.5px] text-gray-400">{o.hint}</span>}
                  </span>
                  {selected && <Check size={14} strokeWidth={2} className="shrink-0 text-gray-900" aria-hidden />}
                </li>
              )
            })}
          </ul>,
          document.body,
        )}
    </>
  )
}
