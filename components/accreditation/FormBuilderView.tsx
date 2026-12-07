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
import { Btn, ErrorNote, Switch, inputClass } from '@/components/accreditation/ui'
import { OrganizerToolHeading } from '@/components/organizer/OrganizerToolHeading'
import { type FieldType, type FormField, LOCKED_FIELD_KEYS, patchAccreditationEvent } from '@/lib/accreditation'
import { cn } from '@/lib/utils'

const TYPE_OPTIONS: { type: FieldType; multiple?: boolean; label: string; description: string; icon: typeof Type }[] = [
  { type: 'text', label: 'Texto corto', description: 'Una línea: cargo, DNI, ciudad…', icon: Type },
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
  const [fields, setFields] = useState<FormField[]>(() => event.config!.fields.map(f => ({ ...f })))
  const [openKey, setOpenKey] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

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
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div className="mx-auto max-w-3xl pb-16">
      <OrganizerToolHeading
        title="Formulario"
        description="Lo que completa cada persona para acreditarse. Nombre, apellido y email son obligatorios: al email le llega el QR."
        actions={
          <div className="flex gap-2">
            <a
              href={`/acreditacion/${event.slug}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-black/10 px-3.5 py-2 text-[13px] font-semibold text-[#0A0A0F] hover:bg-gray-50"
            >
              <Eye size={14} aria-hidden /> Vista previa
            </a>
            <Btn onClick={() => void save()} loading={saving} disabled={!dirty && !saving}>
              {saved ? 'Guardado' : 'Guardar'}
            </Btn>
          </div>
        }
      />
      {event.counts.registered > 0 && (
        <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[13px] text-amber-800">
          Ya hay {event.counts.registered} registrados. Si cambiás o borrás un campo, sus respuestas anteriores pueden dejar de verse en la lista.
        </p>
      )}
      <div className="mb-4">
        <ErrorNote>{error}</ErrorNote>
      </div>

      <ol className="space-y-2.5">
        {fields.map((f, i) => {
          const meta = typeMeta(f)
          const Icon = meta.icon
          const locked = (LOCKED_FIELD_KEYS as readonly string[]).includes(f.key)
          const open = openKey === f.key
          return (
            <li key={f.key} className={cn('rounded-2xl border bg-white transition-shadow', open ? 'border-[#0A0A0F]/30 shadow-sm' : 'border-black/[0.08]', f.hidden && 'opacity-60')}>
              <div className="flex items-center gap-3 px-4 py-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-[#55555F]">
                  <Icon size={15} strokeWidth={1.75} aria-hidden />
                </span>
                <button type="button" onClick={() => setOpenKey(open ? null : f.key)} className="min-w-0 flex-1 text-left">
                  <p className="truncate text-[14px] font-medium text-[#0A0A0F]">
                    {f.label || <span className="text-[#A8A8B3]">Sin título</span>}
                    {f.required && !f.hidden && <span className="ml-0.5 text-red-500">*</span>}
                  </p>
                  <p className="text-[12px] text-[#8A8A96]">
                    {meta.label}
                    {f.type === 'choice' && f.options?.length ? ` · ${f.options.length} opciones` : ''}
                    {f.builtin ? ' · campo fijo' : ''}
                    {f.hidden ? ' · oculto' : ''}
                  </p>
                </button>
                <div className="flex shrink-0 items-center gap-0.5">
                  {locked ? (
                    <span className="p-1.5 text-[#A8A8B3]" title="Siempre se pide">
                      <Lock size={14} aria-hidden />
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => update(f.key, { hidden: !f.hidden })}
                      className="rounded-lg p-1.5 text-[#55555F] hover:bg-gray-100"
                      title={f.hidden ? 'Mostrar en el formulario' : 'Ocultar del formulario'}
                      aria-label={f.hidden ? 'Mostrar en el formulario' : 'Ocultar del formulario'}
                    >
                      {f.hidden ? <EyeOff size={15} aria-hidden /> : <Eye size={15} aria-hidden />}
                    </button>
                  )}
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="rounded-lg p-1.5 text-[#55555F] hover:bg-gray-100 disabled:opacity-30" aria-label="Subir">
                    <ChevronUp size={15} aria-hidden />
                  </button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === fields.length - 1} className="rounded-lg p-1.5 text-[#55555F] hover:bg-gray-100 disabled:opacity-30" aria-label="Bajar">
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
        <div className="mt-4 rounded-2xl border border-black/[0.08] bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-[14px] font-semibold text-[#0A0A0F]">¿Qué tipo de campo?</p>
            <button type="button" onClick={() => setAdding(false)} className="rounded-lg p-1 text-[#55555F] hover:bg-gray-100" aria-label="Cerrar">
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
                  className="flex items-start gap-3 rounded-xl border border-black/[0.08] p-3 text-left hover:border-black/20 hover:bg-gray-50"
                >
                  <Icon size={16} strokeWidth={1.75} className="mt-0.5 shrink-0 text-[#55555F]" aria-hidden />
                  <span>
                    <span className="block text-[13px] font-semibold text-[#0A0A0F]">{opt.label}</span>
                    <span className="block text-[12px] text-[#8A8A96]">{opt.description}</span>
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
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-black/15 py-3.5 text-[13px] font-semibold text-[#55555F] hover:bg-gray-50"
        >
          <Plus size={15} aria-hidden /> Agregar campo
        </button>
      )}
    </div>
  )
}

function FieldEditor({ field, locked, onChange }: { field: FormField; locked: boolean; onChange: (p: Partial<FormField>) => void }) {
  const options = field.options ?? []
  const setOption = (i: number, value: string) => onChange({ options: options.map((o, j) => (j === i ? value : o)) })
  return (
    <div className="space-y-4 border-t border-black/[0.06] px-4 py-4">
      <div>
        <label className="mb-1.5 block text-[12px] font-medium text-[#55555F]">Título</label>
        <input className={inputClass} value={field.label} autoFocus={!field.label} onChange={e => onChange({ label: e.target.value })} placeholder="Ej. ¿Qué días vas a asistir?" maxLength={200} />
      </div>
      <div>
        <label className="mb-1.5 block text-[12px] font-medium text-[#55555F]">Ayuda (opcional)</label>
        <input className={inputClass} value={field.help ?? ''} onChange={e => onChange({ help: e.target.value })} placeholder="Texto chico debajo del campo" maxLength={300} />
      </div>
      {field.type === 'choice' && (
        <div>
          <label className="mb-1.5 block text-[12px] font-medium text-[#55555F]">Opciones</label>
          <div className="space-y-2">
            {options.map((o, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className={cn('size-4 shrink-0 border border-black/25', field.multiple ? 'rounded' : 'rounded-full')} aria-hidden />
                <input className={inputClass} value={o} onChange={e => setOption(i, e.target.value)} maxLength={150} />
                <button
                  type="button"
                  onClick={() => onChange({ options: options.filter((_, j) => j !== i) })}
                  disabled={options.length <= 1}
                  className="rounded-lg p-1.5 text-[#55555F] hover:bg-gray-100 disabled:opacity-30"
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
            className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#0A0A0F] hover:underline"
          >
            <Plus size={14} aria-hidden /> Agregar opción
          </button>
          <label className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-gray-50 px-3.5 py-2.5">
            <span className="text-[13px] text-[#2A2A33]">Permitir elegir varias</span>
            <Switch label="Permitir elegir varias" checked={!!field.multiple} onChange={v => onChange({ multiple: v })} />
          </label>
        </div>
      )}
      {!locked && (
        <label className="flex items-center justify-between gap-3 rounded-xl bg-gray-50 px-3.5 py-2.5">
          <span className="text-[13px] text-[#2A2A33]">{field.type === 'checkbox' ? 'Hay que marcarla para registrarse' : 'Obligatorio'}</span>
          <Switch label="Obligatorio" checked={field.required} onChange={v => onChange({ required: v })} />
        </label>
      )}
      {field.key === 'phone' && (
        <p className="text-[12px] text-[#8A8A96]">Si tu cuenta tiene WhatsApp activo, quien cargue su celular puede elegir recibir el QR también por WhatsApp.</p>
      )}
    </div>
  )
}
