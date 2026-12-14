'use client'

import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Check, Copy, ExternalLink, ImagePlus, Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'

import { useAccreditationEvent } from '@/components/accreditation/AccreditationEventContext'
import { SmsReportPanel } from '@/components/accreditation/SmsReportPanel'
import { ErrorNote, FieldLabel, Hint, Panel, inputClass, publicUrl, toLocalInput } from '@/components/accreditation/ui'
import { DateTimeField } from '@/components/organizer/DateTimeField'
import { ORGANIZER_MOTION_CSS } from '@/components/organizer/motionStyles'
import { usePageTitleClass } from '@/components/organizer/PageTitleContext'
import { SaveBar, Switch } from '@/components/organizer/settings/SettingsParts'
import { SocialIcon } from '@/components/ui/SocialIcon'
import { type AccreditationEvent, SOCIAL_NETWORKS, type Socials, deleteAccreditationEvent, patchAccreditationEvent } from '@/lib/accreditation'
import { ACCREDITATION_HOME } from '@/lib/modules'
import { uploadEventCoverImage } from '@/lib/supabase/uploadEventCover'
import { cn } from '@/lib/utils'

type Draft = {
  name: string
  description: string
  startsAt: string
  endsAt: string
  venue: string
  address: string
  mapsUrl: string
  socials: Socials
  capacity: string
  successMessage: string
  slug: string
}

function draftFrom(event: AccreditationEvent): Draft {
  const cfg = event.config!
  return {
    name: event.name,
    description: event.description ?? '',
    startsAt: toLocalInput(event.starts_at),
    endsAt: toLocalInput(event.ends_at),
    venue: cfg.venue ?? '',
    address: cfg.address ?? '',
    mapsUrl: cfg.maps_url ?? '',
    socials: cfg.socials ?? {},
    capacity: event.capacity != null ? String(event.capacity) : '',
    successMessage: cfg.success_message ?? '',
    slug: event.slug,
  }
}

/** Compara redes ignorando las vacías (un campo borrado queda como "" en vez de faltar). */
function sameSocials(a: Socials, b: Socials): boolean {
  const clean = (s: Socials) => JSON.stringify(Object.entries(s).filter(([, v]) => v).sort())
  return clean(a) === clean(b)
}

