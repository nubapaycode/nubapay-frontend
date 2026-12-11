'use client'

import { Check, Download, MessageCircle, MoreHorizontal, Search, Send, UserX, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { useAccreditationEvent } from '@/components/accreditation/AccreditationEventContext'
import { Btn, ErrorNote, formatDate, inputClass } from '@/components/accreditation/ui'
import { OrganizerToolHeading } from '@/components/organizer/OrganizerToolHeading'
import { Modal } from '@/components/ui/Modal'
import {
  type Attendee,
  type AttendeesPage,
  type FormField,
  deleteAttendee,
  downloadAccreditationPdf,
  downloadAttendeesCsv,
  fetchAttendees,
  fullName,
  resendAttendeeQr,
} from '@/lib/accreditation'
import { cn } from '@/lib/utils'
import { SkeletonRegion, TableSkeleton } from '@/components/organizer/skeletons'

const PAGE_SIZE = 50
type StatusFilter = '' | 'checked_in' | 'pending'

function answerText(field: FormField, value: unknown): string {
  if (value === undefined || value === null || value === '') return '—'
  if (field.type === 'checkbox') return value ? 'Sí' : 'No'
  if (Array.isArray(value)) return value.length ? value.join(', ') : '—'
  return String(value)
}

/** Asistentes registrados: búsqueda, filtros por estado y por respuesta, detalle, CSV. */
export function AttendeesView() {
  const { event } = useAccreditationEvent()
  const [q, setQ] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [status, setStatus] = useState<StatusFilter>('')
  const [answerFilters, setAnswerFilters] = useState<Record<string, string>>({})
  const [page, setPage] = useState(1)
  const [data, setData] = useState<AttendeesPage | null>(null)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<Attendee | null>(null)
  const [exporting, setExporting] = useState(false)
  const [reloadTick, setReloadTick] = useState(0)

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(q.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(t)
  }, [q])

  const query = useMemo(() => {
    const p = new URLSearchParams()
    if (debouncedQ) p.set('q', debouncedQ)
    if (status) p.set('status', status)
    for (const [k, v] of Object.entries(answerFilters)) if (v) p.set(`f.${k}`, v)
    return p
  }, [debouncedQ, status, answerFilters])

  useEffect(() => {
    let cancelled = false
    const p = new URLSearchParams(query)
    p.set('page', String(page))
    p.set('page_size', String(PAGE_SIZE))
    void fetchAttendees(event.id, p).then(r => {
      if (cancelled) return
      if (r.ok) {
        setData(r.data)
        setError('')
      } else setError(r.error)
    })
    return () => {
      cancelled = true
    }
  }, [event.id, query, page, reloadTick])

  const changeStatus = (s: StatusFilter) => {
    setStatus(s)
    setPage(1)
  }
  const changeAnswerFilters = (next: Record<string, string>) => {
    setAnswerFilters(next)
    setPage(1)
  }

  const fields = data?.fields ?? event.config?.fields ?? []
  const visibleCustom = fields.filter(f => !f.builtin && !f.hidden)
  const filterable = fields.filter(f => !f.hidden && (f.type === 'choice' || f.type === 'checkbox'))
  const tableColumns = visibleCustom.slice(0, 3)
  const counts = data?.counts ?? event.counts
  const total = data?.pagination.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const activeFilters = Object.values(answerFilters).filter(Boolean).length + (status ? 1 : 0)

  const exportCsv = async () => {
    setExporting(true)
    const r = await downloadAttendeesCsv(event.id, query, `asistentes-${event.slug}.csv`)
    setExporting(false)
    if (!r.ok) setError(r.error)
  }

  return (
    <div className="mx-auto max-w-6xl pb-16">
      <OrganizerToolHeading
        title="Asistentes"
        description="Quienes completaron el formulario. Acreditado = ya escanearon su QR en la entrada."
        actions={
          <Btn variant="secondary" onClick={() => void exportCsv()} loading={exporting}>
            <Download size={14} aria-hidden /> Exportar CSV
          </Btn>
        }
      />

      <div className="mb-5 grid grid-cols-3 gap-3">
        <Stat label="Registrados" value={counts.registered} />
        <Stat label="Acreditados" value={counts.checked_in} />
        <Stat
          label="Asistencia"
          value={counts.registered ? `${Math.round((counts.checked_in / counts.registered) * 100)}%` : '—'}
        />
      </div>

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1">
          <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9A9AA8]" aria-hidden />
          <input className={cn(inputClass, 'pl-10')} value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar por nombre, email, organización, celular o Nº" aria-label="Buscar asistentes" />
        </div>
        <div className="flex shrink-0 gap-1 rounded-xl bg-gray-100 p-1">
          {(
            [
              ['', 'Todos'],
              ['checked_in', 'Acreditados'],
              ['pending', 'Sin acreditar'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value || 'all'}
              type="button"
              onClick={() => changeStatus(value)}
              className={cn(
                'rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors',
                status === value ? 'bg-white text-[#0A0A0F] shadow-sm' : 'text-[#55555F] hover:text-[#0A0A0F]',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {filterable.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {filterable.map(f => (
            <select
              key={f.key}
              value={answerFilters[f.key] ?? ''}
              onChange={e => changeAnswerFilters({ ...answerFilters, [f.key]: e.target.value })}
              className={cn(
                'max-w-[220px] truncate rounded-xl border px-3 py-1.5 text-[13px] outline-none',
                answerFilters[f.key] ? 'border-[#0A0A0F] bg-[#0A0A0F] text-white' : 'border-black/10 bg-white text-[#2A2A33]',
              )}
              aria-label={`Filtrar por ${f.label}`}
            >
              <option value="">{f.label}: todos</option>
              {f.type === 'checkbox' ? (
                <>
                  <option value="1">{f.label}: sí</option>
                  <option value="0">{f.label}: no</option>
                </>
              ) : (
                (f.options ?? []).map(o => (
                  <option key={o} value={o}>
                    {f.label}: {o}
                  </option>
                ))
              )}
            </select>
          ))}
          {activeFilters > 0 && (
            <button
              type="button"
              onClick={() => {
                changeAnswerFilters({})
                changeStatus('')
              }}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-[#55555F] hover:text-[#0A0A0F]"
            >
              <X size={13} aria-hidden /> Limpiar filtros
            </button>
          )}
        </div>
      )}

      <ErrorNote>{error}</ErrorNote>

      <div className="overflow-hidden rounded-2xl border border-black/[0.07] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-[13px]">
            <thead className="border-b border-black/[0.06] bg-gray-50/60 text-[11px] font-medium uppercase tracking-wide text-[#8A8A96]">
              <tr>
                <th className="px-4 py-3">Asistente</th>
                <th className="px-4 py-3">Organización</th>
                {tableColumns.map(f => (
                  <th key={f.key} className="max-w-[180px] truncate px-4 py-3">{f.label}</th>
                ))}
                <th className="px-4 py-3">Registro</th>
                <th className="px-4 py-3">Estado</th>
                <th className="w-10 px-2 py-3" />
              </tr>
            </thead>
            <tbody>
              {data?.attendees.map(a => (
                <tr key={a.id} onClick={() => setSelected(a)} className="cursor-pointer border-b border-black/[0.04] last:border-0 hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#0A0A0F]">{fullName(a)}</p>
                    <p className="text-[12px] text-[#8A8A96]">{a.email}</p>
                  </td>
                  <td className="px-4 py-3 text-[#2A2A33]">{a.organization || '—'}</td>
                  {tableColumns.map(f => (
                    <td key={f.key} className="max-w-[180px] truncate px-4 py-3 text-[#2A2A33]">{answerText(f, a.answers[f.key])}</td>
                  ))}
                  <td className="whitespace-nowrap px-4 py-3 text-[#8A8A96]">{formatDate(a.created_at)}</td>
                  <td className="px-4 py-3">
                    {a.checked_in ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2 py-0.5 text-[11px] font-medium text-green-700">
                        <Check size={12} aria-hidden /> Acreditado
                      </span>
                    ) : (
                      <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-600">Sin acreditar</span>
                    )}
                  </td>
                  <td className="px-2 py-3 text-[#9A9AA8]">
                    <MoreHorizontal size={16} aria-hidden />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!data && !error && (
          <SkeletonRegion label="Cargando asistentes">
            <TableSkeleton
              bare
              grid="md:grid-cols-[minmax(200px,1.4fr)_minmax(120px,1fr)_140px_110px_24px] md:gap-x-6"
              rows={6}
              cells={[
                { type: 'stack', w: ['w-28', 'w-36', 'w-24'], w2: ['w-40', 'w-32', 'w-44'] },
                { type: 'text', w: ['w-24', 'w-16', 'w-28'] },
                { type: 'text', w: 'w-24' },
                { type: 'pill', w: ['w-20', 'w-16'] },
                { type: 'dots' },
              ]}
            />
          </SkeletonRegion>
        )}
        {data && data.attendees.length === 0 && (
          <p className="px-4 py-12 text-center text-[13px] text-[#8A8A96]">
            {debouncedQ || activeFilters ? 'Nadie coincide con la búsqueda.' : 'Todavía no se registró nadie. Compartí el link del formulario.'}
          </p>
        )}
      </div>

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-[13px] text-[#55555F]">
          <span>
            {total} resultados · página {page} de {totalPages}
          </span>
          <div className="flex gap-2">
            <Btn variant="secondary" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Anterior</Btn>
            <Btn variant="secondary" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>Siguiente</Btn>
          </div>
        </div>
      )}

      <AttendeeModal
        key={selected?.id ?? 'none'}
        attendee={selected}
        fields={fields}
        eventId={event.id}
        onClose={() => setSelected(null)}
        onRemoved={() => {
          setSelected(null)
          setReloadTick(t => t + 1)
        }}
      />
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-2xl border border-black/[0.07] bg-white px-4 py-3">
      <p className="text-[12px] text-[#8A8A96]">{label}</p>
      <p className="mt-0.5 text-[22px] font-medium tracking-tight text-[#0A0A0F]">{value}</p>
    </div>
  )
}

function AttendeeModal({
  attendee,
  fields,
  eventId,
  onClose,
  onRemoved,
}: {
  attendee: Attendee | null
  fields: FormField[]
  eventId: string
  onClose: () => void
  onRemoved: () => void
}) {
  const { event } = useAccreditationEvent()
  const [busy, setBusy] = useState<'' | 'resend' | 'remove' | 'pdf'>('')
  const [note, setNote] = useState('')

  if (!attendee) return null
  const custom = fields.filter(f => !f.builtin)

  const resend = async () => {
    setBusy('resend')
    const r = await resendAttendeeQr(eventId, attendee.id)
    setBusy('')
    setNote(r.ok ? `Reenviamos el QR a ${attendee.email}.` : r.error)
  }

  const downloadPdf = async () => {
    setBusy('pdf')
    try {
      await downloadAccreditationPdf({
        orderId: attendee.order_id,
        eventName: event.name,
        personName: fullName(attendee),
        organization: attendee.organization,
        startsAt: event.starts_at,
        venue: event.config?.venue ?? null,
      })
    } catch {
      setNote('No se pudo armar el PDF. Probá de nuevo.')
    } finally {
      setBusy('')
    }
  }

  const remove = async () => {
    if (!window.confirm(`¿Dar de baja a ${fullName(attendee)}? Su QR deja de funcionar y podrá volver a registrarse.`)) return
    setBusy('remove')
    const r = await deleteAttendee(eventId, attendee.id)
    setBusy('')
    if (r.ok) onRemoved()
    else setNote(r.error)
  }

  return (
    <Modal isOpen onClose={onClose} title={fullName(attendee)}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          {attendee.checked_in ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2 py-0.5 font-medium text-green-700">
              <Check size={12} aria-hidden /> Acreditado {attendee.checked_in_at ? `· ${formatDate(attendee.checked_in_at)}` : ''}
            </span>
          ) : (
            <span className="rounded-full bg-gray-100 px-2 py-0.5 font-medium text-gray-600">Sin acreditar</span>
          )}
          {attendee.order_number != null && <span className="text-[#8A8A96]">Nº {attendee.order_number}</span>}
          {attendee.whatsapp && (
            <span className="inline-flex items-center gap-1 text-[#8A8A96]">
              <MessageCircle size={12} aria-hidden /> QR por WhatsApp
            </span>
          )}
        </div>
        <dl className="divide-y divide-black/[0.06] rounded-xl border border-black/[0.07]">
          <Row label="Email" value={attendee.email} />
          <Row label="Organización" value={attendee.organization || '—'} />
          {attendee.phone && <Row label="Celular" value={attendee.phone} />}
          {custom.map(f => (
            <Row key={f.key} label={f.label} value={answerText(f, attendee.answers[f.key])} />
          ))}
          <Row label="Registrado" value={formatDate(attendee.created_at)} />
        </dl>
        {note && <p className="text-[13px] text-[#55555F]">{note}</p>}
        <div className="flex flex-wrap justify-between gap-2">
          <Btn variant="danger" onClick={() => void remove()} loading={busy === 'remove'}>
            <UserX size={14} aria-hidden /> Dar de baja
          </Btn>
          <div className="flex flex-wrap gap-2">
            <Btn variant="secondary" onClick={() => void downloadPdf()} loading={busy === 'pdf'}>
              <Download size={14} aria-hidden /> PDF
            </Btn>
            <Btn variant="secondary" onClick={() => void resend()} loading={busy === 'resend'}>
              <Send size={14} aria-hidden /> Reenviar QR
            </Btn>
          </div>
        </div>
      </div>
    </Modal>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 px-3.5 py-2.5 text-[13px]">
      <dt className="text-[#8A8A96]">{label}</dt>
      <dd className="break-words text-[#0A0A0F]">{value}</dd>
    </div>
  )
}
