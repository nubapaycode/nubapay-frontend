'use client'

import { ArrowLeft, Ban, ExternalLink, Paperclip, Pencil, Plus, Trash2, Upload, X } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { useAccreditationEvent } from '@/components/accreditation/AccreditationEventContext'
import { Btn, ErrorNote, FieldLabel, Panel, Switch, inputClass } from '@/components/accreditation/ui'
import { OrganizerToolHeading } from '@/components/organizer/OrganizerToolHeading'
import { Modal } from '@/components/ui/Modal'
import { Spinner } from '@/components/ui/Spinner'
import {
  DOC_GROUP_LABEL,
  formatDni,
  openSignedFile,
  rosterApi,
  type Contractor,
  type ContractorDoc,
  type DayPhases,
  type DocInfo,
  type DocPatch,
  type Attachment,
  type Person,
  type PersonInput,
  type RosterApi,
  type Vehicle,
  type VehicleInput,
} from '@/lib/accreditationRoster'
import { ACCREDITATION_HOME } from '@/lib/modules'
import { cn } from '@/lib/utils'

import { AttachmentList, AttachmentsEditor } from './Attachments'
import {
  ContractorFields,
  DOC_ACCEPT,
  DayChips,
  DocStatePill,
  DocsProgress,
  FilePickButton,
  FormActions,
  SchedulePicker,
  contractorToForm,
  type ContractorFormValue,
} from './shared'

