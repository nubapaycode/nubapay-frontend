'use client'

import { Building2, CalendarDays, Car, ChevronRight, FileSpreadsheet, Plus, Search, Users, X } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { useAccreditationEvent } from '@/components/accreditation/AccreditationEventContext'
import { Btn, ErrorNote, Panel, inputClass } from '@/components/accreditation/ui'
import { OrganizerToolHeading } from '@/components/organizer/OrganizerToolHeading'
import { Modal } from '@/components/ui/Modal'
import { Spinner } from '@/components/ui/Spinner'
import { patchAccreditationEvent } from '@/lib/accreditation'
import {
  KIND_LABEL,
  formatDay,
  rosterApi,
  type Contractor,
  type RosterTotals,
} from '@/lib/accreditationRoster'
import { ACCREDITATION_HOME } from '@/lib/modules'

import {
  ContractorFields,
  DocsProgress,
  FormActions,
  emptyContractor,
  type ContractorFormValue,
} from './shared'

/** Empresas del evento con su personal y vehículos: cada empresa se carga en la plataforma. */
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

  return (
    <div className="mx-auto max-w-5xl">
      <OrganizerToolHeading
        title="Personal y vehículos"
        description="Las empresas que trabajan en el evento, con su personal, sus vehículos y la documentación del protocolo. En la puerta se buscan por DNI o patente."
        actions={
          <Btn
              onClick={() => {
                setForm(emptyContractor())
                setFormError('')
                setCreating(true)
              }}
            >
              <Plus size={14} aria-hidden /> Nueva empresa
            </Btn>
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
        <EventDaysPanel />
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
              Creá la empresa con sus datos y después cargá su personal, sus vehículos y la documentación.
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

/** Los días del evento: aparecen como opciones al elegir en qué días vale la entrada de cada uno. */
function EventDaysPanel() {
  const { event, setEvent } = useAccreditationEvent()
  const [days, setDays] = useState<string[]>(event.config?.access_days ?? [])
  const [draft, setDraft] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(days.length === 0)

  const persist = async (next: string[]) => {
    setDays(next)
    setSaving(true)
    setError('')
    const r = await patchAccreditationEvent(event.id, { access_days: next })
    setSaving(false)
    if (r.ok) setEvent(r.data)
    else setError(r.error)
  }

  const add = () => {
    if (!draft) return
    setDraft('')
    void persist(Array.from(new Set([...days, draft])).sort())
  }

  return (
    <Panel
      title="Días del evento"
      description={
        days.length > 0
          ? days.map(formatDay).join(' · ')
          : 'Cargá los días del evento para elegirlos rápido al indicar en qué días vale la entrada de cada persona o vehículo.'
      }
      actions={
        <Btn variant="ghost" onClick={() => setOpen(o => !o)}>
          <CalendarDays size={14} aria-hidden /> {open ? 'Cerrar' : 'Editar'}
        </Btn>
      }
    >
      {open && (
        <div>
          <div className="flex max-w-xs gap-2">
            <input
              type="date"
              className={inputClass}
              value={draft}
              onChange={e => setDraft(e.target.value)}
              aria-label="Agregar un día del evento"
            />
            <Btn variant="secondary" onClick={add} disabled={!draft || saving} aria-label="Agregar día">
              <Plus size={14} aria-hidden />
            </Btn>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {days.map(d => (
              <span key={d} className="inline-flex items-center gap-1 rounded-lg bg-gray-100 px-2 py-1 text-[12px] capitalize text-[#2A2A33]">
                {formatDay(d)}
                <button
                  type="button"
                  aria-label={`Quitar ${formatDay(d)}`}
                  onClick={() => void persist(days.filter(x => x !== d))}
                  className="text-[#8A8A96] hover:text-[#0A0A0F]"
                >
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}
      <ErrorNote>{error}</ErrorNote>
    </Panel>
  )
}
