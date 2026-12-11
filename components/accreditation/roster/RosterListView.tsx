'use client'

import { Building2, Car, ChevronRight, FileSpreadsheet, Plus, Search, Users } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { useAccreditationEvent } from '@/components/accreditation/AccreditationEventContext'
import { Btn, ErrorNote, inputClass } from '@/components/accreditation/ui'
import { OrganizerToolHeading } from '@/components/organizer/OrganizerToolHeading'
import { Modal } from '@/components/ui/Modal'
import { Spinner } from '@/components/ui/Spinner'
import {
  KIND_LABEL,
  rosterApi,
  type Contractor,
  type RosterTotals,
} from '@/lib/accreditationRoster'
import { ACCREDITATION_HOME } from '@/lib/modules'
import { cn } from '@/lib/utils'

import { AttendanceView } from './AttendanceView'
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

  const [tab, setTab] = useState<'companies' | 'attendance'>('companies')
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

      <div className="mb-5 flex gap-6 border-b border-black/[0.08]" role="tablist">
        {(
          [
            ['companies', 'Empresas'],
            ['attendance', 'Asistencia'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={cn(
              '-mb-px border-b-2 px-1 pb-2.5 text-[14px] font-semibold',
              tab === key ? 'border-[#0A0A0F] text-[#0A0A0F]' : 'border-transparent text-[#8A8A96] hover:text-[#0A0A0F]',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'attendance' ? (
        <AttendanceView eventId={event.id} />
      ) : (
        <>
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
        </>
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

