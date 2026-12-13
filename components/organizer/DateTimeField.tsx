'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { ORGANIZER_ACCENT_BACKGROUND, ORGANIZER_ACCENT_FOREGROUND, organizerAccentFilledButtonStyle } from '@/lib/organizerAccentCss'

const MONTH_NAMES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre']
const DAY_NAMES = ['Lu','Ma','Mi','Ju','Vi','Sa','Do']

/** Fecha y hora con calendario propio. El valor es como el de un input datetime-local ("2026-12-01T20:00") o "". */
export function DateTimeField({
  value,
  onChange,
  disabled,
  placeholder = 'Sin fecha',
  mode = 'datetime',
  size = 'md',
  ariaLabel,
  id,
}: {
  /** `datetime`: "YYYY-MM-DDTHH:mm" (como datetime-local). `date`: "YYYY-MM-DD" (como un input date). */
  value: string
  onChange: (v: string) => void
  disabled?: boolean
  placeholder?: string
  /** `date` oculta la hora: tocar un día ya lo elige. */
  mode?: 'datetime' | 'date'
  /** `sm`: botón bajo para usar dentro de una fila (ej. "Vence"). */
  size?: 'md' | 'sm'
  ariaLabel?: string
  /** Para asociarlo con un `<label htmlFor>`. */
  id?: string
}) {
  const dateOnly = mode === 'date'
  // "2026-12-20" sin hora se leería como UTC (un día antes en Argentina): se le agrega la medianoche local.
  const parse = (v: string) => (v ? new Date(dateOnly && v.length === 10 ? `${v}T00:00` : v) : null)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [popoverPos, setPopoverPos] = useState<{ top: number; left: number; width: number } | null>(null)
  const today = new Date()

  const parsed = parse(value)
  const valid = parsed && !Number.isNaN(parsed.getTime()) ? parsed : null

  const [viewYear, setViewYear] = useState(valid?.getFullYear() ?? today.getFullYear())
  const [viewMonth, setViewMonth] = useState(valid?.getMonth() ?? today.getMonth())
  const [selYear, setSelYear] = useState<number | null>(valid?.getFullYear() ?? null)
  const [selMonth, setSelMonth] = useState<number | null>(valid?.getMonth() ?? null)
  const [selDay, setSelDay] = useState<number | null>(valid?.getDate() ?? null)
  const [selHour, setSelHour] = useState(valid ? String(valid.getHours()).padStart(2, '0') : '00')
  const [selMin, setSelMin] = useState(valid ? String(valid.getMinutes()).padStart(2, '0') : '00')

  const formatted = valid
    ? valid.toLocaleString('es-AR', dateOnly ? { day: '2-digit', month: 'short', year: 'numeric' } : { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : null

  const openPicker = () => {
    if (disabled) return
    const v = parse(value)
    const pv = v && !Number.isNaN(v.getTime()) ? v : null
    setViewYear(pv?.getFullYear() ?? today.getFullYear())
    setViewMonth(pv?.getMonth() ?? today.getMonth())
    setSelYear(pv?.getFullYear() ?? null)
    setSelMonth(pv?.getMonth() ?? null)
    setSelDay(pv?.getDate() ?? null)
    setSelHour(pv ? String(pv.getHours()).padStart(2, '0') : '00')
    setSelMin(pv ? String(pv.getMinutes()).padStart(2, '0') : '00')
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect()
      const popoverWidth = 272
      // Alto real del calendario con la hora y los botones: abajo si entra, si no arriba, y siempre dentro de la pantalla.
      const popoverHeight = dateOnly ? 360 : 480
      const spaceBelow = window.innerHeight - rect.bottom
      const fitsAbove = rect.top >= popoverHeight + 12
      const preferred = spaceBelow >= popoverHeight + 12 || !fitsAbove ? rect.bottom + 6 : rect.top - 6 - popoverHeight
      const top = Math.max(8, Math.min(preferred, window.innerHeight - popoverHeight - 8))
      const left = Math.min(rect.left, window.innerWidth - popoverWidth - 8)
      setPopoverPos({ top, left, width: popoverWidth })
    }
    setOpen(true)
  }

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node
      if (!wrapperRef.current?.contains(t) && !popoverRef.current?.contains(t)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])

  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1) }
    else setViewMonth(m => m - 1)
  }
  const nextMonth = () => {
    if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1) }
    else setViewMonth(m => m + 1)
  }

  // Build calendar grid (Mon-first)
  const firstDow = new Date(viewYear, viewMonth, 1).getDay()
  const offset = (firstDow + 6) % 7
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
  const cells: (number | null)[] = [
    ...Array(offset).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ]
  while (cells.length % 7 !== 0) cells.push(null)

  const dateOf = (y: number, mo: number, d: number) => `${y}-${String(mo + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`

  const handleDayClick = (day: number) => {
    setSelYear(viewYear); setSelMonth(viewMonth); setSelDay(day)
    if (dateOnly) {
      onChange(dateOf(viewYear, viewMonth, day))
      setOpen(false)
    }
  }

  const handleConfirm = () => {
    if (selYear === null || selMonth === null || selDay === null) return
    const h = Math.min(23, Math.max(0, Number(selHour) || 0))
    const m = Math.min(59, Math.max(0, Number(selMin) || 0))
    const dateStr = dateOf(selYear, selMonth, selDay)
    onChange(`${dateStr}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`)
    setOpen(false)
  }

  const isSelected = (day: number) => selDay === day && selMonth === viewMonth && selYear === viewYear
  const isToday = (day: number) => day === today.getDate() && viewMonth === today.getMonth() && viewYear === today.getFullYear()

  return (
    <div ref={wrapperRef} style={{ position: 'relative', width: '100%' }}>
      {/* Trigger */}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        onClick={openPicker}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        style={{
          width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: size === 'sm' ? '6px' : '10px',
          height: size === 'sm' ? '32px' : '40px', borderRadius: size === 'sm' ? '10px' : '12px', border: `1px solid ${open ? '#111827' : '#E5E7EB'}`,
          background: '#FFFFFF', padding: size === 'sm' ? '0 10px' : '0 12px', fontSize: size === 'sm' ? '12px' : '13px',
          color: formatted ? '#111827' : '#D1D5DB',
          cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.6 : 1,
          boxSizing: 'border-box', textAlign: 'left', outline: 'none',
          boxShadow: open ? '0 0 0 3px rgba(0,0,0,0.06)' : 'none',
          transition: 'border-color 0.15s, box-shadow 0.15s',
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
          {formatted ?? placeholder}
        </span>
        <span style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
          {value && !disabled && (
            <span
              role="button"
              aria-label="Quitar fecha"
              style={{ cursor: 'pointer', color: '#C8C8D0', display: 'flex', alignItems: 'center', padding: '2px', borderRadius: '4px' }}
              onPointerDown={e => { e.stopPropagation(); onChange(''); setOpen(false) }}
            >
              <svg width="11" height="11" viewBox="0 0 12 12" fill="none"><path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg>
            </span>
          )}
          <svg width="13" height="13" viewBox="0 0 14 14" fill="none" style={{ color: open ? '#0A0A0F' : '#9A9AA8', transition: 'color 0.15s' }}>
            <rect x="1.5" y="2.5" width="11" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.3"/>
            <path d="M4.5 1v3M9.5 1v3M1.5 6h11" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
          </svg>
        </span>
      </button>

      {/* Popover en un portal: dentro de un panel con transform (drawers) un `fixed` se ubica respecto del panel. */}
      {open && popoverPos && createPortal(
        <div
          ref={popoverRef}
          // Esc cierra solo el calendario, no el panel donde está.
          onKeyDown={e => {
            if (e.key === 'Escape') {
              e.stopPropagation()
              setOpen(false)
            }
          }}
          style={{
            position: 'fixed',
            top: popoverPos.top,
            left: popoverPos.left,
            width: popoverPos.width,
            zIndex: 1000,
            background: '#FFFFFF', border: '1px solid rgba(0,0,0,0.1)', borderRadius: '16px',
            boxShadow: '0 12px 32px rgba(0,0,0,0.14)', padding: '16px',
            animation: 'nb-select-pop 0.15s cubic-bezier(0.16,1,0.3,1)',
            fontFamily: "var(--font-geist-sans), sans-serif",
          }}
        >
          <style>{'@keyframes nb-select-pop { from { opacity: 0; transform: translateY(-4px) } to { opacity: 1; transform: none } }'}</style>
          {/* Month navigation */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <button type="button" onClick={prevMonth} style={{ width: '28px', height: '28px', borderRadius: '8px', border: 'none', background: '#F5F5F7', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6B7280' }}>
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M7.5 2L3.5 6l4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </button>
            <span style={{ fontSize: '13px', fontWeight: 500, color: '#0A0A0F', letterSpacing: '-0.01em' }}>
              {MONTH_NAMES[viewMonth]} {viewYear}
            </span>
            <button type="button" onClick={nextMonth} style={{ width: '28px', height: '28px', borderRadius: '8px', border: 'none', background: '#F5F5F7', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6B7280' }}>
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M4.5 2l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </button>
          </div>

          {/* Day names */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', marginBottom: '4px' }}>
            {DAY_NAMES.map(d => (
              <div key={d} style={{ textAlign: 'center', fontSize: '10px', fontWeight: 500, color: '#C8C8D0', padding: '4px 0', letterSpacing: '0.02em' }}>{d}</div>
            ))}
          </div>

          {/* Day cells */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '2px' }}>
            {cells.map((day, i) => {
              if (!day) return <div key={`e-${i}`} />
              const sel = isSelected(day)
              const tod = isToday(day)
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => handleDayClick(day)}
                  style={{
                    width: '100%', aspectRatio: '1', borderRadius: '8px', border: 'none',
                    background: sel ? ORGANIZER_ACCENT_BACKGROUND : 'transparent',
                    color: sel ? ORGANIZER_ACCENT_FOREGROUND : tod ? '#0A0A0F' : '#374151',
                    fontSize: '12px', fontWeight: sel || tod ? 500 : 400,
                    cursor: 'pointer',
                    outline: tod && !sel ? `1.5px solid rgba(0,0,0,0.15)` : 'none',
                    transition: 'background 0.1s',
                  }}
                  onMouseEnter={e => { if (!sel) e.currentTarget.style.background = '#F5F5F7' }}
                  onMouseLeave={e => { if (!sel) e.currentTarget.style.background = 'transparent' }}
                >
                  {day}
                </button>
              )
            })}
          </div>

          {/* Time */}
          {!dateOnly && (
          <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid rgba(0,0,0,0.06)' }}>
            <p style={{ fontSize: '11px', fontWeight: 500, color: '#9A9AA8', margin: '0 0 8px 0' }}>Hora</p>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
              {/* Horas */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                <button type="button" onClick={() => setSelHour(h => String((Number(h) + 1) % 24).padStart(2, '0'))} style={{ width: '32px', height: '28px', border: 'none', background: '#F5F5F7', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6B7280' }}>
                  <svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M2 6.5L5 3.5L8 6.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                </button>
                <input
                  type="text"
                  value={selHour}
                  onChange={e => {
                    const v = e.target.value.replace(/\D/g, '').slice(0, 2)
                    setSelHour(v)
                  }}
                  onBlur={e => setSelHour(String(Math.min(23, Math.max(0, Number(e.target.value) || 0))).padStart(2, '0'))}
                  style={{ width: '44px', borderRadius: '10px', border: '1px solid rgba(0,0,0,0.1)', background: '#FAFAFA', padding: '8px 4px', fontSize: '18px', fontWeight: 500, color: '#0A0A0F', textAlign: 'center', outline: 'none', letterSpacing: '0.02em' }}
                />
                <button type="button" onClick={() => setSelHour(h => String((Number(h) + 23) % 24).padStart(2, '0'))} style={{ width: '32px', height: '28px', border: 'none', background: '#F5F5F7', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6B7280' }}>
                  <svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M2 3.5L5 6.5L8 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                </button>
              </div>

              <span style={{ fontSize: '22px', fontWeight: 500, color: '#C8C8D0', lineHeight: 1, marginTop: '-2px' }}>:</span>

              {/* Minutos */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                <button type="button" onClick={() => setSelMin(m => String((Number(m) + 5) % 60).padStart(2, '0'))} style={{ width: '32px', height: '28px', border: 'none', background: '#F5F5F7', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6B7280' }}>
                  <svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M2 6.5L5 3.5L8 6.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                </button>
                <input
                  type="text"
                  value={selMin}
                  onChange={e => {
                    const v = e.target.value.replace(/\D/g, '').slice(0, 2)
                    setSelMin(v)
                  }}
                  onBlur={e => setSelMin(String(Math.min(59, Math.max(0, Number(e.target.value) || 0))).padStart(2, '0'))}
                  style={{ width: '44px', borderRadius: '10px', border: '1px solid rgba(0,0,0,0.1)', background: '#FAFAFA', padding: '8px 4px', fontSize: '18px', fontWeight: 500, color: '#0A0A0F', textAlign: 'center', outline: 'none', letterSpacing: '0.02em' }}
                />
                <button type="button" onClick={() => setSelMin(m => String((Number(m) + 55) % 60).padStart(2, '0'))} style={{ width: '32px', height: '28px', border: 'none', background: '#F5F5F7', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6B7280' }}>
                  <svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M2 3.5L5 6.5L8 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                </button>
              </div>
            </div>
          </div>
          )}

          {/* Actions */}
          <div style={{ marginTop: '12px', display: 'flex', gap: '6px' }}>
            <button
              type="button"
              onClick={() => { onChange(''); setOpen(false) }}
              style={{ flex: 1, height: '34px', borderRadius: '10px', border: '1px solid #E5E7EB', background: '#FFFFFF', color: '#374151', fontSize: '12.5px', fontWeight: 500, padding: '0 12px', cursor: 'pointer' }}
            >
              Limpiar
            </button>
            {!dateOnly && (
              <button
                type="button"
                onClick={handleConfirm}
                disabled={selDay === null}
                style={{ flex: 2, height: '34px', borderRadius: '10px', border: 'none', ...organizerAccentFilledButtonStyle(), fontSize: '12.5px', fontWeight: 500, padding: '0 12px', cursor: selDay === null ? 'not-allowed' : 'pointer', opacity: selDay === null ? 0.4 : 1 }}
              >
                Confirmar
              </button>
            )}
          </div>
        </div>,
        document.body,
      )}
    </div>
  )
}
