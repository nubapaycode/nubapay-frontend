'use client'

import {
  Ban,
  Car,
  ChevronLeft,
  ChevronRight,
  FileText,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
  Upload,
  X,
  ExternalLink,
  Paperclip,
  Info,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

import { useAccreditationEvent } from '@/components/accreditation/AccreditationEventContext'
import { Btn, ErrorNote, FieldLabel, Switch, inputClass, useConfirm } from '@/components/accreditation/ui'
import { DateTimeField } from '@/components/organizer/DateTimeField'
import { ORGANIZER_MOTION_CSS } from '@/components/organizer/motionStyles'
import { SkeletonRegion } from '@/components/organizer/skeletons'
import { usePageTitleClass } from '@/components/organizer/PageTitleContext'
import { SelectField } from '@/components/ui/SelectField'
import { Skeleton } from '@/components/ui/Skeleton'
import { FaceAvatar } from '@/components/ui/FaceAvatar'
import {
  DOC_GROUP_LABEL,
  KIND_LABEL,
  formatDni,
  openSignedFile,
  rosterApi,
  type Contractor,
  type ContractorDoc,
  type DayPhases,
  type DocInfo,
  type DocPatch,
  type Person,
  type PersonInput,
  type RosterApi,
  type UploadedAs,
  type Vehicle,
  type VehicleInput,
} from '@/lib/accreditationRoster'
import { ACCREDITATION_HOME } from '@/lib/modules'
import { cn } from '@/lib/utils'

import { AttachmentsEditor } from './Attachments'
import { READ_ACCEPT, countText, usePeopleFromDocument } from './PeopleFromDocument'
import {
  ContractorFields,
  DOC_ACCEPT,
  DayChips,
  DocStatePill,
  FilePickButton,
  RosterFormDrawer,
  SchedulePicker,
  contractorToForm,
  type ContractorFormValue,
} from './shared'

type Tab = 'people' | 'vehicles' | 'docs' | 'info'

const card = 'rounded-2xl border border-line bg-white shadow-card'

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '·'
}

/** Mismos días y etapas (sin importar el orden). */
function sameDays(a: DayPhases, b: DayPhases): boolean {
  const key = (v: DayPhases) =>
    Object.keys(v)
      .sort()
      .map(d => `${d}:${[...v[d]].sort().join()}`)
      .join('|')
  return key(a) === key(b)
}

function docsOf(docs: { state: string }[]) {
  const loaded = docs.filter(d => d.state === 'loaded').length
  return { loaded, total: docs.length, complete: docs.length > 0 && loaded === docs.length }
}

