'use client'

import { Check, ChevronDown, GitCompareArrows, Search } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'

import { AR_TIME_ZONE, parseApiDate } from '@/lib/dateTime'
import type { CompareOption } from '@/lib/organizerWorkspace'

/** `''` = el evento anterior (por defecto), `none` = sin comparación, o el id de un evento. */
export type CompareChoice = string

function formatEventDate(iso: string | null): string {
  if (!iso) return ''
  const d = parseApiDate(iso)
  if (isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat('es-AR', { timeZone: AR_TIME_ZONE, day: 'numeric', month: 'short', year: 'numeric' }).format(d)
}

/**
 * Elige contra qué evento se compara la vista "Todo el evento". La comparación se alinea por tiempo desde
 * el inicio de cada evento, así que solo aparecen eventos con fecha de inicio.
 */
export function ComparePicker({
  value,
  options,
  defaultId,
  currentName,
  onChange,
}: {
  value: CompareChoice
  options: CompareOption[]
  defaultId: string | null
  /** Nombre del evento con el que se está comparando ahora (lo devuelve el dashboard). */
  currentName: string | null
  onChange: (v: CompareChoice) => void
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)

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
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return needle ? options.filter(o => o.name.toLowerCase().includes(needle)) : options
  }, [options, q])

  const label = value === 'none' ? 'Sin comparar' : currentName ? `vs. ${currentName}` : 'Comparar con…'
  const selectedId = value === 'none' ? null : value || defaultId

  const pick = (v: CompareChoice) => {
    onChange(v)
    setOpen(false)
    setQ('')
  }

  return (
    // En celular ocupa el resto de la fila (base 0) para no saltar a una segunda línea junto al período.
    <div ref={rootRef} className="relative min-w-0 flex-[1_1_0%] sm:flex-none">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Comparar con: ${label}`}
        onClick={() => setOpen(o => !o)}
        className="inline-flex h-9 w-full max-w-full items-center sm:w-auto sm:max-w-[360px] gap-2 rounded-xl border border-gray-200 bg-white px-3 text-[13px] font-medium text-gray-900 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors hover:border-gray-300 hover:bg-gray-50"
      >
        <GitCompareArrows size={15} strokeWidth={1.75} className="shrink-0 text-gray-400" aria-hidden />
        <span className="min-w-0 flex-1 truncate text-left sm:flex-none">{label}</span>
        <ChevronDown
          size={14}
          strokeWidth={2}
          className={`shrink-0 text-gray-400 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          aria-hidden
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Elegir evento para comparar"
          className="nb-pop absolute left-0 top-[calc(100%+6px)] z-30 w-[300px] max-w-[calc(100vw-2rem)] rounded-2xl border border-gray-200 bg-white shadow-[0_12px_32px_-8px_rgba(16,24,40,0.18)]"
        >
          {options.length > 6 && (
            <div className="border-b border-gray-100 p-2">
              <div className="relative">
                <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden />
                <input
                  autoFocus
                  value={q}
                  onChange={e => setQ(e.target.value)}
                  placeholder="Buscar evento"
                  aria-label="Buscar evento"
                  className="w-full rounded-lg border border-gray-200 py-1.5 pl-8 pr-2.5 text-[13px] outline-none focus:border-gray-400"
                />
              </div>
            </div>
          )}
          <ul className="max-h-[320px] overflow-y-auto p-1.5">
            {filtered.map(o => {
              const active = selectedId === o.id
              return (
                <li key={o.id}>
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => pick(o.id === defaultId ? '' : o.id)}
                    className={`flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors ${
                      active ? 'bg-gray-100 text-gray-900' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                    }`}
                  >
                    <Check size={14} strokeWidth={2.25} className={`mt-0.5 shrink-0 ${active ? 'text-gray-900' : 'invisible'}`} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate ${active ? 'font-medium' : ''}`}>{o.name}</span>
                      <span className="block text-[11px] text-gray-400">
                        {formatEventDate(o.starts_at)}
                        {o.id === defaultId ? ' · anterior' : ''}
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
            {filtered.length === 0 && (
              <li className="px-2.5 py-3 text-[12px] text-gray-400">
                {options.length === 0 ? 'No tenés otros eventos con fecha para comparar.' : 'Ningún evento coincide.'}
              </li>
            )}
          </ul>
          <div className="border-t border-gray-100 p-1.5">
            <button
              type="button"
              aria-pressed={value === 'none'}
              onClick={() => pick('none')}
              className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors ${
                value === 'none' ? 'bg-gray-100 font-medium text-gray-900' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
              }`}
            >
              <Check size={14} strokeWidth={2.25} className={value === 'none' ? 'text-gray-900' : 'invisible'} aria-hidden />
              Sin comparar
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
