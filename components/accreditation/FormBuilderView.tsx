'use client'

import {
  AlignLeft,
  Calendar,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  CircleDot,
  Eye,
  EyeOff,
  Hash,
  ListChecks,
  Lock,
  Plus,
  Trash2,
  Type,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'

import { useAccreditationEvent } from '@/components/accreditation/AccreditationEventContext'
import { ErrorNote, Switch, inputClass } from '@/components/accreditation/ui'
import { ORGANIZER_MOTION_CSS } from '@/components/organizer/motionStyles'
import { usePageTitleClass } from '@/components/organizer/PageTitleContext'
import { SaveBar } from '@/components/organizer/settings/SettingsParts'
import { type FieldType, type FormField, lockedFieldKeys, patchAccreditationEvent } from '@/lib/accreditation'
import { cn } from '@/lib/utils'

const TYPE_OPTIONS: { type: FieldType; multiple?: boolean; label: string; description: string; icon: typeof Type }[] = [
  { type: 'text', label: 'Texto corto', description: 'Una línea: cargo, ciudad, web…', icon: Type },
  { type: 'textarea', label: 'Texto largo', description: 'Varias líneas: comentarios, motivo…', icon: AlignLeft },
  { type: 'choice', multiple: false, label: 'Opción única', description: 'Elige una de la lista', icon: CircleDot },
  { type: 'choice', multiple: true, label: 'Opción múltiple', description: 'Puede marcar varias', icon: ListChecks },
  { type: 'checkbox', label: 'Casilla', description: 'Sí / no: acepto términos, newsletter…', icon: CheckSquare },
  { type: 'number', label: 'Número', description: 'Edad, cantidad…', icon: Hash },
  { type: 'date', label: 'Fecha', description: 'Nacimiento, día de asistencia…', icon: Calendar },
]

function typeMeta(f: FormField) {
  return TYPE_OPTIONS.find(t => t.type === f.type && (t.type !== 'choice' || !!t.multiple === !!f.multiple)) ?? TYPE_OPTIONS[0]
}

let tempId = 0
function newKey(): string {
  tempId += 1
  return `new_${Date.now().toString(36)}_${tempId}`
}

/** Editor del formulario: campos fijos (nombre, apellido, email siempre) + los que agregue el organizador. */
export function FormBuilderView() {
  const { event, setEvent } = useAccreditationEvent()
  const pageTitleClass = usePageTitleClass()
  const [fields, setFields] = useState<FormField[]>(() => event.config!.fields.map(f => ({ ...f })))
  const [openKey, setOpenKey] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const dirty = useMemo(() => JSON.stringify(fields) !== JSON.stringify(event.config!.fields), [fields, event.config])

  const update = (key: string, patch: Partial<FormField>) =>
    setFields(fs => fs.map(f => (f.key === key ? { ...f, ...patch } : f)))

  const move = (index: number, dir: -1 | 1) =>
    setFields(fs => {
      const next = [...fs]
      const j = index + dir
      if (j < 0 || j >= next.length) return fs
      ;[next[index], next[j]] = [next[j], next[index]]
      return next
    })

  const remove = (key: string) => setFields(fs => fs.filter(f => f.key !== key))

  const add = (opt: (typeof TYPE_OPTIONS)[number]) => {
    const key = newKey()
    const field: FormField = {
      key,
      type: opt.type,
      label: '',
      required: false,
      ...(opt.type === 'choice' ? { options: ['Opción 1', 'Opción 2'], multiple: !!opt.multiple } : {}),
    }
    setFields(fs => [...fs, field])
    setOpenKey(key)
    setAdding(false)
  }

  const save = async () => {
    const empty = fields.find(f => !f.label.trim())
    if (empty) {
      setOpenKey(empty.key)
      setError('Todos los campos necesitan un título')
      return
    }
    const noOptions = fields.find(f => f.type === 'choice' && !(f.options ?? []).some(o => o.trim()))
    if (noOptions) {
      setOpenKey(noOptions.key)
      setError(`«${noOptions.label}» necesita al menos una opción`)
      return
    }
    setSaving(true)
    setError('')
    // Las claves nuevas las asigna el backend (un `new_…` no es válido y se reemplaza).
    const payload = fields.map(f => ({
      ...f,
      label: f.label.trim(),
      options: f.options?.map(o => o.trim()).filter(Boolean),
      key: f.key.startsWith('new_') ? '' : f.key,
    }))
    const r = await patchAccreditationEvent(event.id, { fields: payload })
    setSaving(false)
    if (!r.ok) {
      setError(r.error)
      return
    }
    setEvent(r.data)
    setFields(r.data.config!.fields.map(f => ({ ...f })))
    setOpenKey(null)
  }

  return (
    <div className="mx-auto w-full max-w-3xl pb-24">
      <style>{ORGANIZER_MOTION_CSS}</style>
      <h1 className={cn('mb-6 text-[26px] font-medium tracking-tight text-gray-900', pageTitleClass)}>Formulario</h1>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-gray-500">
          {fields.filter(f => !f.hidden && !f.list_only).length} campos visibles · nombre, apellido{event.no_qr ? ', DNI' : ''} y email siempre se piden
        </p>
        <a
          href={`/acreditacion/${event.slug}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 text-[13px] font-medium text-gray-700 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors hover:bg-gray-50 hover:text-gray-900"
        >
          <Eye size={14} strokeWidth={1.75} aria-hidden /> Vista previa
        </a>
      </div>
      {event.counts.registered > 0 && (
        <p className="mb-4 rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-[12.5px] text-gray-600">
          Ya {event.counts.registered === 1 ? 'hay 1 registrado' : `hay ${event.counts.registered} registrados`}. Si cambiás o borrás un campo, sus respuestas anteriores pueden dejar de verse en la lista.
        </p>
      )}
      <div className="mb-4">
        <ErrorNote>{error}</ErrorNote>
      </div>

      <ol className="space-y-2.5">
        {fields.map((f, i) => {
          const meta = typeMeta(f)
          const Icon = meta.icon
          const locked = lockedFieldKeys(event.no_qr).includes(f.key)
          const open = openKey === f.key
          return (
            <li
              key={f.key}
              style={{ animationDelay: `${Math.min(i, 12) * 25}ms` }}
              className={cn('nb-row rounded-2xl border bg-white transition-shadow', open ? 'border-gray-300 shadow-card' : 'border-line', f.hidden && 'opacity-60')}
            >
              <div className="flex items-center gap-3 px-4 py-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-500">
                  <Icon size={15} strokeWidth={1.75} aria-hidden />
                </span>
                <button type="button" onClick={() => setOpenKey(open ? null : f.key)} className="min-w-0 flex-1 text-left">
                  <p className="truncate text-[14px] font-medium text-gray-900">
                    {f.label || <span className="text-gray-400">Sin título</span>}
                    {f.required && !f.hidden && <span className="ml-0.5 text-red-500">*</span>}
                  </p>
                  <p className="text-[12px] text-gray-500">
                    {meta.label}
                    {f.type === 'choice' && f.options?.length ? ` · ${f.options.length} opciones` : ''}
                    {f.builtin ? ' · campo fijo' : ''}
                    {f.list_only ? ' · importado de Excel, solo en la lista' : ''}
                    {f.hidden ? ' · oculto' : ''}
                  </p>
                </button>
                <div className="flex shrink-0 items-center gap-0.5">
                  {locked ? (
                    <span className="p-1.5 text-gray-400" title="Siempre se pide">
                      <Lock size={14} aria-hidden />
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => update(f.key, { hidden: !f.hidden })}
                      className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100"
                      title={visibilityLabel(f)}
                      aria-label={visibilityLabel(f)}
                    >
                      {f.hidden ? <EyeOff size={15} aria-hidden /> : <Eye size={15} aria-hidden />}
                    </button>
                  )}
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 disabled:opacity-30" aria-label="Subir">
                    <ChevronUp size={15} aria-hidden />
                  </button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === fields.length - 1} className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 disabled:opacity-30" aria-label="Bajar">
                    <ChevronDown size={15} aria-hidden />
                  </button>
                  {!f.builtin && (
                    <button type="button" onClick={() => remove(f.key)} className="rounded-lg p-1.5 text-red-500 hover:bg-red-50" aria-label="Borrar campo">
                      <Trash2 size={15} aria-hidden />
                    </button>
                  )}
                </div>
              </div>
              {open && <FieldEditor field={f} locked={locked} onChange={p => update(f.key, p)} />}
            </li>
          )
        })}
      </ol>

      {adding ? (
        <div className="mt-4 rounded-2xl border border-line bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-[14px] font-medium text-gray-900">¿Qué tipo de campo?</p>
            <button type="button" onClick={() => setAdding(false)} className="rounded-lg p-1 text-gray-500 hover:bg-gray-100" aria-label="Cerrar">
              <X size={16} aria-hidden />
            </button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {TYPE_OPTIONS.map(opt => {
              const Icon = opt.icon
              return (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => add(opt)}
                  className="flex items-start gap-3 rounded-xl border border-line p-3 text-left hover:border-gray-300 hover:bg-gray-50"
                >
                  <Icon size={16} strokeWidth={1.75} className="mt-0.5 shrink-0 text-gray-500" aria-hidden />
                  <span>
                    <span className="block text-[13px] font-medium text-gray-900">{opt.label}</span>
                    <span className="block text-[12px] text-gray-500">{opt.description}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-gray-300 py-3.5 text-[13px] font-medium text-gray-500 hover:bg-gray-50"
        >
          <Plus size={15} aria-hidden /> Agregar campo
        </button>
      )}

      <SaveBar
        visible={dirty}
        saving={saving}
        onDiscard={() => {
          setFields(event.config!.fields.map(f => ({ ...f })))
          setOpenKey(null)
          setError('')
        }}
        onSave={() => void save()}
      />
    </div>
  )
}

function visibilityLabel(f: FormField): string {
  if (f.list_only) return f.hidden ? 'Mostrar en la lista' : 'Ocultar de la lista'
  return f.hidden ? 'Mostrar en el formulario' : 'Ocultar del formulario'
}

function FieldEditor({ field, locked, onChange }: { field: FormField; locked: boolean; onChange: (p: Partial<FormField>) => void }) {
  const options = field.options ?? []
  const setOption = (i: number, value: string) => onChange({ options: options.map((o, j) => (j === i ? value : o)) })
  return (
    <div className="space-y-4 border-t border-gray-100 px-4 py-4">
      <div>
        <label className="mb-1.5 block text-[12px] font-medium text-gray-500">Título</label>
        <input className={inputClass} value={field.label} autoFocus={!field.label} onChange={e => onChange({ label: e.target.value })} placeholder="Ej. ¿Qué días vas a asistir?" maxLength={200} />
      </div>
      <div>
        <label className="mb-1.5 block text-[12px] font-medium text-gray-500">Ayuda (opcional)</label>
        <input className={inputClass} value={field.help ?? ''} onChange={e => onChange({ help: e.target.value })} placeholder="Texto chico debajo del campo" maxLength={300} />
      </div>
      {field.type === 'choice' && (
        <div>
          <label className="mb-1.5 block text-[12px] font-medium text-gray-500">Opciones</label>
          <div className="space-y-2">
            {options.map((o, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className={cn('size-4 shrink-0 border border-gray-300', field.multiple ? 'rounded' : 'rounded-full')} aria-hidden />
                <input className={inputClass} value={o} onChange={e => setOption(i, e.target.value)} maxLength={150} />
                <button
                  type="button"
                  onClick={() => onChange({ options: options.filter((_, j) => j !== i) })}
                  disabled={options.length <= 1}
                  className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 disabled:opacity-30"
                  aria-label="Quitar opción"
                >
                  <X size={15} aria-hidden />
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => onChange({ options: [...options, `Opción ${options.length + 1}`] })}
            className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-gray-900 hover:underline"
          >
            <Plus size={14} aria-hidden /> Agregar opción
          </button>
          <label className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-gray-50 px-3.5 py-2.5">
            <span className="text-[13px] text-gray-700">Permitir elegir varias</span>
            <Switch label="Permitir elegir varias" checked={!!field.multiple} onChange={v => onChange({ multiple: v })} />
          </label>
        </div>
      )}
      {field.list_only && (
        <label className="flex items-center justify-between gap-3 rounded-xl bg-gray-50 px-3.5 py-2.5">
          <span className="text-[13px] text-gray-700">Preguntar también en el formulario</span>
          <Switch label="Preguntar también en el formulario" checked={false} onChange={() => onChange({ list_only: false })} />
        </label>
      )}
      {!locked && !field.list_only && (
        <label className="flex items-center justify-between gap-3 rounded-xl bg-gray-50 px-3.5 py-2.5">
          <span className="text-[13px] text-gray-700">{field.type === 'checkbox' ? 'Hay que marcarla para registrarse' : 'Obligatorio'}</span>
          <Switch label="Obligatorio" checked={field.required} onChange={v => onChange({ required: v })} />
        </label>
      )}
      {field.key === 'phone' && (
        <p className="text-[12px] text-gray-500">Con QR, si tu cuenta tiene WhatsApp activo, quien cargue su celular puede elegir recibir el QR también por WhatsApp.</p>
      )}
    </div>
  )
}