/** Datos del evento: link, portada, descripción, fecha, lugar, redes y registro. Se guarda desde la barra de abajo. */
export function AccreditationEventSettingsView() {
  const router = useRouter()
  const pageTitleClass = usePageTitleClass()
  const { event, setEvent } = useAccreditationEvent()
  const cfg = event.config!

  const [saved, setSavedDraft] = useState<Draft>(() => draftFrom(event))
  const [draft, setDraft] = useState<Draft>(saved)
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft(d => ({ ...d, [k]: v }))

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [tried, setTried] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [copied, setCopied] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const hasChanges =
    (Object.keys(draft) as (keyof Draft)[]).some(k => k !== 'socials' && draft[k] !== saved[k]) || !sameSocials(draft.socials, saved.socials)
  const nameErr = draft.name.trim().length < 2 ? 'Ponele un nombre al evento.' : ''
  const datesErr =
    draft.startsAt && draft.endsAt && new Date(draft.endsAt).getTime() <= new Date(draft.startsAt).getTime()
      ? 'El fin tiene que ser después del inicio.'
      : ''
  const capacityErr = draft.capacity.trim() && !(Number(draft.capacity) >= 1) ? 'El cupo tiene que ser 1 o más.' : ''
  const invalid = Boolean(nameErr || datesErr || capacityErr)

  const save = async () => {
    setTried(true)
    if (invalid) return
    setSaving(true)
    setError('')
    const r = await patchAccreditationEvent(event.id, {
      name: draft.name.trim(),
      description: draft.description.trim() || null,
      starts_at: draft.startsAt || null,
      ends_at: draft.endsAt || null,
      venue: draft.venue.trim() || null,
      address: draft.address.trim() || null,
      maps_url: draft.mapsUrl.trim() || null,
      socials: draft.socials,
      success_message: draft.successMessage.trim() || null,
      capacity: draft.capacity.trim() ? Number(draft.capacity) : null,
      slug: draft.slug.trim(),
    })
    setSaving(false)
    if (!r.ok) {
      setError(r.error)
      return
    }
    setEvent(r.data)
    const next = draftFrom(r.data)
    setSavedDraft(next)
    setDraft(next)
    setTried(false)
  }

  const toggleAccepting = async () => {
    const r = await patchAccreditationEvent(event.id, { accepting: !cfg.accepting })
    if (r.ok) setEvent(r.data)
    else setError(r.error)
  }

  const toggleNoQr = async () => {
    setError('')
    const r = await patchAccreditationEvent(event.id, { no_qr: !event.no_qr })
    if (r.ok) setEvent(r.data)
    else setError(r.error)
  }

  const onCover = async (file: File | undefined) => {
    if (!file) return
    setUploading(true)
    setError('')
    const up = await uploadEventCoverImage(event.id, file)
    if (!up.ok) {
      setUploading(false)
      setError(up.error)
      return
    }
    const r = await patchAccreditationEvent(event.id, { cover_image_url: up.publicUrl })
    setUploading(false)
    if (r.ok) setEvent(r.data)
    else setError(r.error)
  }

  const removeCover = async () => {
    const r = await patchAccreditationEvent(event.id, { cover_image_url: null })
    if (r.ok) setEvent(r.data)
    else setError(r.error)
  }

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl(event.slug))
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      /* sin portapapeles */
    }
  }

  const remove = async () => {
    setDeleting(true)
    const r = await deleteAccreditationEvent(event.id)
    setDeleting(false)
    if (r.ok) router.replace(ACCREDITATION_HOME)
    else {
      setConfirmDelete(false)
      setError(r.error)
    }
  }

  const fieldErr = (msg: string) => (tried && msg ? <p className="mt-1.5 text-[11.5px] text-red-600">{msg}</p> : null)
  const secondaryBtn =
    'inline-flex h-9 items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 text-[13px] font-medium text-gray-700 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors hover:bg-gray-50 hover:text-gray-900'

  return (
    <div className="mx-auto w-full max-w-[920px] pb-24">
      <style>{ORGANIZER_MOTION_CSS}</style>
      <h1 className={cn('mb-6 text-[26px] font-medium tracking-tight text-gray-900', pageTitleClass)}>Evento</h1>
      <div className="mb-4">
        <ErrorNote>{error}</ErrorNote>
      </div>

      <Panel variant="section" title="Link del formulario" description={event.no_qr ? 'Compartilo para que la gente se registre.' : 'Compartilo para que la gente se registre y reciba su QR.'}>
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-gray-900">Recibir registros</p>
            <p className="mt-0.5 text-[12px] text-gray-500">
              {cfg.accepting ? 'El formulario está aceptando registros.' : 'Cerrado: la página muestra un aviso y no acepta registros nuevos.'}
            </p>
          </div>
          <Switch label="Recibir registros" checked={cfg.accepting} onChange={() => void toggleAccepting()} />
        </div>
        <div className="border-t border-gray-100 pt-4">
          <div className="flex h-10 items-center rounded-xl border border-gray-200 bg-gray-50/60 pl-3 pr-1">
            <span className="min-w-0 flex-1 truncate text-[13px] text-gray-700">{publicUrl(event.slug)}</span>
            <button
              type="button"
              onClick={() => void copyLink()}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[12.5px] font-medium text-gray-600 transition-colors hover:bg-white hover:text-gray-900"
            >
              {copied ? <Check size={13} strokeWidth={2} className="text-emerald-600" aria-hidden /> : <Copy size={13} aria-hidden />}
              {copied ? 'Copiado' : 'Copiar'}
            </button>
          </div>
          <a href={`/acreditacion/${event.slug}`} target="_blank" rel="noreferrer" className={cn(secondaryBtn, 'mt-2')}>
            <ExternalLink size={14} strokeWidth={1.75} aria-hidden /> Abrir formulario
          </a>
        </div>
        <div>
          <FieldLabel htmlFor="acc-slug">Identificador del link</FieldLabel>
          <div className="flex h-10 items-center overflow-hidden rounded-xl border border-gray-200 bg-white focus-within:border-gray-900 focus-within:ring-4 focus-within:ring-gray-900/5">
            <span className="shrink-0 border-r border-gray-200 bg-gray-50 px-3 text-[12.5px] leading-10 text-gray-400">/acreditacion/</span>
            <input
              id="acc-slug"
              className="h-full min-w-0 flex-1 bg-transparent px-3 text-[13px] text-gray-900 outline-none"
              value={draft.slug}
              onChange={e => set('slug', e.target.value.toLowerCase().replace(/\s+/g, '-'))}
            />
          </div>
          <Hint>Si lo cambiás, el link anterior y los QR que apuntan a él dejan de funcionar.</Hint>
        </div>
      </Panel>

      <Panel variant="section" title="Cómo se acreditan" description="Con un QR que se escanea en la entrada, o buscando a cada persona en una lista.">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-gray-900">Acreditar sin QR</p>
            <p className="mt-0.5 text-[12px] text-gray-500">
              {event.no_qr
                ? 'Al registrarse reciben un email de confirmación, sin QR. En la puerta los buscás por nombre o DNI en Lista de asistencia.'
                : 'Cada persona recibe un QR por email y lo escaneás en la entrada.'}
            </p>
          </div>
          <Switch label="Acreditar sin QR" checked={event.no_qr} onChange={() => void toggleNoQr()} />
        </div>
        <Hint>
          {event.no_qr
            ? 'El DNI es opcional: en Formulario lo podés hacer obligatorio u ocultar. También podés importar la lista desde un Excel, en Asistentes. Si volvés a usar QR, reenviáselo a quienes ya estaban.'
            : 'Si lo activás, el formulario suma el DNI (opcional) y el escáner se reemplaza por la lista de asistencia.'}
        </Hint>
      </Panel>

      <Panel variant="section" title="Portada y descripción" description="Lo primero que ve la gente al abrir el formulario.">
        <div>
          <FieldLabel>Portada</FieldLabel>
          {event.cover_image_url ? (
            <div className="relative overflow-hidden rounded-xl border border-gray-200">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={event.cover_image_url} alt="" className="aspect-[16/7] w-full object-cover" />
              {uploading && (
                <div className="absolute inset-0 flex items-center justify-center bg-white/70 text-[13px] font-medium text-gray-700">Subiendo…</div>
              )}
              <div className="absolute bottom-2 right-2 flex gap-1.5">
                <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className={cn(secondaryBtn, 'h-8 bg-white/95 px-2.5 text-[12.5px]')}>
                  Cambiar
                </button>
                <button
                  type="button"
                  onClick={() => void removeCover()}
                  aria-label="Quitar portada"
                  className="inline-flex size-8 items-center justify-center rounded-xl border border-gray-200 bg-white/95 text-gray-500 transition-colors hover:text-red-600"
                >
                  <Trash2 size={14} strokeWidth={1.75} aria-hidden />
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="flex aspect-[16/6] w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-gray-300 text-[13px] text-gray-500 transition-colors hover:border-gray-400 hover:bg-gray-50"
            >
              <ImagePlus size={22} strokeWidth={1.5} className="text-gray-400" aria-hidden />
              {uploading ? 'Subiendo…' : 'Subir portada'}
              <span className="text-[11.5px] text-gray-400">JPG, PNG o WebP</span>
            </button>
          )}
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={e => void onCover(e.target.files?.[0])} />
        </div>
        <div>
          <FieldLabel htmlFor="acc-name">Nombre</FieldLabel>
          <input
            id="acc-name"
            className={cn(inputClass, tried && nameErr && 'border-red-300')}
            value={draft.name}
            onChange={e => set('name', e.target.value)}
            maxLength={150}
          />
          {fieldErr(nameErr)}
        </div>
        <div>
          <FieldLabel htmlFor="acc-desc" optional>
            Descripción
          </FieldLabel>
          <textarea
            id="acc-desc"
            rows={5}
            className={cn(inputClass, 'h-auto resize-none py-2.5 leading-relaxed')}
            value={draft.description}
            onChange={e => set('description', e.target.value)}
            placeholder="De qué se trata, agenda, quiénes pueden acreditarse…"
          />
        </div>
      </Panel>

      <Panel variant="section" title="Cuándo y dónde" description="La fecha y el lugar que se ven en el formulario y en el email.">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel optional>Empieza</FieldLabel>
            <DateTimeField value={draft.startsAt} onChange={v => set('startsAt', v)} placeholder="Sin fecha" />
          </div>
          <div>
            <FieldLabel optional>Termina</FieldLabel>
            <DateTimeField value={draft.endsAt} onChange={v => set('endsAt', v)} placeholder="Sin fecha" />
          </div>
        </div>
        {fieldErr(datesErr)}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="acc-venue" optional>
              Lugar
            </FieldLabel>
            <input id="acc-venue" className={inputClass} value={draft.venue} onChange={e => set('venue', e.target.value)} placeholder="Centro de Convenciones" />
          </div>
          <div>
            <FieldLabel htmlFor="acc-address" optional>
              Dirección
            </FieldLabel>
            <input id="acc-address" className={inputClass} value={draft.address} onChange={e => set('address', e.target.value)} placeholder="Av. Siempre Viva 742, CABA" />
          </div>
        </div>
        <div>
          <FieldLabel htmlFor="acc-maps" optional>
            Link de Google Maps
          </FieldLabel>
          <input id="acc-maps" className={inputClass} value={draft.mapsUrl} onChange={e => set('mapsUrl', e.target.value)} placeholder="https://maps.app.goo.gl/…" />
        </div>
      </Panel>

      <Panel variant="section" title="Redes" description="Se muestran como botones en la página del evento. Dejá vacío lo que no uses.">
        <div className="grid gap-4 sm:grid-cols-2">
          {SOCIAL_NETWORKS.map(n => (
            <div key={n.key}>
              <FieldLabel htmlFor={`acc-s-${n.key}`}>
                <span className="inline-flex items-center gap-1.5">
                  <SocialIcon network={n.key} size={13} className="text-gray-500" /> {n.label}
                </span>
              </FieldLabel>
              <input
                id={`acc-s-${n.key}`}
                className={inputClass}
                value={draft.socials[n.key] ?? ''}
                onChange={e => set('socials', { ...draft.socials, [n.key]: e.target.value })}
                placeholder={n.placeholder}
              />
            </div>
          ))}
        </div>
      </Panel>

      <Panel variant="section" title="Registro" description="Cuánta gente puede anotarse y qué le decimos al terminar.">
        <div>
          <FieldLabel htmlFor="acc-cap" optional>
            Cupo
          </FieldLabel>
          <input
            id="acc-cap"
            type="number"
            min={1}
            inputMode="numeric"
            className={cn(inputClass, 'max-w-[200px] tabular-nums', tried && capacityErr && 'border-red-300')}
            value={draft.capacity}
            onChange={e => set('capacity', e.target.value)}
            placeholder="Sin límite"
          />
          {fieldErr(capacityErr) ?? <Hint>Al llenarse, el formulario deja de aceptar registros. Hoy hay {event.counts.registered} registrados.</Hint>}
        </div>
        <div>
          <FieldLabel htmlFor="acc-success" optional>
            Mensaje al registrarse
          </FieldLabel>
          <textarea
            id="acc-success"
            rows={3}
            className={cn(inputClass, 'h-auto resize-none py-2.5 leading-relaxed')}
            value={draft.successMessage}
            onChange={e => set('successMessage', e.target.value)}
            placeholder="¡Te esperamos! Llegá 15 minutos antes para acreditarte."
          />
        </div>
        <p className="rounded-xl bg-gray-50 px-3.5 py-2.5 text-[12px] text-gray-500">
          {event.no_qr
            ? 'La confirmación llega por email, sin QR.'
            : event.whatsapp_enabled
            ? 'Tu cuenta tiene WhatsApp: si mostrás el campo Celular en el formulario, la gente puede pedir el QR también por WhatsApp.'
            : 'El QR llega por email. Para mandarlo también por WhatsApp, pedile a Nubapay que lo active en tu cuenta.'}
        </p>
      </Panel>

      <SmsReportPanel />

      {event.membership !== 'staff' && (
        <Panel variant="section" title="Eliminar evento" description="Borra el evento, el formulario y todos los registros. No se puede deshacer.">
          <div className="flex items-center justify-between gap-4">
            <p className="text-[13px] text-gray-600">
              {event.counts.registered > 0
                ? `Tiene ${event.counts.registered} ${event.counts.registered === 1 ? 'registro' : 'registros'}${event.no_qr ? '' : ': sus QR dejan de funcionar'}.`
                : 'Todavía no tiene registros.'}
            </p>
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 text-[13px] font-medium text-red-600 transition-colors hover:bg-red-50"
            >
              <Trash2 size={14} strokeWidth={1.75} aria-hidden /> Eliminar evento
            </button>
          </div>
        </Panel>
      )}

      <SaveBar
        visible={hasChanges}
        message={tried && invalid ? 'Revisá los campos marcados.' : undefined}
        saving={saving}
        onDiscard={() => {
          setDraft(saved)
          setTried(false)
        }}
        onSave={() => void save()}
      />

      <ConfirmDialog
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => void remove()}
        title={`¿Eliminar “${event.name}”?`}
        confirmLabel="Eliminar evento"
        busyLabel="Eliminando…"
        busy={deleting}
      >
        {event.counts.registered > 0
          ? `Se borran el formulario y los ${event.counts.registered} registros.${event.no_qr ? '' : ' Sus QR dejan de funcionar.'}`
          : 'Se borran el evento y su formulario.'}{' '}
        No se puede deshacer.
      </ConfirmDialog>
    </div>
  )
}