export function ContractorDetailView({ contractorId }: { contractorId: string }) {
  const { event } = useAccreditationEvent()
  const api = useMemo(() => rosterApi(event.id), [event.id])
  const router = useRouter()
  const back = `${ACCREDITATION_HOME}/${event.id}/personal`

  const [c, setC] = useState<Contractor | null>(null)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState<ContractorFormValue | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [deleting, setDeleting] = useState(false)

  const load = useCallback(async () => {
    const r = await api.get(contractorId)
    if (r.ok) {
      setC(r.data)
      setError('')
    } else setError(r.error)
  }, [api, contractorId])

  useEffect(() => {
    let cancelled = false
    void api.get(contractorId).then(r => {
      if (cancelled) return
      if (r.ok) setC(r.data)
      else setError(r.error)
    })
    return () => {
      cancelled = true
    }
  }, [api, contractorId])

  if (!c) {
    return error ? (
      <ErrorNote>{error}</ErrorNote>
    ) : (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Spinner size="lg" className="text-gray-900" />
      </div>
    )
  }

  const saveContractor = async () => {
    if (!form) return
    setSaving(true)
    setFormError('')
    const r = await api.update(c.id, form)
    setSaving(false)
    if (!r.ok) {
      setFormError(r.error)
      return
    }
    setC(r.data)
    setEditing(false)
  }

  const remove = async () => {
    if (!window.confirm(`¿Eliminar ${c.business_name} con todo su personal y vehículos? No se puede deshacer.`)) return
    setDeleting(true)
    const r = await api.remove(c.id)
    setDeleting(false)
    if (r.ok) router.push(back)
    else setError(r.error)
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Link href={back} className="-mt-6 inline-flex items-center gap-1.5 text-[13px] text-[#55555F] hover:text-[#0A0A0F]">
        <ArrowLeft size={14} aria-hidden /> Personal y vehículos
      </Link>
      <OrganizerToolHeading
        title={c.business_name}
        description={
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-[#8A8A96]">
            {[c.cuit && `CUIT ${c.cuit}`, c.task].filter(Boolean).join(' · ')}
            <DocsProgress summary={c.docs_summary} />
          </div>
        }
        actions={
          <>
            <Btn
              variant="secondary"
              onClick={() => {
                setForm(contractorToForm(c))
                setFormError('')
                setEditing(true)
              }}
            >
              <Pencil size={14} aria-hidden /> Editar datos
            </Btn>
            <Btn variant="danger" onClick={() => void remove()} loading={deleting}>
              <Trash2 size={14} aria-hidden /> Eliminar
            </Btn>
          </>
        }
      />
      <ErrorNote>{error}</ErrorNote>

      <p className="flex flex-wrap items-center gap-2 text-[13px] text-[#55555F]">
        <span className="font-medium text-[#0A0A0F]">Entrada válida:</span>
        <DayChips value={c.day_phases} />
      </p>

      {(c.manager_name || c.manager_phone || c.manager_email) && (
        <p className="text-[13px] text-[#55555F]">
          <span className="font-medium text-[#0A0A0F]">Responsable en el predio:</span>{' '}
          {[c.manager_name, c.manager_phone, c.manager_email].filter(Boolean).join(' · ')}
        </p>
      )}

      <DocumentsPanel contractor={c} onChange={setC} />
      <Panel
        title="Otros archivos"
        description="Adjuntos opcionales de la empresa para revisar: constancias, pólizas grupales, etc."
      >
        <AttachmentsEditor
          api={api}
          subjectType="contractor"
          subjectId={c.id}
          files={c.files ?? []}
          onChanged={load}
          placeholder="Descripción (opcional): constancia, póliza…"
        />
      </Panel>
      <PeoplePanel contractor={c} onChanged={load} />
      <VehiclesPanel contractor={c} onChanged={load} />

      <Modal isOpen={editing} onClose={() => setEditing(false)} title="Datos de la empresa" className="max-w-2xl">
        <div className="max-h-[70vh] overflow-y-auto pr-1">{form && <ContractorFields value={form} onChange={setForm} />}</div>
        <FormActions onCancel={() => setEditing(false)} onSave={() => void saveContractor()} saving={saving} error={formError} />
      </Modal>
    </div>
  )
}

// ─── Documentación ───────────────────────────────────────────────────────────────────

function DocumentsPanel({ contractor, onChange }: { contractor: Contractor; onChange: (c: Contractor) => void }) {
  const { event } = useAccreditationEvent()
  const api = useMemo(() => rosterApi(event.id), [event.id])
  const [error, setError] = useState('')

  const groups = useMemo(() => {
    const map = new Map<string, ContractorDoc[]>()
    for (const d of contractor.documents) map.set(d.group, [...(map.get(d.group) ?? []), d])
    return Array.from(map.entries())
  }, [contractor.documents])

  return (
    <Panel
      title="Archivos globales"
      description="Valen para todo el personal de la empresa. Si un documento es distinto para cada persona, subilo como archivo individual al agregarla o editarla."
    >
      <ErrorNote>{error}</ErrorNote>
      {groups.map(([group, docs]) => (
        <div key={group}>
          <p className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-[#8A8A96]">{DOC_GROUP_LABEL[group] ?? group}</p>
          <ul className="divide-y divide-black/[0.06] rounded-xl border border-black/[0.07]">
            {docs.map(d => (
              <DocRow
                key={d.key}
                label={d.label}
                doc={d}
                uploadLabel="Subir global"
                hint={individualHint(contractor, d.key)}
                coveredIndividually={d.state !== 'loaded' && (contractor.people?.length ?? 0) > 0 && individualCount(contractor, d.key) === contractor.people?.length}
                onPatch={async patch => {
                  const r = await api.patchDoc(contractor.id, d.key, patch)
                  if (r.ok) onChange(r.data)
                  else setError(r.error)
                }}
                onUpload={async file => {
                  const r = await api.uploadDoc(contractor.id, d.key, file)
                  if (r.ok) onChange(r.data)
                  else setError(r.error)
                }}
                onOpen={async () => {
                  const err = await openSignedFile(() => api.docUrl(contractor.id, d.key))
                  if (err) setError(err)
                }}
              />
            ))}
          </ul>
        </div>
      ))}
    </Panel>
  )
}

/** Cuántas personas tienen su archivo individual de este documento. */
function individualCount(contractor: Contractor, key: string): number {
  return (contractor.people ?? []).filter(p => p.documents.some(d => d.key === key && d.source === 'person' && d.state === 'loaded')).length
}

function individualHint(contractor: Contractor, key: string): string | undefined {
  const own = individualCount(contractor, key)
  const total = contractor.people?.length ?? 0
  if (own === 0) return undefined
  return `${own} de ${total} ${total === 1 ? 'persona' : 'personas'} con archivo individual`
}

/**
 * Una fila de documento: estado, archivo, vencimiento, subir / reemplazar y quitar. Con `fromCompany` el
 * archivo que vale es el global: se puede abrir o subir uno individual, pero no tocar el de la empresa.
 */
export function DocRow({
  label,
  doc,
  hint,
  fromCompany = false,
  coveredIndividually = false,
  uploadLabel = 'Subir',
  onPatch,
  onUpload,
  onOpen,
}: {
  label: string
  doc: DocInfo
  hint?: string
  fromCompany?: boolean
  /** Falta el global, pero cada persona tiene el suyo. */
  coveredIndividually?: boolean
  uploadLabel?: string
  onPatch: (p: DocPatch) => Promise<void>
  onUpload: (f: File) => Promise<void>
  onOpen: () => Promise<void>
}) {
  const [busy, setBusy] = useState(false)
  const own = doc.has_file && !fromCompany
  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    await fn()
    setBusy(false)
  }
  return (
    <li className="flex flex-col gap-3 px-3.5 py-3 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[13px] font-medium text-[#0A0A0F]">{label}</span>
          <DocStatePill state={coveredIndividually ? 'loaded' : doc.state} />
          {fromCompany && <span className="text-[11px] text-[#8A8A96]">con el archivo global</span>}
        </div>
        {hint && <p className="mt-0.5 text-[12px] text-[#8A8A96]">{hint}</p>}
        {doc.has_file && (
          <button
            type="button"
            onClick={() => void run(onOpen)}
            className="mt-1 inline-flex max-w-full items-center gap-1 truncate text-[12px] text-[#55555F] underline-offset-2 hover:underline"
          >
            <Paperclip size={12} aria-hidden /> {doc.file_name ?? 'Archivo'} <ExternalLink size={11} aria-hidden />
          </button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {own && (
          <label className="flex items-center gap-1.5 text-[12px] text-[#8A8A96]">
            Vence
            <input
              type="date"
              className="rounded-lg border border-black/10 px-2 py-1 text-[12px] text-[#0A0A0F]"
              value={doc.expires_on ?? ''}
              onChange={e => void run(() => onPatch({ expires_on: e.target.value || null }))}
              disabled={busy}
            />
          </label>
        )}
        <FilePickButton accept={DOC_ACCEPT} onFile={f => void run(() => onUpload(f))} loading={busy} variant="ghost">
          <Upload size={13} aria-hidden /> {own ? 'Reemplazar' : uploadLabel}
        </FilePickButton>
        {own && (
          <button
            type="button"
            disabled={busy}
            aria-label={`Quitar ${label}`}
            onClick={() => {
              if (window.confirm(`¿Quitar el archivo de “${label}”?`)) void run(() => onPatch({ remove_file: true }))
            }}
            className="rounded-lg p-1.5 text-red-500 hover:bg-red-50"
          >
            <Trash2 size={14} />
          </button>
        )}
      </div>
    </li>
  )
}

// ─── Personal ────────────────────────────────────────────────────────────────────────

type PersonForm = { full_name: string; dni: string; role: string; insurance_type: '' | 'ART' | 'AP'; insurer: string; day_phases: DayPhases; blocked: boolean; notes: string }

function personForm(p: Person | undefined, defaultDays: DayPhases): PersonForm {
  return {
    full_name: p?.full_name ?? '',
    dni: p?.dni ?? '',
    role: p?.role ?? '',
    insurance_type: p?.insurance_type ?? '',
    insurer: p?.insurer ?? '',
    day_phases: p?.day_phases ?? defaultDays,
    blocked: p?.blocked ?? false,
    notes: p?.notes ?? '',
  }
}

function PeoplePanel({ contractor, onChanged }: { contractor: Contractor; onChanged: () => Promise<void> }) {
  const { event } = useAccreditationEvent()
  const api = useMemo(() => rosterApi(event.id), [event.id])
  const [editing, setEditing] = useState<Person | 'new' | null>(null)
  const [filesOf, setFilesOf] = useState<string | null>(null)
  const [form, setForm] = useState<PersonForm>(personForm(undefined, {}))
  /** Archivos elegidos al agregar a alguien; se suben apenas se crea. */
  const [staged, setStaged] = useState<Record<string, File>>({})
  const [docsError, setDocsError] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const open = (p: Person | 'new') => {
    setForm(personForm(p === 'new' ? undefined : p, contractor.day_phases))
    setStaged({})
    setError('')
    setEditing(p)
  }

  const save = async () => {
    setSaving(true)
    setError('')
    const input: PersonInput = { ...form, insurance_type: form.insurance_type || null }
    const r = editing === 'new' ? await api.addPerson(contractor.id, input) : await api.updatePerson((editing as Person).id, input)
    if (!r.ok) {
      setSaving(false)
      setError(r.error)
      return
    }
    const failed: string[] = []
    if (editing === 'new') {
      for (const d of contractor.documents) {
        const file = staged[d.key]
        if (!file) continue
        const up = await api.uploadPersonDoc(r.data.person.id, d.key, file)
        if (!up.ok) failed.push(`${d.label}: ${up.error}`)
      }
    }
    await onChanged()
    setSaving(false)
    setEditing(null)
    if (failed.length > 0) {
      // La persona ya quedó creada: se abren sus documentos para reintentar lo que no subió.
      setDocsError(`Se agregó a ${r.data.person.full_name}, pero no se pudo subir: ${failed.join(' · ')}`)
      setFilesOf(r.data.person.id)
    }
  }

  const remove = async (p: Person) => {
    if (!window.confirm(`¿Quitar a ${p.full_name} de la nómina?`)) return
    const r = await api.removePerson(p.id)
    if (r.ok) await onChanged()
  }

  const people = contractor.people ?? []
  // La persona con sus documentos al día (cambian al subir un archivo con el formulario abierto).
  const editedPerson = editing && editing !== 'new' ? people.find(p => p.id === editing.id) : undefined
  return (
    <Panel
      title={`Personal (${people.length})`}
      actions={
        <Btn variant="secondary" onClick={() => open('new')}>
          <Plus size={14} aria-hidden /> Agregar persona
        </Btn>
      }
    >
      {people.length === 0 ? (
        <p className="text-[13px] text-[#8A8A96]">Sin personal cargado.</p>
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
                <th className="px-3 py-2 font-medium">Documentos</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05]">
              {people.map(p => (
                <tr key={p.id} className={p.blocked ? 'bg-red-50/40' : ''}>
                  <td className="px-3 py-2 font-medium text-[#0A0A0F]">
                    {p.full_name}
                    {p.blocked && (
                      <span className="ml-2 inline-flex items-center gap-1 text-[11px] font-semibold text-red-600">
                        <Ban size={11} aria-hidden /> Bloqueado
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 tabular-nums">{formatDni(p.dni)}</td>
                  <td className="px-3 py-2">{p.role}</td>
                  <td className="px-3 py-2">{[p.insurance_type, p.insurer].filter(Boolean).join(' · ') || <span className="text-amber-600">Sin datos</span>}</td>
                  <td className="px-3 py-2">
                    <DayChips value={p.day_phases} />
                  </td>
                  <td className="px-3 py-2">
                    <PersonDocsButton
                      person={p}
                      onClick={() => {
                        setDocsError('')
                        setFilesOf(p.id)
                      }}
                    />
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-right">
                    <button type="button" aria-label={`Editar ${p.full_name}`} onClick={() => open(p)} className="rounded-lg p-1.5 text-[#55555F] hover:bg-gray-100">
                      <Pencil size={14} />
                    </button>
                    <button type="button" aria-label={`Quitar ${p.full_name}`} onClick={() => void remove(p)} className="rounded-lg p-1.5 text-red-500 hover:bg-red-50">
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal isOpen={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'Agregar persona' : 'Editar persona'} className="max-w-2xl">
        <div className="max-h-[70vh] space-y-4 overflow-y-auto pr-1">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="p-name">Apellido y nombre</FieldLabel>
              <input id="p-name" className={inputClass} value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} />
            </div>
            <div>
              <FieldLabel htmlFor="p-dni">DNI</FieldLabel>
              <input id="p-dni" inputMode="numeric" className={inputClass} value={form.dni} onChange={e => setForm({ ...form, dni: e.target.value })} />
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="p-role" optional>Puesto / tareas en el evento</FieldLabel>
            <input id="p-role" className={inputClass} value={form.role} onChange={e => setForm({ ...form, role: e.target.value })} />
          </div>
          <div className="grid gap-4 sm:grid-cols-[120px_1fr]">
            <div>
              <FieldLabel htmlFor="p-ins">Seguro</FieldLabel>
              <select
                id="p-ins"
                className={inputClass}
                value={form.insurance_type}
                onChange={e => setForm({ ...form, insurance_type: e.target.value as PersonForm['insurance_type'] })}
              >
                <option value="">—</option>
                <option value="ART">ART</option>
                <option value="AP">AP</option>
              </select>
            </div>
            <div>
              <FieldLabel htmlFor="p-insurer">Aseguradora</FieldLabel>
              <input id="p-insurer" className={inputClass} value={form.insurer} onChange={e => setForm({ ...form, insurer: e.target.value })} />
            </div>
          </div>
          <div>
            <FieldLabel>Días en que vale su entrada</FieldLabel>
            <p className="mb-2 text-[12px] text-[#8A8A96]">Vienen de la empresa; cambialos solo si esta persona o vehículo entra otros días.</p>
            <SchedulePicker value={form.day_phases} onChange={day_phases => setForm({ ...form, day_phases })} suggestions={contractor.day_phases} />
          </div>
          <label className="flex items-center gap-2.5 text-[13px] text-[#2A2A33]">
            <Switch checked={form.blocked} onChange={v => setForm({ ...form, blocked: v })} label="Bloquear ingreso" />
            Bloquear ingreso
          </label>
          <div>
            <FieldLabel htmlFor="p-notes" optional>Notas para el control</FieldLabel>
            <input id="p-notes" className={inputClass} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
          </div>
          {editing === 'new' && <StagedDocs contractor={contractor} value={staged} onChange={setStaged} disabled={saving} />}
          {editedPerson && (
            <div className="border-t border-black/[0.06] pt-4">
              <FieldLabel optional>Archivos individuales</FieldLabel>
              <p className="mb-2 text-[12px] text-[#8A8A96]">Solo para esta persona. Se guardan apenas los subís.</p>
              <PersonDocs api={api} contractorId={contractor.id} person={editedPerson} onChanged={onChanged} />
            </div>
          )}
        </div>
        <FormActions onCancel={() => setEditing(null)} onSave={() => void save()} saving={saving} error={error} />
      </Modal>

      <FilesModal
        api={api}
        subjectType="person"
        subject={people.find(p => p.id === filesOf) ?? null}
        title={p => `Documentos de ${p.full_name}`}
        onClose={() => setFilesOf(null)}
        onChanged={onChanged}
      >
        {p => (
          <div className="mb-5">
            <p className="mb-2 text-[12px] text-[#8A8A96]">Archivos individuales: solo para esta persona.</p>
            <PersonDocs key={p.id} api={api} contractorId={contractor.id} person={p} initialError={docsError} onChanged={onChanged} />
            <p className="pt-5 text-[12px] font-semibold uppercase tracking-wide text-[#8A8A96]">Otros archivos</p>
          </div>
        )}
      </FilesModal>
    </Panel>
  )
}

/** Al agregar a alguien: elegir los archivos que se van a subir con la persona. Todos opcionales. */
function StagedDocs({
  contractor,
  value,
  onChange,
  disabled,
}: {
  contractor: Contractor
  value: Record<string, File>
  onChange: (v: Record<string, File>) => void
  disabled: boolean
}) {
  return (
    <div className="border-t border-black/[0.06] pt-4">
      <FieldLabel optional>Archivos individuales</FieldLabel>
      <p className="mb-2 text-[12px] text-[#8A8A96]">
        Solo para esta persona. Podés subirlos ahora o después. Si es el mismo para todos, subilo en Archivos globales.
      </p>
      <ul className="divide-y divide-black/[0.06] rounded-xl border border-black/[0.07]">
        {contractor.documents.map(d => {
          const file = value[d.key]
          const covered = d.state === 'loaded'
          return (
            <li key={d.key} className="flex flex-col gap-2 px-3.5 py-2.5 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium text-[#0A0A0F]">{d.label}</p>
                {file ? (
                  <p className="truncate text-[12px] text-[#55555F]">{file.name}</p>
                ) : covered ? (
                  <p className="text-[12px] text-green-700">Cubierto con el archivo global</p>
                ) : null}
              </div>
              <div className="flex items-center gap-1">
                <FilePickButton accept={DOC_ACCEPT} onFile={f => onChange({ ...value, [d.key]: f })} loading={disabled} variant="ghost">
                  <Upload size={13} aria-hidden /> {file ? 'Cambiar' : 'Subir individual'}
                </FilePickButton>
                {file && (
                  <button
                    type="button"
                    disabled={disabled}
                    aria-label={`Quitar ${d.label}`}
                    onClick={() => {
                      const next = { ...value }
                      delete next[d.key]
                      onChange(next)
                    }}
                    className="rounded-lg p-1.5 text-[#55555F] hover:bg-gray-100"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** Los documentos de una persona ya cargada. */
function PersonDocs({
  api,
  contractorId,
  person,
  initialError = '',
  onChanged,
}: {
  api: RosterApi
  contractorId: string
  person: Person
  initialError?: string
  onChanged: () => Promise<void>
}) {
  const [error, setError] = useState(initialError)
  const done = async (r: { ok: true } | { ok: false; error: string }) => {
    setError(r.ok ? '' : r.error)
    if (r.ok) await onChanged()
  }
  return (
    <div className="space-y-3">
      <ErrorNote>{error}</ErrorNote>
      <ul className="divide-y divide-black/[0.06] rounded-xl border border-black/[0.07]">
        {person.documents.map(d => (
          <DocRow
            key={d.key}
            label={d.label}
            doc={d}
            fromCompany={d.source === 'contractor'}
            uploadLabel="Subir individual"
            onPatch={async patch => done(await api.patchPersonDoc(person.id, d.key, patch))}
            onUpload={async file => done(await api.uploadPersonDoc(person.id, d.key, file))}
            onOpen={async () => {
              const err = await openSignedFile(() =>
                d.source === 'contractor' ? api.docUrl(contractorId, d.key) : api.personDocUrl(person.id, d.key),
              )
              setError(err ?? '')
            }}
          />
        ))}
      </ul>
    </div>
  )
}

/** Cuántos documentos tiene al día una persona; abre la carga. */
function PersonDocsButton({ person, onClick }: { person: Person; onClick: () => void }) {
  const loaded = person.documents.filter(d => d.state === 'loaded').length
  const total = person.documents.length
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Documentos de ${person.full_name}: ${loaded} de ${total}`}
      className={cn(
        'inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-semibold',
        loaded === total ? 'bg-green-50 text-green-700 hover:bg-green-100' : 'bg-amber-50 text-amber-700 hover:bg-amber-100',
      )}
    >
      <Paperclip size={12} aria-hidden /> {loaded}/{total}
    </button>
  )
}

/** Botón con la cantidad de adjuntos de una fila. */
function FilesButton({ count, onClick, label }: { count: number; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Archivos de ${label}`}
      className={cn(
        'inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-medium',
        count > 0 ? 'bg-gray-100 text-[#0A0A0F] hover:bg-gray-200' : 'text-[#8A8A96] hover:bg-gray-100',
      )}
    >
      <Paperclip size={12} aria-hidden /> {count > 0 ? count : 'Adjuntar'}
    </button>
  )
}

function FilesModal<T extends { id: string; files?: Attachment[] }>({
  api,
  subjectType,
  subject,
  title,
  onClose,
  onChanged,
  children,
}: {
  api: RosterApi
  subjectType: 'person' | 'vehicle'
  subject: T | null
  title: (s: T) => string
  onClose: () => void
  onChanged: () => Promise<void>
  /** Lo que va arriba de los adjuntos (los documentos de la persona). */
  children?: (s: T) => React.ReactNode
}) {
  return (
    <Modal isOpen={subject !== null} onClose={onClose} title={subject ? title(subject) : ''} className={children ? 'max-w-2xl' : 'max-w-lg'}>
      {subject && (
        <div className="max-h-[70vh] overflow-y-auto pr-1">
          {children?.(subject)}
          <AttachmentsEditor api={api} subjectType={subjectType} subjectId={subject.id} files={subject.files ?? []} onChanged={onChanged} />
        </div>
      )}
      <div className="mt-5 flex justify-end">
        <Btn variant="secondary" onClick={onClose}>
          Listo
        </Btn>
      </div>
    </Modal>
  )
}

// ─── Vehículos ───────────────────────────────────────────────────────────────────────

type VehicleForm = { brand_model: string; plate: string; color: string; insurer: string; day_phases: DayPhases; blocked: boolean; notes: string }

function vehicleForm(v: Vehicle | undefined, defaultDays: DayPhases): VehicleForm {
  return {
    brand_model: v?.brand_model ?? '',
    plate: v?.plate ?? '',
    color: v?.color ?? '',
    insurer: v?.insurer ?? '',
    day_phases: v?.day_phases ?? defaultDays,
    blocked: v?.blocked ?? false,
    notes: v?.notes ?? '',
  }
}

function VehiclesPanel({ contractor, onChanged }: { contractor: Contractor; onChanged: () => Promise<void> }) {
  const { event } = useAccreditationEvent()
  const api = useMemo(() => rosterApi(event.id), [event.id])
  const [editing, setEditing] = useState<Vehicle | 'new' | null>(null)
  const [filesOf, setFilesOf] = useState<string | null>(null)
  const [form, setForm] = useState<VehicleForm>(vehicleForm(undefined, {}))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [panelError, setPanelError] = useState('')

  const open = (v: Vehicle | 'new') => {
    setForm(vehicleForm(v === 'new' ? undefined : v, contractor.day_phases))
    setError('')
    setEditing(v)
  }

  const save = async () => {
    setSaving(true)
    setError('')
    const input: VehicleInput = form
    const r = editing === 'new' ? await api.addVehicle(contractor.id, input) : await api.updateVehicle((editing as Vehicle).id, input)
    setSaving(false)
    if (!r.ok) {
      setError(r.error)
      return
    }
    setEditing(null)
    await onChanged()
  }

  const remove = async (v: Vehicle) => {
    if (!window.confirm(`¿Quitar el vehículo ${v.plate}?`)) return
    const r = await api.removeVehicle(v.id)
    if (r.ok) await onChanged()
  }

  const vehicles = contractor.vehicles ?? []
  return (
    <Panel
      title={`Vehículos (${vehicles.length})`}
      actions={
        <Btn variant="secondary" onClick={() => open('new')}>
          <Plus size={14} aria-hidden /> Agregar vehículo
        </Btn>
      }
    >
      <ErrorNote>{panelError}</ErrorNote>
      {vehicles.length === 0 ? (
        <p className="text-[13px] text-[#8A8A96]">Sin vehículos autorizados.</p>
      ) : (
        <ul className="divide-y divide-black/[0.06] rounded-xl border border-black/[0.07]">
          {vehicles.map(v => (
            <li key={v.id}>
              <div className="flex flex-wrap items-center gap-3 px-3.5 pt-3">
                <span className="rounded-md border-2 border-[#0A0A0F] px-2 py-0.5 font-mono text-[13px] font-bold tracking-wider">{v.plate}</span>
                <span className="text-[13px] text-[#2A2A33]">{[v.brand_model, v.color].filter(Boolean).join(' · ')}</span>
                <DayChips value={v.day_phases} />
                {v.blocked && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600">
                    <Ban size={11} aria-hidden /> Bloqueado
                  </span>
                )}
                <span className="ml-auto whitespace-nowrap">
                  <FilesButton count={v.files?.length ?? 0} onClick={() => setFilesOf(v.id)} label={v.plate} />
                  <button type="button" aria-label={`Editar ${v.plate}`} onClick={() => open(v)} className="rounded-lg p-1.5 text-[#55555F] hover:bg-gray-100">
                    <Pencil size={14} />
                  </button>
                  <button type="button" aria-label={`Quitar ${v.plate}`} onClick={() => void remove(v)} className="rounded-lg p-1.5 text-red-500 hover:bg-red-50">
                    <Trash2 size={14} />
                  </button>
                </span>
              </div>
              <ul>
                <DocRow
                  label={`Seguro del vehículo${v.insurer ? ` (${v.insurer})` : ''}`}
                  doc={v.insurance_doc}
                  onPatch={async patch => {
                    const r = await api.updateVehicle(v.id, { insurance_doc: patch })
                    if (r.ok) await onChanged()
                    else setPanelError(r.error)
                  }}
                  onUpload={async file => {
                    const r = await api.uploadVehicleInsurance(v.id, file)
                    if (r.ok) await onChanged()
                    else setPanelError(r.error)
                  }}
                  onOpen={async () => {
                    const err = await openSignedFile(() => api.vehicleInsuranceUrl(v.id))
                    if (err) setPanelError(err)
                  }}
                />
              </ul>
              {(v.files?.length ?? 0) > 0 && (
                <div className="px-3.5 pb-3">
                  <AttachmentList files={v.files ?? []} api={api} compact />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <Modal isOpen={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'Agregar vehículo' : 'Editar vehículo'} className="max-w-lg">
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="v-plate">Patente</FieldLabel>
              <input
                id="v-plate"
                className={`${inputClass} font-mono uppercase`}
                value={form.plate}
                onChange={e => setForm({ ...form, plate: e.target.value.toUpperCase() })}
              />
            </div>
            <div>
              <FieldLabel htmlFor="v-brand" optional>Marca / modelo</FieldLabel>
              <input id="v-brand" className={inputClass} value={form.brand_model} onChange={e => setForm({ ...form, brand_model: e.target.value })} />
            </div>
            <div>
              <FieldLabel htmlFor="v-color" optional>Color</FieldLabel>
              <input id="v-color" className={inputClass} value={form.color} onChange={e => setForm({ ...form, color: e.target.value })} />
            </div>
            <div>
              <FieldLabel htmlFor="v-insurer" optional>Aseguradora</FieldLabel>
              <input id="v-insurer" className={inputClass} value={form.insurer} onChange={e => setForm({ ...form, insurer: e.target.value })} />
            </div>
          </div>
          <div>
            <FieldLabel>Días en que vale su entrada</FieldLabel>
            <p className="mb-2 text-[12px] text-[#8A8A96]">Vienen de la empresa; cambialos solo si esta persona o vehículo entra otros días.</p>
            <SchedulePicker value={form.day_phases} onChange={day_phases => setForm({ ...form, day_phases })} suggestions={contractor.day_phases} />
          </div>
          <label className="flex items-center gap-2.5 text-[13px] text-[#2A2A33]">
            <Switch checked={form.blocked} onChange={b => setForm({ ...form, blocked: b })} label="Bloquear ingreso" />
            Bloquear ingreso
          </label>
          <div>
            <FieldLabel htmlFor="v-notes" optional>Notas para el control</FieldLabel>
            <input id="v-notes" className={inputClass} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
          </div>
        </div>
        <FormActions onCancel={() => setEditing(null)} onSave={() => void save()} saving={saving} error={error} />
      </Modal>

      <FilesModal
        api={api}
        subjectType="vehicle"
        subject={vehicles.find(v => v.id === filesOf) ?? null}
        title={v => `Archivos del vehículo ${v.plate}`}
        onClose={() => setFilesOf(null)}
        onChanged={onChanged}
      />
    </Panel>
  )
}
