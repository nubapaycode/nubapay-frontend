'use client'

import { Check, ChevronDown, UserCheck } from 'lucide-react'
import { type FormEvent, useEffect, useRef, useState } from 'react'

import { Btn, inputClass } from '@/components/accreditation/ui'
import { foldName } from '@/lib/representatives'
import { cn } from '@/lib/utils'

/** Tope del servidor por persona (`MAX_ENTERED_BY`). */
const MAX_NAMES = 50
const same = (a: string, b: string) => foldName(a) === foldName(b)

/** Elegir qué representantes entraron en lugar de la persona, o escribir uno que no está en la lista.
 * Cada toque se guarda; queda abierto para elegir varios. */
export function RepresentativesMenu({
  person,
  options: listed,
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
  const [draft, setDraft] = useState('')
  // Los escritos acá siguen en la lista aunque se destilden.
  const [typed, setTyped] = useState<string[]>([])
  const options = [...listed, ...typed.filter(t => !listed.some(o => same(o, t)))]
  const rootRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  // En la última persona de la pantalla, la lista quedaría abajo del menú del celular (también al crecer con un nombre nuevo).
  useEffect(() => {
    if (open) listRef.current?.scrollIntoView?.({ block: 'nearest' })
  }, [open, options.length])

  useEffect(() => {
    if (!open) return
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

  const name = draft.replace(/\s+/g, ' ').trim()
  const add = (e: FormEvent) => {
    e.preventDefault()
    if (!name) return
    // Si ya estaba en la lista, se marca ese en vez de repetirlo.
    const known = options.find(o => same(o, name))
    if (!known) setTyped(t => [...t, name])
    const chosen = known ?? name
    if (!selected.includes(chosen)) onChange([...options, ...(known ? [] : [name])].filter(o => o === chosen || selected.includes(o)))
    setDraft('')
  }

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
          {selected.length < MAX_NAMES && (
            <form onSubmit={add} className={cn('flex gap-1.5 p-1', options.length > 0 && 'mt-1 border-t border-gray-100 pt-2')}>
              <input
                value={draft}
                onChange={e => setDraft(e.target.value)}
                maxLength={120}
                placeholder={options.length > 0 ? 'Otro: nombre y apellido' : 'Nombre y apellido'}
                aria-label={`Escribir otro representante de ${person}`}
                autoComplete="off"
                autoCapitalize="words"
                enterKeyHint="done"
                className={cn(inputClass, 'flex-1')}
              />
              <Btn type="submit" disabled={!name} className="h-11 shrink-0 touch-manipulation px-3 sm:h-10">
                Agregar
              </Btn>
            </form>
          )}
        </div>
      )}
    </div>
  )
}