export function ContractorDetailView({ contractorId }: { contractorId: string }) {
  const [confirm, confirmDialog] = useConfirm()
  const { event } = useAccreditationEvent()
  const api = useMemo(() => rosterApi(event.id), [event.id])
  const router = useRouter()
  const pageTitleClass = usePageTitleClass()
  const back = `${ACCREDITATION_HOME}/${event.id}/personal`

  const [c, setC] = useState<Contractor | null>(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState<Tab>('people')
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

  const fromDocument = usePeopleFromDocument({ api, contractor: c, onChanged: load })

  if (!c) return error ? <ErrorNote>{error}</ErrorNote> : <DetailSkeleton />

  const people = c.people ?? []
  const vehicles = c.vehicles ?? []
  const blocked = people.filter(p => p.blocked).length + vehicles.filter(v => v.blocked).length
  const peopleWithDocs = people.filter(p => docsOf(p.documents).complete).length
  const docs = c.docs_summary

  const openEdit = () => {
    setForm(contractorToForm(c))
    setFormError('')
    setEditing(true)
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
    const ok = await confirm({
      title: `¿Eliminar ${c.business_name}?`,
      body: 'Se borran la empresa, todo su personal, sus vehículos y la documentación. No se puede deshacer.',
      confirmLabel: 'Eliminar empresa',
    })
    if (!ok) return
    setDeleting(true)
    const r = await api.remove(c.id)
    setDeleting(false)
    if (r.ok) router.push(back)
    else setError(r.error)
  }

  const meta = [c.cuit && `CUIT ${c.cuit}`, c.task, KIND_LABEL[c.kind]].filter(Boolean) as string[]
  const tabs: { key: Tab; label: string; count?: string }[] = [
    { key: 'people', label: 'Personal', count: String(people.length) },
    { key: 'vehicles', label: 'Vehículos', count: String(vehicles.length) },
    { key: 'docs', label: 'Documentación', count: docs.total ? `${docs.loaded}/${docs.total}` : undefined },
    { key: 'info', label: 'Datos' },
  ]

  return (
    <div className="mx-auto max-w-5xl pb-16">
      <style>{ORGANIZER_MOTION_CSS}</style>

      {/* En escritorio se vuelve desde la barra superior. */}
      <Link href={back} className="-ml-1 -mt-5 mb-3 inline-flex h-9 items-center gap-1 pr-3 text-[13px] font-medium text-gray-500 md:hidden">
        <ChevronLeft size={16} aria-hidden /> Empresas
      </Link>

      <header className="nb-rise flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3.5">
          <span
            className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gray-900 text-[15px] font-medium text-white"
            aria-hidden
          >
            {initials(c.business_name)}
          </span>
          <div className="min-w-0">
            <h1 className={cn('break-words text-[20px] font-medium leading-tight tracking-tight text-gray-900 sm:truncate sm:text-[22px] sm:leading-normal', pageTitleClass)}>{c.business_name}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-gray-500">
              {meta.map((m, i) => (
                <span key={m} className="inline-flex items-center gap-2">
                  {i > 0 && <span className="size-[3px] rounded-full bg-gray-300" aria-hidden />}
                  {m}
                </span>
              ))}
              {c.risk_work && <Tag tone="amber">Trabajo de riesgo</Tag>}
              {c.gastronomic && <Tag>Gastronomía</Tag>}
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Btn variant="secondary" onClick={openEdit} className="max-sm:h-10 max-sm:flex-1">
            <Pencil size={14} strokeWidth={1.75} aria-hidden /> Editar datos
          </Btn>
          <MoreMenu label={`Más acciones de ${c.business_name}`}>
            {close => (
              <button
                type="button"
                role="menuitem"
                disabled={deleting}
                onClick={() => {
                  close()
                  void remove()
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] text-red-600 hover:bg-red-50"
              >
                <Trash2 size={14} strokeWidth={1.75} aria-hidden /> Eliminar empresa
              </button>
            )}
          </MoreMenu>
        </div>
      </header>
      <div className="mt-4">
        <ErrorNote>{error}</ErrorNote>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2 sm:gap-3 lg:grid-cols-4">
        <Stat
          icon={Users}
          label="Personal"
          value={String(people.length)}
          detail={people.length === 0 ? 'Todavía no cargaron a nadie' : `${peopleWithDocs} con documentos al día`}
          onClick={() => setTab('people')}
          index={0}
        />
        <Stat
          icon={Car}
          label="Vehículos"
          value={String(vehicles.length)}
          detail={
            vehicles.length === 0
              ? 'Sin vehículos autorizados'
              : `${vehicles.filter(v => v.insurance_doc.state === 'loaded').length} con seguro cargado`
          }
          onClick={() => setTab('vehicles')}
          index={1}
        />
        <Stat
          icon={FileText}
          label="Documentación"
          value={docs.total ? `${docs.loaded}/${docs.total}` : '—'}
          detail={docs.complete ? 'Completa' : docs.total ? `Faltan ${docs.total - docs.loaded}` : 'Sin documentos pedidos'}
          tone={docs.total === 0 ? undefined : docs.complete ? 'green' : 'amber'}
          progress={docs.total ? docs.loaded / docs.total : undefined}
          onClick={() => setTab('docs')}
          index={2}
        />
        <div className={cn(card, 'nb-rise col-span-3 p-3.5 sm:p-4 lg:col-span-1')} style={{ animationDelay: '180ms' }}>
          <p className="text-[12px] text-gray-500">Entrada válida</p>
          <div className="mt-2">
            <DayChips value={c.day_phases} />
          </div>
          {blocked > 0 && (
            <p className="mt-2 inline-flex items-center gap-1 text-[12px] text-red-600">
              <Ban size={12} aria-hidden /> {blocked} con ingreso bloqueado
            </p>
          )}
        </div>
      </div>

      <div role="tablist" aria-label="Secciones de la empresa" className="-mx-4 mt-6 flex gap-1 overflow-x-auto border-b border-gray-200 px-4 [scrollbar-width:none] sm:mx-0 sm:mt-8 sm:px-0 [&::-webkit-scrollbar]:hidden">
        {tabs.map(t => {
          const active = tab === t.key
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.key)}
              className={cn(
                '-mb-px flex shrink-0 items-center gap-2 border-b-2 px-2.5 pb-3 pt-1 text-[14px] sm:px-3 sm:pb-2.5 sm:text-[13px] transition-colors',
                active ? 'border-gray-900 font-medium text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-900',
              )}
            >
              {t.label}
              {t.count !== undefined && (
                <span
                  className={cn(
                    'rounded-md px-1.5 text-[11px] font-medium tabular-nums',
                    active ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-500',
                  )}
                >
                  {t.count}
                </span>
              )}
            </button>
          )
        })}
      </div>

      <AiLoadsNotice contractor={c} />
      {fromDocument.ui}

      <div className="mt-5" role="tabpanel">
        {tab === 'people' && (
          <PeoplePanel contractor={c} onChanged={load} onReadFile={fromDocument.readNew} reading={fromDocument.busy} />
        )}
        {tab === 'vehicles' && (
          <VehiclesPanel contractor={c} onChanged={load} onReadFile={fromDocument.readNew} reading={fromDocument.busy} />
        )}
        {tab === 'docs' && <DocumentsPanel contractor={c} onChange={setC} onChanged={load} onUploaded={fromDocument.readUploaded} />}
        {tab === 'info' && <InfoPanel contractor={c} onEdit={openEdit} />}
      </div>

      <RosterFormDrawer
        open={editing}
        onClose={() => setEditing(false)}
        title="Datos de la empresa"
        onSave={() => void saveContractor()}
        saving={saving}
        error={formError}
        saveLabel="Guardar cambios"
        wide
      >
        {form && <ContractorFields value={form} onChange={setForm} />}
      </RosterFormDrawer>
      {confirmDialog}
    </div>
  )
}

/** Personal y vehículos cargados con AI que esperan la aprobación de Nubapay, o que se rechazaron. */
function AiLoadsNotice({ contractor }: { contractor: Contractor }) {
  const loads = contractor.ai_loads ?? []
  const pending = loads.filter(l => l.status === 'pending')
  const waiting = countText(
    pending.reduce((n, l) => n + l.pending_people, 0),
    pending.reduce((n, l) => n + l.pending_vehicles, 0),
  )
  const rejected = loads.filter(l => l.rejected_people + l.rejected_vehicles > 0)
  if (pending.length === 0 && rejected.length === 0) return null
  return (
    <div className="mt-4 space-y-2 text-[12.5px]">
      {pending.length > 0 && (
        <p className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-amber-800">
          <span className="font-medium">Pendiente de aprobación.</span>{' '}
          {waiting
            ? `Nubapay tiene que revisar lo cargado con AI (${waiting}). Hasta entonces no figura habilitado en el control de acceso.`
            : 'Nubapay tiene que aprobar el vencimiento que leyó la AI.'}
        </p>
      )}
      {rejected.map(l => (
        <p key={l.id} className="rounded-xl bg-red-50 px-3.5 py-2.5 text-red-700">
          <span className="font-medium">Rechazado en la revisión:</span> {countText(l.rejected_people, l.rejected_vehicles)}
          {l.file_name && ` de ${l.file_name}`}. {l.review_note ?? 'Quitá esos datos o cargalos de nuevo corregidos.'}
        </p>
      ))}
    </div>
  )
}

export function ApprovalTag({ approval }: { approval: Person['approval'] }) {
  if (approval !== 'pending' && approval !== 'rejected') return null
  return (
    <span
      className={cn(
        'inline-flex shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-medium',
        approval === 'pending' ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-700',
      )}
    >
      {approval === 'pending' ? 'Pendiente de aprobación' : 'Rechazado'}
    </span>
  )
}

// ─── Piezas ──────────────────────────────────────────────────────────────────────────

function Tag({ children, tone = 'gray' }: { children: ReactNode; tone?: 'gray' | 'amber' }) {
  return (
    <span
      className={cn(
        'rounded-md px-1.5 py-0.5 text-[11px] font-medium',
        tone === 'amber' ? 'bg-amber-50 text-amber-700' : 'bg-gray-100 text-gray-600',
      )}
    >
      {children}
    </span>
  )
}

