'use client'

import { ImagePlus, TriangleAlert } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { cn, formatPrice } from '@/lib/utils'

/** Clase de los campos de texto de los paneles del catálogo (producto, combo). */
export function fieldClass(error?: boolean) {
  return cn(
    'h-10 w-full rounded-xl border bg-white px-3 text-[13px] text-gray-900 outline-none transition placeholder:text-gray-300 disabled:opacity-60',
    error
      ? 'border-red-300 bg-red-50/40 focus:border-red-400 focus:ring-4 focus:ring-red-500/10'
      : 'border-gray-200 hover:border-gray-300 focus:border-gray-900 focus:ring-4 focus:ring-gray-900/5',
  )
}

export function DrawerField({
  label,
  htmlFor,
  optional,
  error,
  hint,
  children,
}: {
  label: string
  htmlFor?: string
  optional?: boolean
  /** Mensaje de error debajo del campo. */
  error?: string | false
  hint?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={htmlFor} className="mb-1.5 block text-[12px] font-medium text-gray-700">
        {label}
        {optional && <span className="ml-1 font-normal text-gray-400">· opcional</span>}
      </label>
      {children}
      {error ? (
        <p role="alert" className="mt-1.5 text-[11.5px] text-red-600">{error}</p>
      ) : hint ? (
        <p className="mt-1.5 text-[11.5px] text-gray-400">{hint}</p>
      ) : null}
    </div>
  )
}

/** Campo de precio en pesos con el signo adelante. */
export function PriceInput({
  id,
  value,
  onChange,
  placeholder,
  error,
  disabled,
}: {
  id: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  error?: boolean
  disabled?: boolean
}) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-gray-400">$</span>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        min={0}
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        className={cn(fieldClass(error), 'pl-6 tabular-nums')}
      />
    </div>
  )
}

/**
 * Foto del ítem: miniatura cuadrada (o zona para soltar) a la izquierda y acciones a la derecha.
 * Acepta arrastrar un archivo sobre la miniatura.
 */
export function PhotoField({
  inputId,
  previewUrl,
  uploading,
  disabled,
  onPick,
  onRemove,
}: {
  inputId: string
  previewUrl: string | null
  uploading: boolean
  disabled: boolean
  onPick: (file: File) => void
  onRemove: () => void
}) {
  const [dragOver, setDragOver] = useState(false)
  const busy = disabled || uploading

  return (
    <div className="flex items-center gap-4 rounded-2xl border border-gray-200 p-3">
      <input
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif"
        className="hidden"
        disabled={busy}
        onChange={e => {
          const f = e.target.files?.[0] ?? null
          e.currentTarget.value = ''
          if (f) onPick(f)
        }}
      />
      <label
        htmlFor={inputId}
        onDragOver={e => {
          if (busy) return
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={e => {
          e.preventDefault()
          setDragOver(false)
          const f = e.dataTransfer.files?.[0]
          if (f && !busy) onPick(f)
        }}
        className={cn(
          'relative flex size-[88px] shrink-0 items-center justify-center overflow-hidden rounded-xl transition-colors',
          busy ? 'cursor-not-allowed' : 'cursor-pointer',
          previewUrl
            ? 'bg-gray-100'
            : cn('border border-dashed', dragOver ? 'border-gray-900 bg-gray-50' : 'border-gray-300 bg-gray-50/60 hover:bg-gray-50'),
        )}
        aria-label={previewUrl ? 'Cambiar foto' : 'Subir foto'}
      >
        {previewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- vista previa local o URL de Storage
          <img src={previewUrl} alt="" className="size-full object-cover" />
        ) : (
          <ImagePlus size={20} strokeWidth={1.5} className="text-gray-400" aria-hidden />
        )}
        {uploading && (
          <span className="absolute inset-0 flex items-center justify-center bg-white/75 text-[11px] font-medium text-gray-600">
            Subiendo…
          </span>
        )}
      </label>

      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium text-gray-900">
          Foto <span className="font-normal text-gray-400">· opcional</span>
        </p>
        <p className="mt-0.5 text-[11.5px] text-gray-400">JPG, PNG, WebP o HEIC. Hasta 5 MB.</p>
        <div className="mt-2.5 flex items-center gap-1.5">
          <label
            htmlFor={inputId}
            className={cn(
              'inline-flex h-8 items-center rounded-lg border border-gray-200 bg-white px-2.5 text-[12px] font-medium text-gray-700 transition-colors',
              busy ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:bg-gray-50 hover:text-gray-900',
            )}
          >
            {uploading ? 'Subiendo…' : previewUrl ? 'Cambiar' : 'Subir foto'}
          </label>
          {previewUrl && (
            <button
              type="button"
              onClick={onRemove}
              disabled={busy}
              className="inline-flex h-8 items-center rounded-lg px-2.5 text-[12px] font-medium text-gray-500 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
            >
              Quitar
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

/** Compara el precio del combo con lo que costarían sus productos por separado. */
export function ComboSavings({ separateTotal, comboPrice }: { separateTotal: number; comboPrice: number | null }) {
  if (separateTotal <= 0) return null
  const saving = comboPrice != null ? separateTotal - comboPrice : null
  const pct = saving != null && separateTotal > 0 ? Math.round((saving / separateTotal) * 100) : null

  return (
    <div className="flex items-center justify-between gap-3 border-t border-gray-100 bg-gray-50/70 px-3.5 py-2.5 text-[12px]">
      <span className="text-gray-500">
        Por separado <span className="tabular-nums text-gray-900">{formatPrice(separateTotal)}</span>
      </span>
      {saving == null ? (
        <span className="text-gray-400">Poné el precio del combo</span>
      ) : saving > 0 ? (
        <span
          className="rounded-md px-1.5 py-0.5 font-medium tabular-nums"
          style={{ backgroundColor: 'color-mix(in srgb, var(--organizer-accent, #C6FF00) 50%, transparent)', color: '#000' }}
        >
          Ahorra {formatPrice(saving)} · {pct}%
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 text-amber-700">
          <TriangleAlert size={12} strokeWidth={2} aria-hidden />
          No es más barato que por separado
        </span>
      )}
    </div>
  )
}
