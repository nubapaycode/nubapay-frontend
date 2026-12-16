'use client'

import { Check, Download, MessageCircle, Send, UserX } from 'lucide-react'
import { useState } from 'react'

import { useAccreditationEvent } from '@/components/accreditation/AccreditationEventContext'
import { formatDate } from '@/components/accreditation/ui'
import { DetailSheet, SheetRow, SheetSection } from '@/components/organizer/DetailSheet'
import { FaceAvatar } from '@/components/ui/FaceAvatar'
import { type Attendee, type FormField, answerText, deleteAttendee, downloadAccreditationPdf, formatDocument, fullName, resendAttendeeQr } from '@/lib/accreditation'
import { representativeFields, representativesOf } from '@/lib/representatives'
import { cn } from '@/lib/utils'

/** Link de WhatsApp a partir del celular (solo dígitos). */
function whatsappHref(raw: string | null): string | null {
  const digits = (raw ?? '').replace(/\D/g, '')
  return digits.length >= 8 ? `https://wa.me/${digits}` : null
}

const actionBtn =
  'inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 text-[13px] font-medium text-gray-700 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors hover:bg-gray-50 hover:text-gray-900 disabled:opacity-50'

/** Panel lateral con los datos de un asistente: acreditación, contacto, respuestas del formulario y acciones. */
export function AttendeeDetailSheet({
  attendee: a,
  fields,
  eventId,
  onClose,
  onPrev,
  onNext,
  onRemoved,
}: {
  attendee: Attendee
  fields: FormField[]
  eventId: string
  onClose: () => void
  onPrev?: () => void
  onNext?: () => void
  onRemoved: () => void
}) {
  const { event } = useAccreditationEvent()
  const [busy, setBusy] = useState<'' | 'resend' | 'remove' | 'pdf'>('')
  const [note, setNote] = useState<{ text: string; ok: boolean } | null>(null)
  const [confirmRemove, setConfirmRemove] = useState(false)

  // Al pasar a otro asistente se limpian los avisos.
  const [shownId, setShownId] = useState(a.id)
  if (shownId !== a.id) {
    setShownId(a.id)
    setNote(null)
    setConfirmRemove(false)
  }

  const name = fullName(a)
  const custom = fields.filter(f => !f.builtin)
  const wa = whatsappHref(a.phone)
  const enteredBy = a.entered_by ?? []

  const resend = async () => {
    setBusy('resend')
    const r = await resendAttendeeQr(eventId, a.id)
    setBusy('')
    setNote(r.ok ? { text: `Reenviamos ${event.no_qr ? 'la confirmación' : 'el QR'} a ${a.email}.`, ok: true } : { text: r.error, ok: false })
  }

  const downloadPdf = async () => {
    setBusy('pdf')
    try {
      await downloadAccreditationPdf({
        orderId: a.order_id,
        eventName: event.name,
        personName: name,
        organization: a.organization,
        startsAt: event.starts_at,
        venue: event.config?.venue ?? null,
      })
    } catch {
      setNote({ text: 'No se pudo armar el PDF. Probá de nuevo.', ok: false })
    } finally {
      setBusy('')
    }
  }

  const remove = async () => {
    setBusy('remove')
    const r = await deleteAttendee(eventId, a.id)
    setBusy('')
    if (r.ok) onRemoved()
    else {
      setConfirmRemove(false)
      setNote({ text: r.error, ok: false })
    }
  }

  return (
    <DetailSheet
      label={`Asistente ${name}`}
      itemKey={a.id}
      onClose={onClose}
      onPrev={onPrev}
      onNext={onNext}
      prevLabel="Asistente anterior"
      nextLabel="Asistente siguiente"
    >
      <div className="space-y-6 px-5 pb-6 pt-5">
        <header className="flex items-center gap-3">
          <FaceAvatar seed={name} size={44} />
          <div className="min-w-0 flex-1">
            <h2 className="break-words text-[19px] font-medium leading-tight tracking-tight text-gray-900">{name}</h2>
            <p className="truncate text-[12.5px] text-gray-500">{a.organization || a.email || formatDocument(a.dni)}</p>
          </div>
          {a.order_number != null && <span className="shrink-0 self-start text-[12px] tabular-nums text-gray-400">Nº {a.order_number}</span>}
        </header>

        {/* Estado de la acreditación */}
        <div
          className={cn(
            'flex items-center gap-3 rounded-xl border px-3.5 py-3',
            a.checked_in ? 'border-emerald-100 bg-emerald-50/60' : 'border-gray-200 bg-gray-50/70',
          )}
        >
          <span
            className={cn(
              'flex size-8 shrink-0 items-center justify-center rounded-full',
              a.checked_in ? 'bg-emerald-500 text-white' : 'bg-white text-gray-400 ring-1 ring-gray-200',
            )}
            aria-hidden
          >
            <Check size={15} strokeWidth={2.4} />
          </span>
          <div className="min-w-0">
            <p className={cn('text-[13px] font-medium', a.checked_in ? 'text-emerald-900' : 'text-gray-900')}>
              {a.checked_in ? 'Acreditado' : 'Sin acreditar'}
            </p>
            <p className="text-[12px] text-gray-500">
              {a.checked_in
                ? a.checked_in_at
                  ? `Entró el ${formatDate(a.checked_in_at)}`
                  : 'Ya pasó por el control'
                : event.no_qr
                  ? 'Todavía no registraron su ingreso'
                  : 'Todavía no escanearon su QR'}
            </p>
          </div>
          {a.whatsapp && (
            <span className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-gray-600 ring-1 ring-gray-200">
              <MessageCircle size={11} strokeWidth={2} aria-hidden />
              QR por WhatsApp
            </span>
          )}
        </div>

        {(a.email || !event.no_qr) && (
          <div className="flex flex-wrap gap-2">
            {a.email && (
              <button type="button" onClick={() => void resend()} disabled={busy !== ''} className={actionBtn}>
                <Send size={14} strokeWidth={1.75} aria-hidden />
                {busy === 'resend' ? 'Enviando…' : event.no_qr ? 'Enviar confirmación' : 'Reenviar QR'}
              </button>
            )}
            {!event.no_qr && (
              <button type="button" onClick={() => void downloadPdf()} disabled={busy !== ''} className={actionBtn}>
                <Download size={14} strokeWidth={1.75} aria-hidden />
                {busy === 'pdf' ? 'Armando…' : 'Descargar PDF'}
              </button>
            )}
          </div>
        )}
        {note && (
          <p
            role={note.ok ? 'status' : 'alert'}
            className={cn(
              '-mt-3 rounded-xl px-3.5 py-2.5 text-[12.5px]',
              note.ok ? 'bg-emerald-50 text-emerald-800' : 'border border-red-200 bg-red-50 text-red-700',
            )}
          >
            {note.text}
          </p>
        )}

        {/* Lo que se marcó en la lista de asistencia al acreditar */}
        {event.no_qr && a.checked_in && (
          <SheetSection title="Ingreso">
            <div className="divide-y divide-gray-100 rounded-xl border border-line">
              {a.with_guests !== undefined && <SheetRow label="Vino con invitados" value={a.with_guests ? 'Sí' : 'No'} />}
              {representativesOf(a, representativeFields(fields)).length > 0 && (
                <SheetRow label="Entró en su lugar" value={enteredBy.join(', ') || 'Nadie marcado'} />
              )}
            </div>
          </SheetSection>
        )}

        <SheetSection title="Contacto">
          <div className="divide-y divide-gray-100 rounded-xl border border-line">
            {(a.dni || event.no_qr) && <SheetRow label="DNI" value={formatDocument(a.dni) || '—'} copyable={a.dni ?? false} />}
            <SheetRow label="E-mail" value={a.email ?? '—'} copyable={a.email ?? false} />
            <SheetRow label="Celular" value={a.phone ?? '—'} copyable={a.phone ?? false}>
              {wa && (
                <a
                  href={wa}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Abrir chat de WhatsApp"
                  title="Abrir chat de WhatsApp"
                  className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900"
                >
                  <MessageCircle size={14} strokeWidth={1.75} />
                </a>
              )}
            </SheetRow>
            <SheetRow label="Organización" value={a.organization || '—'} />
          </div>
        </SheetSection>

        {custom.length > 0 && (
          <SheetSection title={custom.some(f => f.list_only) ? 'Otros datos' : 'Respuestas del formulario'}>
            <div className="divide-y divide-gray-100 rounded-xl border border-line">
              {custom.map(f => (
                <SheetRow key={f.key} label={f.label} value={answerText(f, a.answers[f.key])} />
              ))}
            </div>
          </SheetSection>
        )}

        <SheetSection title="Registro">
          <div className="divide-y divide-gray-100 rounded-xl border border-line">
            <SheetRow label="Se registró" value={a.created_at ? formatDate(a.created_at) : '—'} />
            {a.order_number != null && <SheetRow label="Número" value={`Nº ${a.order_number}`} />}
          </div>
        </SheetSection>

        {/* Baja: confirmación dentro del panel */}
        <div className="border-t border-gray-100 pt-5">
          {confirmRemove ? (
            <div className="rounded-xl border border-red-200 bg-red-50/70 p-3.5">
              <p className="text-[13px] font-medium text-red-900">¿Dar de baja a {name}?</p>
              <p className="mt-0.5 text-[12px] text-red-800/80">{event.no_qr ? 'Sale de la lista de asistencia.' : 'Su QR deja de funcionar.'} Si quiere, puede volver a registrarse.</p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => void remove()}
                  disabled={busy !== ''}
                  className="inline-flex h-8 items-center rounded-lg bg-red-600 px-3 text-[12.5px] font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-60"
                >
                  {busy === 'remove' ? 'Dando de baja…' : 'Sí, dar de baja'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmRemove(false)}
                  disabled={busy === 'remove'}
                  className="inline-flex h-8 items-center rounded-lg px-3 text-[12.5px] font-medium text-red-800 transition-colors hover:bg-red-100"
                >
                  Cancelar
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmRemove(true)}
              disabled={busy !== ''}
              className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-red-50 px-3 text-[13px] font-medium text-red-700 transition-colors hover:bg-red-100 disabled:opacity-50"
            >
              <UserX size={14} strokeWidth={1.75} aria-hidden />
              Dar de baja
            </button>
          )}
        </div>
      </div>
    </DetailSheet>
  )
}