function Stat({
  icon: Icon,
  label,
  value,
  detail,
  tone,
  progress,
  onClick,
  index,
}: {
  icon: typeof Users
  label: string
  value: string
  detail: string
  tone?: 'green' | 'amber'
  progress?: number
  onClick: () => void
  index: number
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(card, 'nb-rise group min-w-0 px-2.5 py-3 text-left sm:p-4 transition-colors hover:border-gray-300')}
      style={{ animationDelay: `${index * 60}ms` }}
    >
      <span className="flex items-center justify-between gap-1 text-[11px] text-gray-500 sm:text-[12px]">
        <span className="truncate">{label}</span>
        <Icon size={15} strokeWidth={1.75} className="hidden shrink-0 text-gray-400 sm:block transition-colors group-hover:text-gray-900" aria-hidden />
      </span>
      <span className="mt-1 block text-[20px] font-medium tabular-nums sm:mt-1.5 sm:text-[22px] tracking-tight text-gray-900">{value}</span>
      {progress !== undefined && (
        <span className="mt-2 block h-1 overflow-hidden rounded-full bg-gray-100">
          <span
            className={cn('block h-full rounded-full transition-[width] duration-700 ease-out', tone === 'green' ? 'bg-green-600' : 'bg-amber-500')}
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </span>
      )}
      <span
        className={cn(
          'mt-1.5 hidden text-[12px] sm:block',
          tone === 'green' ? 'text-green-700' : 'text-gray-500',
        )}
      >
        {detail}
      </span>
    </button>
  )
}

/** Menú ··· que se dibuja por encima de todo (no lo recorta la tabla). */
function MoreMenu({ label, children, size = 'md' }: { label: string; children: (close: () => void) => ReactNode; size?: 'md' | 'sm' }) {
  const ref = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null)
  const close = () => setPos(null)
  useEffect(() => {
    if (!pos) return
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node
      if (!ref.current?.contains(t) && !menuRef.current?.contains(t)) setPos(null)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setPos(null)
    const onScroll = () => setPos(null)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onScroll, true)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onScroll, true)
    }
  }, [pos])
  return (
    <>
      <button
        ref={ref}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={pos !== null}
        onClick={e => {
          e.stopPropagation()
          if (pos) return setPos(null)
          const r = ref.current!.getBoundingClientRect()
          setPos({ top: r.bottom + 6, right: window.innerWidth - r.right })
        }}
        className={cn(
          'flex items-center justify-center rounded-xl text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900',
          size === 'sm' ? 'size-8' : 'size-9 border border-gray-200 bg-white',
        )}
      >
        <MoreHorizontal size={16} strokeWidth={1.75} aria-hidden />
      </button>
      {pos &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            onClick={e => e.stopPropagation()}
            style={{ top: pos.top, right: pos.right }}
            className="fixed z-[1000] min-w-[190px] rounded-xl border border-gray-200 bg-white p-1 shadow-[0_12px_32px_-8px_rgba(16,24,40,0.2)]"
          >
            {children(close)}
          </div>,
          document.body,
        )}
    </>
  )
}

function Toolbar({
  search,
  onSearch,
  placeholder,
  children,
  action,
}: {
  search: string
  onSearch: (v: string) => void
  placeholder: string
  children?: ReactNode
  action: ReactNode
}) {
  return (
    <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
      <label className="relative flex-1 sm:max-w-xs">
        <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden />
        <input
          type="search"
          value={search}
          onChange={e => onSearch(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          className="h-11 w-full rounded-xl border border-gray-200 bg-white pl-9 pr-3 text-[16px] sm:h-9 sm:text-[13px] text-gray-900 outline-none placeholder:text-gray-400 focus:border-gray-900 focus:ring-4 focus:ring-gray-900/5"
        />
      </label>
      {children && <div className="flex flex-wrap items-center gap-1.5 sm:flex-1">{children}</div>}
      <div className="sm:ml-auto max-sm:[&>button]:h-11 max-sm:[&>button]:w-full">{action}</div>
    </div>
  )
}

function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-[12.5px] sm:h-8 font-medium transition-colors',
        active ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 hover:text-gray-900',
      )}
    >
      {children}
    </button>
  )
}

function EmptyState({ icon: Icon, title, body, action }: { icon: typeof Users; title: string; body: string; action?: ReactNode }) {
  return (
    <div className={cn(card, 'flex flex-col items-center px-6 py-14 text-center')}>
      <span className="flex size-11 items-center justify-center rounded-2xl bg-gray-100 text-gray-500">
        <Icon size={20} strokeWidth={1.75} aria-hidden />
      </span>
      <p className="mt-3 text-[14px] font-medium text-gray-900">{title}</p>
      <p className="mt-1 max-w-sm text-[13px] text-gray-500">{body}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

function DocsMeter({ loaded, total }: { loaded: number; total: number }) {
  if (total === 0) return <span className="text-[12px] text-gray-400">—</span>
  const done = loaded === total
  return (
    <span className="inline-flex items-center gap-2">
      <span className="h-1 w-12 overflow-hidden rounded-full bg-gray-100">
        <span
          className={cn('block h-full rounded-full', done ? 'bg-green-600' : 'bg-amber-500')}
          style={{ width: `${(loaded / total) * 100}%` }}
        />
      </span>
      <span className={cn('text-[12px] tabular-nums', done ? 'text-green-700' : 'text-gray-500')}>
        {loaded}/{total}
      </span>
    </span>
  )
}

function DrawerSection({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="border-t border-gray-100 pt-5 first:border-t-0 first:pt-0">
      <p className="text-[13px] font-medium text-gray-900">{title}</p>
      {hint && <p className="mt-0.5 text-[12px] text-gray-500">{hint}</p>}
      <div className="mt-3 space-y-4">{children}</div>
    </section>
  )
}

function DetailSkeleton() {
  return (
    <SkeletonRegion label="Cargando la empresa" className="mx-auto max-w-5xl">
      <div className="flex items-start gap-3.5">
        <Skeleton className="size-12 rounded-2xl" />
        <div className="space-y-2 pt-1">
          <Skeleton className="h-5 w-56" />
          <Skeleton className="h-3.5 w-80" />
        </div>
      </div>
      <div className="mt-5 grid grid-cols-3 gap-2 sm:gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map(i => (
          <div key={i} className={cn(card, 'space-y-2.5 p-3 sm:p-4', i === 3 && 'col-span-3 lg:col-span-1')}>
            <Skeleton className="h-3 w-full max-w-20" />
            <Skeleton className="h-6 w-12" />
            <Skeleton className="hidden h-3 w-full max-w-32 sm:block" />
          </div>
        ))}
      </div>
      <div className="mt-8 flex gap-5 border-b border-gray-200 pb-2.5">
        {[64, 72, 104, 44].map(w => (
          <Skeleton key={w} className="h-4" style={{ width: w }} />
        ))}
      </div>
      <div className={cn(card, 'mt-5 divide-y divide-gray-100')}>
        {[0, 1, 2, 3, 4].map(i => (
          <div key={i} className="flex items-center gap-3 px-4 py-3.5">
            <Skeleton className="size-8 rounded-full" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-40" />
              <Skeleton className="h-3 w-24" />
            </div>
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="h-3.5 w-16" />
          </div>
        ))}
      </div>
    </SkeletonRegion>
  )
}

