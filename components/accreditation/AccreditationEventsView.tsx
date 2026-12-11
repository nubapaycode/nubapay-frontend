'use client'

import { CalendarDays, Copy, MapPin, Plus, UsersRound } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { type FormEvent, useEffect, useState } from 'react'

import { Btn, ErrorNote, FieldLabel, StatusPill, formatDate, inputClass, publicUrl } from '@/components/accreditation/ui'
import { OrganizerToolHeading } from '@/components/organizer/OrganizerToolHeading'
import { Modal } from '@/components/ui/Modal'
import { Skeleton } from '@/components/ui/Skeleton'
import { type AccreditationEvent, createAccreditationEvent, fetchAccreditationEvents } from '@/lib/accreditation'
import { ACCREDITATION_HOME } from '@/lib/modules'
import { SkeletonRegion } from '@/components/organizer/skeletons'

/** Lista de eventos de acreditación del organizador + alta. */
export function AccreditationEventsView() {
  const router = useRouter()
  const [events, setEvents] = useState<AccreditationEvent[] | null>(null)
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void fetchAccreditationEvents().then(r => {
      if (cancelled) return
      if (r.ok) setEvents(r.data)
      else setError(r.error)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const copyLink = async (slug: string) => {
    try {
      await navigator.clipboard.writeText(publicUrl(slug))
      setCopied(slug)
      setTimeout(() => setCopied(c => (c === slug ? null : c)), 1800)
    } catch {
      /* sin permiso de portapapeles */
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <OrganizerToolHeading
        title="Acreditaciones"
        description="Eventos con formulario de registro. Cada persona que se registra recibe un QR para entrar."
        actions={
          <Btn onClick={() => setCreating(true)}>
            <Plus size={15} aria-hidden /> Nuevo evento
          </Btn>
        }
      />
      <ErrorNote>{error}</ErrorNote>
      {events === null && !error ? (
        <SkeletonRegion label="Cargando eventos">
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ['w-40', 'w-28'],
              ['w-32', 'w-36'],
              ['w-44', 'w-24'],
            ].map(([w1, w2], i) => (
              <li key={i} className="overflow-hidden rounded-2xl border border-black/[0.07] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
                <Skeleton className="aspect-[16/7] w-full rounded-none" />
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <Skeleton className={`h-4 ${w1}`} />
                    <Skeleton className="h-5 w-16 rounded-full" />
                  </div>
                  <div className="mt-3 space-y-1.5">
                    <Skeleton className="h-3 w-28" />
                    <Skeleton className={`h-3 ${w2}`} />
                  </div>
                  <Skeleton className="mt-3.5 h-3.5 w-48" />
                </div>
                <div className="flex items-center justify-between border-t border-black/[0.06] px-4 py-2.5">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="size-6 rounded-lg" />
                </div>
              </li>
            ))}
          </ul>
        </SkeletonRegion>
      ) : events && events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-black/15 px-6 py-14 text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-gray-100 text-[#0A0A0F]">
            <UsersRound size={22} strokeWidth={1.75} aria-hidden />
          </span>
          <h2 className="mt-4 text-[16px] font-medium text-[#0A0A0F]">Todavía no creaste eventos</h2>
          <p className="mx-auto mt-1 max-w-sm text-[13px] text-[#8A8A96]">
            Creá un evento, armá el formulario y compartí el link. Te llega la lista de asistentes y cada uno recibe su QR.
          </p>
          <Btn className="mt-5" onClick={() => setCreating(true)}>
            <Plus size={15} aria-hidden /> Crear evento
          </Btn>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {events?.map(ev => (
            <li key={ev.id} className="group overflow-hidden rounded-2xl border border-black/[0.07] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-shadow hover:shadow-md">
              <Link href={`${ACCREDITATION_HOME}/${ev.id}/asistentes`} className="block">
                <div className="aspect-[16/7] w-full bg-gray-100">
                  {ev.cover_image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={ev.cover_image_url} alt="" className="size-full object-cover" />
                  ) : (
                    <div className="flex size-full items-center justify-center text-gray-300">
                      <CalendarDays size={28} strokeWidth={1.5} aria-hidden />
                    </div>
                  )}
                </div>
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="line-clamp-2 text-[15px] font-medium tracking-tight text-[#0A0A0F]">{ev.name}</h3>
                    <StatusPill accepting={ev.accepting} status={ev.status} />
                  </div>
                  <div className="mt-2 space-y-1 text-[12px] text-[#8A8A96]">
                    {ev.starts_at && (
                      <p className="flex items-center gap-1.5">
                        <CalendarDays size={13} aria-hidden /> {formatDate(ev.starts_at)}
                      </p>
                    )}
                    {ev.venue && (
                      <p className="flex items-center gap-1.5">
                        <MapPin size={13} aria-hidden /> {ev.venue}
                      </p>
                    )}
                  </div>
                  <p className="mt-3 text-[13px] text-[#2A2A33]">
                    <strong className="font-medium">{ev.counts.registered}</strong> registrados ·{' '}
                    <strong className="font-medium">{ev.counts.checked_in}</strong> acreditados
                  </p>
                </div>
              </Link>
              <div className="border-t border-black/[0.06] px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => void copyLink(ev.slug)}
                  className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#55555F] hover:text-[#0A0A0F]"
                >
                  <Copy size={13} aria-hidden /> {copied === ev.slug ? '¡Link copiado!' : 'Copiar link del formulario'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <CreateEventModal
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={ev => router.push(`${ACCREDITATION_HOME}/${ev.id}/evento`)}
      />
    </div>
  )
}

function CreateEventModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (e: AccreditationEvent) => void }) {
  const [name, setName] = useState('')
  const [startsAt, setStartsAt] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (name.trim().length < 2) {
      setError('Poné el nombre del evento')
      return
    }
    setSaving(true)
    setError('')
    const r = await createAccreditationEvent({ name: name.trim(), starts_at: startsAt || null })
    setSaving(false)
    if (!r.ok) {
      setError(r.error)
      return
    }
    onCreated(r.data)
  }

  return (
    <Modal isOpen={open} onClose={onClose} title="Nuevo evento de acreditación">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <FieldLabel htmlFor="acc-name">Nombre del evento</FieldLabel>
          <input id="acc-name" autoFocus className={inputClass} value={name} onChange={e => setName(e.target.value)} placeholder="Ej. Congreso de Innovación 2027" maxLength={150} />
        </div>
        <div>
          <FieldLabel htmlFor="acc-start" optional>Fecha y hora</FieldLabel>
          <input id="acc-start" type="datetime-local" className={inputClass} value={startsAt} onChange={e => setStartsAt(e.target.value)} />
        </div>
        <p className="text-[12px] text-[#8A8A96]">
          El formulario arranca con nombre, apellido, organización y email. Después podés sumar campos, portada y redes.
        </p>
        <ErrorNote>{error}</ErrorNote>
        <div className="flex justify-end gap-2">
          <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
          <Btn type="submit" loading={saving}>Crear evento</Btn>
        </div>
      </form>
    </Modal>
  )
}
