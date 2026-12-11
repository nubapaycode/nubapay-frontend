'use client'

import { AlertTriangle, Building2, CalendarDays, Car, ChevronRight, FileSpreadsheet, Plus, Search, Users, X } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { useAccreditationEvent } from '@/components/accreditation/AccreditationEventContext'
import { Btn, ErrorNote, Hint, Panel, inputClass } from '@/components/accreditation/ui'
import { OrganizerToolHeading } from '@/components/organizer/OrganizerToolHeading'
import { Modal } from '@/components/ui/Modal'
import { Spinner } from '@/components/ui/Spinner'
import { patchAccreditationEvent } from '@/lib/accreditation'
import {
  KIND_LABEL,
  PHASES,
  formatDni,
  rosterApi,
  type Contractor,
  type ImportPreview,
  type Phase,
  type RosterTotals,
} from '@/lib/accreditationRoster'
import { ACCREDITATION_HOME } from '@/lib/modules'

import {
  ContractorFields,
  DayChips,
  DocsProgress,
  FilePickButton,
  FormActions,
  contractorToForm,
  emptyContractor,
  type ContractorFormValue,
} from './shared'

/** Empresas del evento con su personal y vehículos: alta a mano o importando la planilla Excel. */
export function RosterListView() {
  const { event } = useAccreditationEvent()
  const api = useMemo(() => rosterApi(event.id), [event.id])
  const router = useRouter()

  const [q, setQ] = useState('')
  const [rows, setRows] = useState<Contractor[] | null>(null)
  const [totals, setTotals] = useState<RosterTotals | null>(null)
  const [error, setError] = useState('')

  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState<ContractorFormValue>(emptyContractor())
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const [importing, setImporting] = useState(false)
  const [preview, setPreview] = useState<ImportPreview | null>(null)
  const [importFile, setImportFile] = useState<File | null>(null)

  const load = useCallback(
    async (query: string) => {
      const r = await api.list(query.trim() || undefined)
      if (r.ok) {
        setRows(r.data.contractors)
        setTotals(r.data.totals)
        setError('')
      } else setError(r.error)
    },
    [api],
  )

  useEffect(() => {
    const t = setTimeout(() => void load(q), q ? 250 : 0)
    return () => clearTimeout(t)
  }, [q, load])

  const create = async () => {
    setSaving(true)
    setFormError('')
    const r = await api.create(form)
    setSaving(false)
    if (!r.ok) {
      setFormError(r.error)
      return
    }
    router.push(`${ACCREDITATION_HOME}/${event.id}/personal/${r.data.contractor.id}`)
  }

  const onExcel = async (file: File) => {
    setImporting(true)
    setError('')
    const r = await api.importPreview(file)
    setImporting(false)
    if (r.ok) {
      setPreview(r.data)
      setImportFile(file)
    } else setError(r.error)
  }

  return (
    <div className="mx-auto max-w-5xl">
      <OrganizerToolHeading
        title="Personal y vehículos"
        description="Las empresas que trabajan en el evento, con su personal, sus vehículos y la documentación del protocolo. En la puerta se buscan por DNI o patente."
        actions={
          <>
            <FilePickButton accept=".xlsx" onFile={f => void onExcel(f)} loading={importing}>
              {importing ? <Spinner size="sm" /> : <FileSpreadsheet size={14} aria-hidden />} Importar planilla
            </FilePickButton>
            <Btn
              onClick={() => {
                setForm(emptyContractor())
                setFormError('')
                setCreating(true)
              }}
            >
              <Plus size={14} aria-hidden /> Nueva empresa
            </Btn>
          </>
        }
      />

      {totals && (
        <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat icon={<Building2 size={16} />} label="Empresas" value={totals.contractors} />
          <Stat
            icon={<FileSpreadsheet size={16} />}
            label="Documentación completa"
            value={`${totals.complete}/${totals.contractors}`}
            tone={totals.contractors > 0 && totals.complete < totals.contractors ? 'warn' : undefined}
          />
          <Stat icon={<Users size={16} />} label="Personas" value={totals.people} />
          <Stat icon={<Car size={16} />} label="Vehículos" value={totals.vehicles} />
        </div>
      )}

      <div className="mb-4">
        <PhaseDatesPanel />
      </div>

      <div className="relative mb-4">
        <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A8A8B3]" aria-hidden />
        <input
          className={`${inputClass} pl-10`}
          placeholder="Buscar por empresa, CUIT, nombre, DNI o patente"
          value={q}
          onChange={e => setQ(e.target.value)}
        />
      </div>

      <ErrorNote>{error}</ErrorNote>

      {rows === null ? (
        <div className="flex min-h-[30vh] items-center justify-center">
          <Spinner size="lg" className="text-gray-900" />
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-black/10 px-6 py-14 text-center">
          <p className="text-[15px] font-semibold text-[#0A0A0F]">{q ? 'Sin resultados' : 'Todavía no cargaste empresas'}</p>
          {!q && (
            <p className="mx-auto mt-1 max-w-md text-[13px] text-[#8A8A96]">
              Importá la planilla de acreditaciones que completa cada proveedor, o cargá la empresa a mano.
            </p>
          )}
        </div>
      ) : (
        <ul className="divide-y divide-black/[0.06] overflow-hidden rounded-2xl border border-black/[0.07] bg-white">
          {rows.map(c => (
            <li key={c.id}>
              <Link
                href={`${ACCREDITATION_HOME}/${event.id}/personal/${c.id}`}
                className="flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-gray-50 sm:px-5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-[14px] font-semibold text-[#0A0A0F]">{c.business_name}</span>
                    <DocsProgress summary={c.docs_summary} />
                  </div>
                  <p className="mt-0.5 truncate text-[12px] text-[#8A8A96]">
                    {[c.cuit && `CUIT ${c.cuit}`, c.task, KIND_LABEL[c.kind], c.risk_work && 'Riesgo', c.gastronomic && 'Gastronomía']
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                <div className="hidden shrink-0 items-center gap-4 text-[13px] text-[#55555F] sm:flex">
                  <span className="inline-flex items-center gap-1.5">
                    <Users size={14} aria-hidden /> {c.counts.people}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Car size={14} aria-hidden /> {c.counts.vehicles}
                  </span>
                </div>
                <ChevronRight size={16} className="shrink-0 text-[#A8A8B3]" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Modal isOpen={creating} onClose={() => setCreating(false)} title="Nueva empresa" className="max-w-2xl">
        <div className="max-h-[70vh] overflow-y-auto pr-1">
          <ContractorFields value={form} onChange={setForm} />
        </div>
        <FormActions onCancel={() => setCreating(false)} onSave={() => void create()} saving={saving} error={formError} saveLabel="Crear empresa" />
      </Modal>

      {preview && (
        <ImportModal
          preview={preview}
          file={importFile}
          onClose={() => setPreview(null)}
          onDone={cid => {
            setPreview(null)
            router.push(`${ACCREDITATION_HOME}/${event.id}/personal/${cid}`)
          }}
        />
      )}
    </div>
  )
}

function Stat({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: React.ReactNode; tone?: 'warn' }) {
  return (
    <div className="rounded-2xl border border-black/[0.07] bg-white px-4 py-3">
      <div className="flex items-center gap-1.5 text-[12px] text-[#8A8A96]">
        {icon}
        {label}
      </div>
      <p className={`mt-1 text-[20px] font-semibold tracking-tight ${tone === 'warn' ? 'text-amber-600' : 'text-[#0A0A0F]'}`}>{value}</p>
    </div>
  )
}

/** Revisión de la planilla antes de guardarla: datos de la empresa, personal, vehículos y avisos. */
function ImportModal({
  preview,
  file,
  onClose,
  onDone,
}: {
  preview: ImportPreview
  file: File | null
  onClose: () => void
  onDone: (cid: string) => void
}) {
  const { event } = useAccreditationEvent()
  const api = useMemo(() => rosterApi(event.id), [event.id])
  const [form, setForm] = useState<ContractorFormValue>(contractorToForm(preview.contractor))
  const [target, setTarget] = useState<'new' | 'existing'>(preview.existing_contractor ? 'existing' : 'new')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [skipped, setSkipped] = useState<string[] | null>(null)
  const [doneId, setDoneId] = useState<string | null>(null)
  const [keepFile, setKeepFile] = useState(true)

  const people = preview.people.filter(p => !p.duplicate_of)
  const vehicles = preview.vehicles.filter(v => !v.duplicate_of)
  const dupes = preview.people.length - people.length + (preview.vehicles.length - vehicles.length)

  const save = async () => {
    setSaving(true)
    setError('')
    const strip = <T extends { duplicate_of?: string }>(rows: T[]) =>
      rows.map(r => {
        const copy = { ...r }
        delete copy.duplicate_of
        return copy
      })
    const payload = { people: strip(people), vehicles: strip(vehicles) }
    const r =
      target === 'existing' && preview.existing_contractor
        ? await api.bulk(preview.existing_contractor.id, payload)
        : await api.create({ ...form, ...payload })
    setSaving(false)
    if (!r.ok) {
      setError(r.error)
      return
    }
    const notes = [...r.data.skipped]
    if (keepFile && file) {
      // La planilla queda adjunta a la empresa, para poder revisarla después.
      const up = await api.uploadFile('contractor', r.data.contractor.id, file, 'Planilla de acreditación')
      if (!up.ok) notes.push(`No se pudo guardar la planilla como adjunto: ${up.error}`)
    }
    if (notes.length > 0) {
      setSkipped(notes)
      setDoneId(r.data.contractor.id)
    } else onDone(r.data.contractor.id)
  }

  if (skipped && doneId) {
    return (
      <Modal isOpen onClose={() => onDone(doneId)} title="Planilla importada" className="max-w-lg">
        <p className="mb-3 text-[13px] text-[#55555F]">Se importó la planilla. Revisá estos avisos:</p>
        <ul className="max-h-60 space-y-1 overflow-y-auto text-[13px] text-amber-700">
          {skipped.map(s => (
            <li key={s}>• {s}</li>
          ))}
        </ul>
        <div className="mt-5 flex justify-end">
          <Btn onClick={() => onDone(doneId)}>Ver empresa</Btn>
        </div>
      </Modal>
    )
  }

  return (
    <Modal isOpen onClose={onClose} title="Revisar planilla" className="max-w-3xl">
      <div className="max-h-[70vh] space-y-5 overflow-y-auto pr-1">
        {preview.existing_contractor && (
          <div className="rounded-xl border border-black/10 bg-gray-50 p-3.5 text-[13px]">
            <p className="font-medium text-[#0A0A0F]">Ya hay una empresa con estos datos: {preview.existing_contractor.business_name}</p>
            <div className="mt-2 flex flex-wrap gap-4">
              <label className="flex items-center gap-2">
                <input type="radio" checked={target === 'existing'} onChange={() => setTarget('existing')} /> Sumar el personal a esa empresa
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" checked={target === 'new'} onChange={() => setTarget('new')} /> Crear otra empresa
              </label>
            </div>
          </div>
        )}

        {target === 'new' && <ContractorFields value={form} onChange={setForm} />}

        {(preview.warnings.length > 0 || dupes > 0) && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-[13px] text-amber-800">
            <p className="mb-1 flex items-center gap-1.5 font-semibold">
              <AlertTriangle size={14} aria-hidden /> Revisá antes de importar
            </p>
            <ul className="space-y-0.5">
              {preview.warnings.map(w => (
                <li key={w}>• {w}</li>
              ))}
              {dupes > 0 && <li>• {dupes} ya estaban cargados en el evento y no se van a duplicar (tachados abajo)</li>}
            </ul>
          </div>
        )}

        <div>
          <p className="mb-2 text-[13px] font-semibold text-[#0A0A0F]">Personal ({people.length})</p>
          {preview.people.length === 0 ? (
            <p className="text-[13px] text-[#8A8A96]">La planilla no tiene personal.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-black/[0.07]">
              <table className="w-full text-left text-[13px]">
                <thead className="bg-gray-50 text-[12px] text-[#8A8A96]">
                  <tr>
                    <th className="px-3 py-2 font-medium">Apellido y nombre</th>
                    <th className="px-3 py-2 font-medium">DNI</th>
                    <th className="px-3 py-2 font-medium">Puesto</th>
                    <th className="px-3 py-2 font-medium">Seguro</th>
                    <th className="px-3 py-2 font-medium">Días</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05]">
                  {preview.people.map(p => (
                    <tr key={p.dni} className={p.duplicate_of ? 'text-[#A8A8B3] line-through' : ''} title={p.duplicate_of ? `Ya está en ${p.duplicate_of}` : undefined}>
                      <td className="px-3 py-2">{p.full_name}</td>
                      <td className="px-3 py-2 tabular-nums">{formatDni(p.dni)}</td>
                      <td className="px-3 py-2">{p.role}</td>
                      <td className="px-3 py-2">{[p.insurance_type, p.insurer].filter(Boolean).join(' · ')}</td>
                      <td className="px-3 py-2">
                        <DayChips days={(p.days ?? []) as Phase[]} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div>
          <p className="mb-2 text-[13px] font-semibold text-[#0A0A0F]">Vehículos ({vehicles.length})</p>
          {preview.vehicles.length === 0 ? (
            <p className="text-[13px] text-[#8A8A96]">La planilla no tiene vehículos.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-black/[0.07]">
              <table className="w-full text-left text-[13px]">
                <thead className="bg-gray-50 text-[12px] text-[#8A8A96]">
                  <tr>
                    <th className="px-3 py-2 font-medium">Marca / modelo</th>
                    <th className="px-3 py-2 font-medium">Patente</th>
                    <th className="px-3 py-2 font-medium">Color</th>
                    <th className="px-3 py-2 font-medium">Seguro</th>
                    <th className="px-3 py-2 font-medium">Días</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05]">
                  {preview.vehicles.map(v => (
                    <tr key={v.plate} className={v.duplicate_of ? 'text-[#A8A8B3] line-through' : ''}>
                      <td className="px-3 py-2">{v.brand_model}</td>
                      <td className="px-3 py-2 font-mono">{v.plate}</td>
                      <td className="px-3 py-2">{v.color}</td>
                      <td className="px-3 py-2">{v.insurer}</td>
                      <td className="px-3 py-2">
                        <DayChips days={(v.days ?? []) as Phase[]} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        {file && (
          <label className="flex items-center gap-2 text-[13px] text-[#2A2A33]">
            <input type="checkbox" checked={keepFile} onChange={e => setKeepFile(e.target.checked)} />
            Guardar la planilla como archivo adjunto de la empresa
          </label>
        )}
        <Hint>
          La documentación (ART, seguros, F.931, etc.) y otros archivos opcionales se suben después, en la ficha de la empresa.
        </Hint>
      </div>
      <FormActions onCancel={onClose} onSave={() => void save()} saving={saving} error={error} saveLabel="Importar" />
    </Modal>
  )
}

/** Qué días son de armado, evento y desarme: con esto el control de acceso sabe quién puede entrar hoy. */
function PhaseDatesPanel() {
  const { event, setEvent } = useAccreditationEvent()
  const initial = event.config?.access_phases ?? {}
  const [phases, setPhases] = useState<Partial<Record<Phase, string[]>>>(initial)
  const [draft, setDraft] = useState<Record<Phase, string>>({ setup: '', event: '', teardown: '' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(!PHASES.some(p => (initial[p.key] ?? []).length > 0))

  const persist = async (next: Partial<Record<Phase, string[]>>) => {
    setPhases(next)
    setSaving(true)
    setError('')
    const r = await patchAccreditationEvent(event.id, { access_phases: next })
    setSaving(false)
    if (r.ok) setEvent(r.data)
    else setError(r.error)
  }

  const add = (p: Phase) => {
    const d = draft[p]
    if (!d) return
    const list = Array.from(new Set([...(phases[p] ?? []), d])).sort()
    setDraft({ ...draft, [p]: '' })
    void persist({ ...phases, [p]: list })
  }

  const fmt = (d: string) =>
    new Intl.DateTimeFormat('es-AR', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(`${d}T12:00:00`))

  const summary = PHASES.filter(p => (phases[p.key] ?? []).length > 0)
    .map(p => `${p.label}: ${(phases[p.key] ?? []).map(fmt).join(', ')}`)
    .join(' · ')

  return (
    <Panel
      title="Días de acreditación"
      description={
        summary ||
        'Cargá qué días son de armado, evento y desarme. Así el control de acceso avisa si alguien no está autorizado para hoy.'
      }
      actions={
        <Btn variant="ghost" onClick={() => setOpen(o => !o)}>
          <CalendarDays size={14} aria-hidden /> {open ? 'Cerrar' : 'Editar'}
        </Btn>
      }
    >
      {open && (
        <div className="grid gap-4 sm:grid-cols-3">
          {PHASES.map(p => (
            <div key={p.key}>
              <p className="mb-1.5 text-[13px] font-medium text-[#2A2A33]">{p.label}</p>
              <div className="flex gap-2">
                <input
                  type="date"
                  className={inputClass}
                  value={draft[p.key]}
                  onChange={e => setDraft({ ...draft, [p.key]: e.target.value })}
                  aria-label={`Agregar día de ${p.label}`}
                />
                <Btn variant="secondary" onClick={() => add(p.key)} disabled={!draft[p.key] || saving} aria-label={`Agregar día de ${p.label}`}>
                  <Plus size={14} aria-hidden />
                </Btn>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(phases[p.key] ?? []).map(d => (
                  <span key={d} className="inline-flex items-center gap-1 rounded-lg bg-gray-100 px-2 py-1 text-[12px] text-[#2A2A33]">
                    {fmt(d)}
                    <button
                      type="button"
                      aria-label={`Quitar ${fmt(d)}`}
                      onClick={() => void persist({ ...phases, [p.key]: (phases[p.key] ?? []).filter(x => x !== d) })}
                      className="text-[#8A8A96] hover:text-[#0A0A0F]"
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
      <ErrorNote>{error}</ErrorNote>
    </Panel>
  )
}