// ─── Datos ───────────────────────────────────────────────────────────────────────────

function InfoPanel({ contractor: c, onEdit }: { contractor: Contractor; onEdit: () => void }) {
  const rows: { label: string; value: ReactNode }[] = [
    { label: 'Razón social', value: c.business_name },
    { label: 'CUIT', value: c.cuit },
    { label: 'Tarea en el evento', value: c.task },
    { label: 'Tipo de contratación', value: KIND_LABEL[c.kind] },
    { label: 'Trabajo de riesgo', value: c.risk_work ? 'Sí' : 'No' },
    { label: 'Gastronomía', value: c.gastronomic ? 'Sí' : 'No' },
    { label: 'Días de entrada', value: <DayChips value={c.day_phases} /> },
  ]
  const manager = [
    { label: 'Nombre', value: c.manager_name },
    { label: 'Teléfono', value: c.manager_phone },
    { label: 'Email', value: c.manager_email },
  ]
  const list = (items: { label: string; value: ReactNode }[]) => (
    <dl className="divide-y divide-gray-100">
      {items.map(r => (
        <div key={r.label} className="grid gap-0.5 px-4 py-3 sm:gap-1 sm:px-5 sm:grid-cols-[200px_1fr] sm:gap-4">
          <dt className="text-[13px] text-gray-500">{r.label}</dt>
          <dd className="min-w-0 break-words text-[13px] text-gray-900">{r.value || <span className="text-gray-400">—</span>}</dd>
        </div>
      ))}
    </dl>
  )
  return (
    <div className="space-y-4">
      <section className={card}>
        <header className="flex items-center justify-between gap-3 border-b border-gray-100 px-5 py-3.5">
          <h2 className="text-[14px] font-medium text-gray-900">Empresa</h2>
          <Btn variant="secondary" onClick={onEdit}>
            <Pencil size={14} strokeWidth={1.75} aria-hidden /> Editar
          </Btn>
        </header>
        {list(rows)}
      </section>
      <section className={card}>
        <header className="border-b border-gray-100 px-5 py-3.5">
          <h2 className="text-[14px] font-medium text-gray-900">Responsable en el predio</h2>
          <p className="mt-0.5 text-[12px] text-gray-500">A quién llamar si hay un problema con su personal durante el evento.</p>
        </header>
        {list(manager)}
      </section>
      {c.notes && (
        <section className={cn(card, 'px-5 py-4')}>
          <h2 className="text-[14px] font-medium text-gray-900">Notas</h2>
          <p className="mt-1.5 whitespace-pre-line text-[13px] text-gray-600">{c.notes}</p>
        </section>
      )}
    </div>
  )
}

// ─── Documentación ───────────────────────────────────────────────────────────────────

function DocumentsPanel({
  contractor,
  onChange,
  onChanged,
  onUploaded,
}: {
  contractor: Contractor
  onChange: (c: Contractor) => void
  onChanged: () => Promise<void>
  /** Se subió un documento global o un adjunto: se lee si puede traer personal o vehículos. */
  onUploaded: (file: File, stored: UploadedAs) => void
}) {
  const { event } = useAccreditationEvent()
  const api = useMemo(() => rosterApi(event.id), [event.id])
  const [error, setError] = useState('')

  const groups = useMemo(() => {
    const map = new Map<string, ContractorDoc[]>()
    for (const d of contractor.documents) map.set(d.group, [...(map.get(d.group) ?? []), d])
    return Array.from(map.entries())
  }, [contractor.documents])

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-xl bg-gray-50 px-3.5 py-2.5 text-[12.5px] text-gray-600">
        <Info size={14} className="mt-0.5 shrink-0 text-gray-400" aria-hidden />
        Los archivos globales valen para todo el personal de la empresa. Si un documento es distinto para cada persona, subilo en su ficha
        desde Personal. Al subir un archivo leemos el personal y los vehículos que figuran, para que los agregues sin cargarlos a mano.
      </p>
      <ErrorNote>{error}</ErrorNote>
      {groups.map(([group, docs], gi) => {
        const s = docsOf(docs)
        return (
          <section key={group} className={cn(card, 'nb-rise overflow-hidden')} style={{ animationDelay: `${gi * 60}ms` }}>
            <header className="flex items-center justify-between gap-3 border-b border-gray-100 px-5 py-3.5">
              <h2 className="text-[14px] font-medium text-gray-900">{DOC_GROUP_LABEL[group] ?? group}</h2>
              <DocsMeter loaded={s.loaded} total={s.total} />
            </header>
            <ul className="divide-y divide-gray-100">
              {docs.map(d => (
                <DocRow
                  key={d.key}
                  label={d.label}
                  doc={d}
                  uploadLabel="Subir"
                  hint={individualHint(contractor, d.key)}
                  coveredIndividually={
                    d.state !== 'loaded' &&
                    (contractor.people?.length ?? 0) > 0 &&
                    individualCount(contractor, d.key) === contractor.people?.length
                  }
                  onPatch={async patch => {
                    const r = await api.patchDoc(contractor.id, d.key, patch)
                    if (r.ok) onChange(r.data)
                    else setError(r.error)
                  }}
                  onUpload={async file => {
                    const r = await api.uploadDoc(contractor.id, d.key, file)
                    if (r.ok) {
                      onChange(r.data)
                      onUploaded(file, { docKey: d.key })
                    } else setError(r.error)
                  }}
                  onOpen={async () => {
                    const err = await openSignedFile(() => api.docUrl(contractor.id, d.key))
                    if (err) setError(err)
                  }}
                />
              ))}
            </ul>
          </section>
        )
      })}
      <section className={cn(card, 'px-5 py-4')}>
        <h2 className="text-[14px] font-medium text-gray-900">Otros archivos</h2>
        <p className="mt-0.5 text-[12px] text-gray-500">
          Listados en Excel, constancias, pólizas de vehículos u otros archivos. No cambian si la empresa está habilitada.
        </p>
        <div className="mt-3">
          <AttachmentsEditor
            api={api}
            subjectType="contractor"
            subjectId={contractor.id}
            files={contractor.files ?? []}
            onChanged={onChanged}
            onUploaded={(file, attachmentId) => onUploaded(file, { attachmentId })}
            placeholder="Descripción (opcional): constancia, póliza…"
          />
        </div>
      </section>
    </div>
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
  const [confirm, confirmDialog] = useConfirm()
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
          <span className="text-[13px] font-medium text-gray-900">{label}</span>
          <DocStatePill state={coveredIndividually ? 'loaded' : doc.state} />
          {fromCompany && <span className="text-[11px] text-gray-500">con el archivo global</span>}
        </div>
        {hint && <p className="mt-0.5 text-[12px] text-gray-500">{hint}</p>}
        {doc.has_file && (
          <button
            type="button"
            onClick={() => void run(onOpen)}
            className="mt-1 inline-flex max-w-full items-center gap-1 truncate text-[12px] text-gray-500 underline-offset-2 hover:underline"
          >
            <Paperclip size={12} aria-hidden /> {doc.file_name ?? 'Archivo'} <ExternalLink size={11} aria-hidden />
          </button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {own && (
          <label className="flex items-center gap-1.5 text-[12px] text-gray-500">
            Vence
            <span className="w-[140px]">
              <DateTimeField
                mode="date"
                size="sm"
                value={doc.expires_on ?? ''}
                onChange={v => void run(() => onPatch({ expires_on: v || null }))}
                disabled={busy}
                placeholder="Sin fecha"
                ariaLabel={`Vencimiento de ${label}`}
              />
            </span>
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
            onClick={async () => {
              if (
                await confirm({
                  title: `¿Quitar el archivo de “${label}”?`,
                  body: 'El documento queda como pendiente.',
                  confirmLabel: 'Quitar',
                })
              )
                void run(() => onPatch({ remove_file: true }))
            }}
            className="rounded-lg p-1.5 text-red-500 hover:bg-red-50"
          >
            <Trash2 size={14} />
          </button>
        )}
      </div>
      {confirmDialog}
    </li>
  )
}

// ─── Personal ────────────────────────────────────────────────────────────────────────

type PersonForm = {
  full_name: string
  dni: string
  role: string
  insurance_type: '' | 'ART' | 'AP'
  insurer: string
  day_phases: DayPhases
  blocked: boolean
  notes: string
}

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

type PeopleFilter = 'all' | 'pending' | 'blocked'

function PeoplePanel({
  contractor,
  onChanged,
  onReadFile,
  reading,
}: {
  contractor: Contractor
  onChanged: () => Promise<void>
  /** Lee el personal y los vehículos de un documento o planilla. */
  onReadFile: (file: File) => void
  reading: boolean
}) {
  const [confirm, confirmDialog] = useConfirm()
  const { event } = useAccreditationEvent()
  const api = useMemo(() => rosterApi(event.id), [event.id])
  const [editing, setEditing] = useState<Person | 'new' | null>(null)
  const [form, setForm] = useState<PersonForm>(personForm(undefined, {}))
  /** Archivos elegidos al agregar a alguien; se suben apenas se crea. */
  const [staged, setStaged] = useState<Record<string, File>>({})
  const [docsError, setDocsError] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<PeopleFilter>('all')

  const open = (p: Person | 'new') => {
    setForm(personForm(p === 'new' ? undefined : p, contractor.day_phases))
    setStaged({})
    setError('')
    setDocsError('')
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
    if (failed.length > 0) {
      // La persona ya quedó creada: queda abierta su ficha para reintentar lo que no subió.
      setForm(personForm(r.data.person, contractor.day_phases))
      setDocsError(`Se agregó a ${r.data.person.full_name}, pero no se pudo subir: ${failed.join(' · ')}`)
      setEditing(r.data.person)
      return
    }
    setEditing(null)
  }

  const remove = async (p: Person) => {
    if (
      !(await confirm({
        title: `¿Quitar a ${p.full_name}?`,
        body: 'Sale de la nómina y su DNI deja de encontrarse en el control.',
        confirmLabel: 'Quitar',
      }))
    )
      return
    const r = await api.removePerson(p.id)
    if (r.ok) {
      setEditing(null)
      await onChanged()
    }
  }

  const people = contractor.people ?? []
  const q = search.trim().toLowerCase()
  const visible = people.filter(p => {
    if (filter === 'pending' && docsOf(p.documents).complete) return false
    if (filter === 'blocked' && !p.blocked) return false
    if (!q) return true
    return p.full_name.toLowerCase().includes(q) || p.dni.includes(q.replace(/\D/g, '') || q) || (p.role ?? '').toLowerCase().includes(q)
  })
  const pendingCount = people.filter(p => !docsOf(p.documents).complete).length
  const blockedCount = people.filter(p => p.blocked).length
  // La persona con sus documentos al día (cambian al subir un archivo con el formulario abierto).
  const editedPerson = editing && editing !== 'new' ? people.find(p => p.id === editing.id) : undefined
  const addBtn = (
    <div className="flex flex-wrap items-center justify-center gap-2 max-sm:[&>*]:h-11 max-sm:[&>*]:flex-1">
      <FilePickButton accept={READ_ACCEPT} onFile={onReadFile} loading={reading}>
        <Upload size={14} aria-hidden /> Cargar desde archivo
      </FilePickButton>
      <Btn onClick={() => open('new')}>
        <Plus size={14} aria-hidden /> Agregar persona
      </Btn>
    </div>
  )

  return (
    <>
      {people.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Sin personal cargado"
          body="Agregá a cada persona que va a entrar al predio con su DNI. El control de acceso la encuentra por ese número."
          action={addBtn}
        />
      ) : (
        <>
          <Toolbar search={search} onSearch={setSearch} placeholder="Buscar por nombre, DNI o puesto" action={addBtn}>
            <Pill active={filter === 'all'} onClick={() => setFilter('all')}>
              Todos
            </Pill>
            {pendingCount > 0 && (
              <Pill active={filter === 'pending'} onClick={() => setFilter('pending')}>
                Documentos pendientes <span className="tabular-nums opacity-70">{pendingCount}</span>
              </Pill>
            )}
            {blockedCount > 0 && (
              <Pill active={filter === 'blocked'} onClick={() => setFilter('blocked')}>
                Bloqueados <span className="tabular-nums opacity-70">{blockedCount}</span>
              </Pill>
            )}
          </Toolbar>
          <div className={cn(card, 'overflow-hidden')}>
            <div className="hidden grid-cols-[minmax(0,2fr)_110px_minmax(0,1.2fr)_minmax(0,1.4fr)_96px_40px] gap-4 border-b border-gray-100 px-4 py-2.5 text-[12px] text-gray-500 md:grid">
              <span>Persona</span>
              <span>DNI</span>
              <span>Seguro</span>
              <span>Días</span>
              <span>Documentos</span>
              <span />
            </div>
            {visible.length === 0 ? (
              <p className="px-4 py-10 text-center text-[13px] text-gray-500">Nadie coincide con la búsqueda.</p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {visible.map((p, i) => {
                  const d = docsOf(p.documents)
                  const insurance = [p.insurance_type, p.insurer].filter(Boolean).join(' · ')
                  return (
                    <li
                      key={p.id}
                      className={cn(
                        'nb-row group grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 transition-colors hover:bg-gray-50 md:grid-cols-[minmax(0,2fr)_110px_minmax(0,1.2fr)_minmax(0,1.4fr)_96px_40px]',
                        p.blocked && 'bg-red-50/40 hover:bg-red-50/70',
                      )}
                      style={{ animationDelay: `${Math.min(i, 12) * 25}ms` }}
                      onClick={() => open(p)}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <FaceAvatar seed={p.full_name} size={32} />
                        <span className="min-w-0">
                          <button
                            type="button"
                            className="block max-w-full break-words text-left text-[15px] font-medium leading-snug text-gray-900 hover:underline md:truncate md:text-[13px]"
                            onClick={e => {
                              e.stopPropagation()
                              open(p)
                            }}
                          >
                            {p.full_name}
                          </button>
                          <span className="flex items-center gap-1.5 truncate text-[12px] text-gray-500">
                            <ApprovalTag approval={p.approval} />
                            {p.blocked && (
                              <span className="inline-flex items-center gap-1 text-red-600">
                                <Ban size={11} aria-hidden /> Bloqueado
                              </span>
                            )}
                            <span className="truncate tabular-nums md:hidden">DNI {formatDni(p.dni)}</span>
                            {p.role && <span className="hidden truncate md:inline">{p.role}</span>}
                          </span>
                        </span>
                      </span>
                      {/* Celular: puesto y seguro debajo del nombre, y los días solo si no son los de la empresa. */}
                      <span className="order-last col-span-2 space-y-1.5 pl-11 text-[12.5px] text-gray-600 md:hidden">
                        {p.role && <span className="block break-words">{p.role}</span>}
                        <span className="block">Seguro: {insurance || <span className="text-amber-700">sin datos</span>}</span>
                        {!sameDays(p.day_phases, contractor.day_phases) && <DayChips value={p.day_phases} />}
                      </span>
                      <span className="hidden text-[13px] tabular-nums text-gray-700 md:block">{formatDni(p.dni)}</span>
                      <span className="hidden truncate text-[13px] md:block">
                        {insurance || <span className="text-amber-700">Sin datos</span>}
                      </span>
                      <span className="hidden md:block">
                        <DayChips value={p.day_phases} />
                      </span>
                      <span className="justify-self-end md:justify-self-start">
                        <DocsMeter loaded={d.loaded} total={d.total} />
                      </span>
                      <span className="hidden justify-self-end md:block">
                        <ChevronRight size={15} className="text-gray-300 transition-colors group-hover:text-gray-500" aria-hidden />
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </>
      )}

      <RosterFormDrawer
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Agregar persona' : (editedPerson?.full_name ?? 'Editar persona')}
        subtitle={contractor.business_name}
        onSave={() => void save()}
        saving={saving}
        error={error}
        saveLabel={editing === 'new' ? 'Agregar persona' : 'Guardar cambios'}
        wide
        footerStart={
          editedPerson && (
            <button
              type="button"
              onClick={() => void remove(editedPerson)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-[13px] font-medium text-red-600 hover:bg-red-50"
            >
              <Trash2 size={14} strokeWidth={1.75} aria-hidden /> Quitar
            </button>
          )
        }
      >
        <div className="space-y-6">
          <DrawerSection title="Datos">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="p-name">Apellido y nombre</FieldLabel>
                <input
                  id="p-name"
                  className={inputClass}
                  value={form.full_name}
                  onChange={e => setForm({ ...form, full_name: e.target.value })}
                />
              </div>
              <div>
                <FieldLabel htmlFor="p-dni">DNI</FieldLabel>
                <input
                  id="p-dni"
                  inputMode="numeric"
                  className={inputClass}
                  value={form.dni}
                  onChange={e => setForm({ ...form, dni: e.target.value })}
                />
              </div>
            </div>
            <div>
              <FieldLabel htmlFor="p-role" optional>
                Puesto / tareas en el evento
              </FieldLabel>
              <input id="p-role" className={inputClass} value={form.role} onChange={e => setForm({ ...form, role: e.target.value })} />
            </div>
            <div className="grid gap-4 sm:grid-cols-[130px_1fr]">
              <div>
                <FieldLabel htmlFor="p-ins">Seguro</FieldLabel>
                <SelectField
                  id="p-ins"
                  value={form.insurance_type}
                  placeholder="—"
                  options={[
                    { value: '', label: '—' },
                    { value: 'ART', label: 'ART' },
                    { value: 'AP', label: 'AP' },
                  ]}
                  onChange={v => setForm({ ...form, insurance_type: v as PersonForm['insurance_type'] })}
                />
              </div>
              <div>
                <FieldLabel htmlFor="p-insurer">Aseguradora</FieldLabel>
                <input
                  id="p-insurer"
                  className={inputClass}
                  value={form.insurer}
                  onChange={e => setForm({ ...form, insurer: e.target.value })}
                />
              </div>
            </div>
          </DrawerSection>
          <DrawerSection title="Ingreso" hint="Los días vienen de la empresa; cambialos solo si esta persona entra otros días.">
            <SchedulePicker
              value={form.day_phases}
              onChange={day_phases => setForm({ ...form, day_phases })}
              suggestions={contractor.day_phases}
            />
            <label className="flex items-center gap-2.5 text-[13px] text-gray-700">
              <Switch checked={form.blocked} onChange={v => setForm({ ...form, blocked: v })} label="Bloquear ingreso" />
              Bloquear ingreso
            </label>
            <div>
              <FieldLabel htmlFor="p-notes" optional>
                Notas para el control
              </FieldLabel>
              <input id="p-notes" className={inputClass} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
            </div>
          </DrawerSection>
          {editing === 'new' && <StagedDocs contractor={contractor} value={staged} onChange={setStaged} disabled={saving} />}
          {editedPerson && (
            <>
              <DrawerSection title="Archivos individuales" hint="Solo para esta persona. Se guardan apenas los subís.">
                <PersonDocs
                  key={editedPerson.id}
                  api={api}
                  contractorId={contractor.id}
                  person={editedPerson}
                  initialError={docsError}
                  onChanged={onChanged}
                />
              </DrawerSection>
              <DrawerSection title="Otros archivos" hint="Adjuntos opcionales para revisar. No cambian si está habilitado.">
                <AttachmentsEditor
                  api={api}
                  subjectType="person"
                  subjectId={editedPerson.id}
                  files={editedPerson.files ?? []}
                  onChanged={onChanged}
                />
              </DrawerSection>
            </>
          )}
        </div>
      </RosterFormDrawer>
      {confirmDialog}
    </>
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
    <div className="border-t border-gray-100 pt-5">
      <p className="text-[13px] font-medium text-gray-900">
        Archivos individuales <span className="font-normal text-gray-400">· opcional</span>
      </p>
      <p className="mb-3 mt-0.5 text-[12px] text-gray-500">
        Solo para esta persona. Podés subirlos ahora o después. Si es el mismo para todos, subilo en Archivos globales.
      </p>
      <ul className="divide-y divide-gray-100 rounded-xl border border-line">
        {contractor.documents.map(d => {
          const file = value[d.key]
          const covered = d.state === 'loaded'
          return (
            <li key={d.key} className="flex flex-col gap-2 px-3.5 py-2.5 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium text-gray-900">{d.label}</p>
                {file ? (
                  <p className="truncate text-[12px] text-gray-500">{file.name}</p>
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
                    className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100"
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
      <ul className="divide-y divide-gray-100 rounded-xl border border-line">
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

// ─── Vehículos ───────────────────────────────────────────────────────────────────────

type VehicleForm = {
  brand_model: string
  plate: string
  color: string
  insurer: string
  day_phases: DayPhases
  blocked: boolean
  notes: string
}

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

function VehiclesPanel({
  contractor,
  onChanged,
  onReadFile,
  reading,
}: {
  contractor: Contractor
  onChanged: () => Promise<void>
  /** Lee el personal y los vehículos de un documento o planilla. */
  onReadFile: (file: File) => void
  reading: boolean
}) {
  const [confirm, confirmDialog] = useConfirm()
  const { event } = useAccreditationEvent()
  const api = useMemo(() => rosterApi(event.id), [event.id])
  const [editing, setEditing] = useState<Vehicle | 'new' | null>(null)
  const [form, setForm] = useState<VehicleForm>(vehicleForm(undefined, {}))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [docError, setDocError] = useState('')
  const [search, setSearch] = useState('')

  const open = (v: Vehicle | 'new') => {
    setForm(vehicleForm(v === 'new' ? undefined : v, contractor.day_phases))
    setError('')
    setDocError('')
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
    if (
      !(await confirm({
        title: `¿Quitar el vehículo ${v.plate}?`,
        body: 'Su patente deja de encontrarse en el control.',
        confirmLabel: 'Quitar',
      }))
    )
      return
    const r = await api.removeVehicle(v.id)
    if (r.ok) {
      setEditing(null)
      await onChanged()
    }
  }

  const vehicles = contractor.vehicles ?? []
  const q = search.trim().toLowerCase()
  const visible = q
    ? vehicles.filter(
        v =>
          v.plate.toLowerCase().includes(q) || (v.brand_model ?? '').toLowerCase().includes(q) || (v.color ?? '').toLowerCase().includes(q),
      )
    : vehicles
  const editedVehicle = editing && editing !== 'new' ? vehicles.find(v => v.id === editing.id) : undefined
  const addBtn = (
    <div className="flex flex-wrap items-center justify-center gap-2 max-sm:[&>*]:h-11 max-sm:[&>*]:flex-1">
      <FilePickButton accept={READ_ACCEPT} onFile={onReadFile} loading={reading}>
        <Upload size={14} aria-hidden /> Cargar desde archivo
      </FilePickButton>
      <Btn onClick={() => open('new')}>
        <Plus size={14} aria-hidden /> Agregar vehículo
      </Btn>
    </div>
  )

  return (
    <>
      {vehicles.length === 0 ? (
        <EmptyState
          icon={Car}
          title="Sin vehículos autorizados"
          body="Cargá los vehículos que entran al predio con su patente y el seguro. El control los encuentra por la patente."
          action={addBtn}
        />
      ) : (
        <>
          <Toolbar search={search} onSearch={setSearch} placeholder="Buscar por patente o modelo" action={addBtn} />
          <div className={cn(card, 'overflow-hidden')}>
            <div className="hidden grid-cols-[120px_minmax(0,1.5fr)_minmax(0,1.3fr)_minmax(0,1.4fr)_40px] gap-4 border-b border-gray-100 px-4 py-2.5 text-[12px] text-gray-500 md:grid">
              <span>Patente</span>
              <span>Vehículo</span>
              <span>Seguro</span>
              <span>Días</span>
              <span />
            </div>
            {visible.length === 0 ? (
              <p className="px-4 py-10 text-center text-[13px] text-gray-500">Ningún vehículo coincide con la búsqueda.</p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {visible.map((v, i) => (
                  <li
                    key={v.id}
                    onClick={() => open(v)}
                    style={{ animationDelay: `${Math.min(i, 12) * 25}ms` }}
                    className={cn(
                      'nb-row group grid cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 transition-colors hover:bg-gray-50 md:grid-cols-[120px_minmax(0,1.5fr)_minmax(0,1.3fr)_minmax(0,1.4fr)_40px]',
                      v.blocked && 'bg-red-50/40 hover:bg-red-50/70',
                    )}
                  >
                    <span>
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation()
                          open(v)
                        }}
                        className="rounded-md border-[1.5px] border-gray-900 bg-white px-2 py-0.5 text-[12.5px] font-medium uppercase tabular-nums tracking-wider text-gray-900"
                      >
                        {v.plate}
                      </button>
                    </span>
                    <span className="min-w-0">
                      <span className="block break-words text-[14px] text-gray-900 md:truncate md:text-[13px]">
                        {[v.brand_model, v.color].filter(Boolean).join(' · ') || <span className="text-gray-400">Sin datos</span>}
                      </span>
                      {(v.blocked || v.approval === 'pending' || v.approval === 'rejected' || (v.files?.length ?? 0) > 0) && (
                        <span className="flex flex-wrap items-center gap-2 text-[12px] text-gray-500">
                          <ApprovalTag approval={v.approval} />
                          {v.blocked && (
                            <span className="inline-flex items-center gap-1 text-red-600">
                              <Ban size={11} aria-hidden /> Bloqueado
                            </span>
                          )}
                          {(v.files?.length ?? 0) > 0 && (
                            <span className="inline-flex items-center gap-1">
                              <Paperclip size={11} aria-hidden /> {v.files?.length}
                            </span>
                          )}
                        </span>
                      )}
                    </span>
                    <span className="order-last col-span-3 space-y-1.5 text-[12.5px] text-gray-600 md:hidden">
                      <span className="block">Seguro: {v.insurer || <span className="text-amber-700">sin datos</span>}</span>
                      {!sameDays(v.day_phases, contractor.day_phases) && <DayChips value={v.day_phases} />}
                    </span>
                    <span className="flex min-w-0 items-center gap-2 justify-self-end md:justify-self-start">
                      <DocStatePill state={v.insurance_doc.state} />
                      {v.insurer && <span className="hidden truncate text-[12px] text-gray-500 lg:inline">{v.insurer}</span>}
                    </span>
                    <span className="hidden md:block">
                      <DayChips value={v.day_phases} />
                    </span>
                    <span className="hidden justify-self-end md:block">
                      <ChevronRight size={15} className="text-gray-300 transition-colors group-hover:text-gray-500" aria-hidden />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}

      <RosterFormDrawer
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Agregar vehículo' : `Vehículo ${editedVehicle?.plate ?? ''}`}
        subtitle={contractor.business_name}
        onSave={() => void save()}
        saving={saving}
        error={error}
        saveLabel={editing === 'new' ? 'Agregar vehículo' : 'Guardar cambios'}
        wide
        footerStart={
          editedVehicle && (
            <button
              type="button"
              onClick={() => void remove(editedVehicle)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-[13px] font-medium text-red-600 hover:bg-red-50"
            >
              <Trash2 size={14} strokeWidth={1.75} aria-hidden /> Quitar
            </button>
          )
        }
      >
        <div className="space-y-6">
          <DrawerSection title="Datos">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="v-plate">Patente</FieldLabel>
                <input
                  id="v-plate"
                  className={`${inputClass} tabular-nums tracking-wider uppercase`}
                  value={form.plate}
                  onChange={e => setForm({ ...form, plate: e.target.value.toUpperCase() })}
                />
              </div>
              <div>
                <FieldLabel htmlFor="v-brand" optional>
                  Marca / modelo
                </FieldLabel>
                <input
                  id="v-brand"
                  className={inputClass}
                  value={form.brand_model}
                  onChange={e => setForm({ ...form, brand_model: e.target.value })}
                />
              </div>
              <div>
                <FieldLabel htmlFor="v-color" optional>
                  Color
                </FieldLabel>
                <input id="v-color" className={inputClass} value={form.color} onChange={e => setForm({ ...form, color: e.target.value })} />
              </div>
              <div>
                <FieldLabel htmlFor="v-insurer" optional>
                  Aseguradora
                </FieldLabel>
                <input
                  id="v-insurer"
                  className={inputClass}
                  value={form.insurer}
                  onChange={e => setForm({ ...form, insurer: e.target.value })}
                />
              </div>
            </div>
          </DrawerSection>
          <DrawerSection title="Ingreso" hint="Los días vienen de la empresa; cambialos solo si este vehículo entra otros días.">
            <SchedulePicker
              value={form.day_phases}
              onChange={day_phases => setForm({ ...form, day_phases })}
              suggestions={contractor.day_phases}
            />
            <label className="flex items-center gap-2.5 text-[13px] text-gray-700">
              <Switch checked={form.blocked} onChange={b => setForm({ ...form, blocked: b })} label="Bloquear ingreso" />
              Bloquear ingreso
            </label>
            <div>
              <FieldLabel htmlFor="v-notes" optional>
                Notas para el control
              </FieldLabel>
              <input id="v-notes" className={inputClass} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
            </div>
          </DrawerSection>
          {editedVehicle && (
            <>
              <DrawerSection title="Seguro del vehículo" hint="Se guarda apenas lo subís.">
                <ErrorNote>{docError}</ErrorNote>
                <ul className="rounded-xl border border-line">
                  <DocRow
                    label={`Póliza${editedVehicle.insurer ? ` (${editedVehicle.insurer})` : ''}`}
                    doc={editedVehicle.insurance_doc}
                    onPatch={async patch => {
                      const r = await api.updateVehicle(editedVehicle.id, { insurance_doc: patch })
                      if (r.ok) await onChanged()
                      else setDocError(r.error)
                    }}
                    onUpload={async file => {
                      const r = await api.uploadVehicleInsurance(editedVehicle.id, file)
                      if (r.ok) await onChanged()
                      else setDocError(r.error)
                    }}
                    onOpen={async () => {
                      const err = await openSignedFile(() => api.vehicleInsuranceUrl(editedVehicle.id))
                      if (err) setDocError(err)
                    }}
                  />
                </ul>
              </DrawerSection>
              <DrawerSection title="Otros archivos" hint="Adjuntos opcionales para revisar. No cambian si está habilitado.">
                <AttachmentsEditor
                  api={api}
                  subjectType="vehicle"
                  subjectId={editedVehicle.id}
                  files={editedVehicle.files ?? []}
                  onChanged={onChanged}
                />
              </DrawerSection>
            </>
          )}
        </div>
      </RosterFormDrawer>
      {confirmDialog}
    </>
  )
}
