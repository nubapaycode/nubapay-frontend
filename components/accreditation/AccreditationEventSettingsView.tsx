'use client'

import { Copy, ExternalLink, ImagePlus, Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'

import { useAccreditationEvent } from '@/components/accreditation/AccreditationEventContext'
import { Btn, ErrorNote, FieldLabel, Hint, Panel, Switch, inputClass, publicUrl, toLocalInput } from '@/components/accreditation/ui'
import { OrganizerToolHeading } from '@/components/organizer/OrganizerToolHeading'
import { SocialIcon } from '@/components/ui/SocialIcon'
import { SOCIAL_NETWORKS, type Socials, deleteAccreditationEvent, patchAccreditationEvent } from '@/lib/accreditation'
import { ACCREDITATION_HOME } from '@/lib/modules'
import { uploadEventCoverImage } from '@/lib/supabase/uploadEventCover'

/** Datos del evento: portada, descripción, fecha, lugar, redes, cupo, link y si acepta registros. */
export function AccreditationEventSettingsView() {
  const router = useRouter()
  const { event, setEvent } = useAccreditationEvent()
  const cfg = event.config!

  const [name, setName] = useState(event.name)
  const [description, setDescription] = useState(event.description ?? '')
  const [startsAt, setStartsAt] = useState(toLocalInput(event.starts_at))
  const [endsAt, setEndsAt] = useState(toLocalInput(event.ends_at))
  const [venue, setVenue] = useState(cfg.venue ?? '')
  const [address, setAddress] = useState(cfg.address ?? '')
  const [mapsUrl, setMapsUrl] = useState(cfg.maps_url ?? '')
  const [socials, setSocials] = useState<Socials>(cfg.socials ?? {})
  const [capacity, setCapacity] = useState(event.capacity != null ? String(event.capacity) : '')
  const [successMessage, setSuccessMessage] = useState(cfg.success_message ?? '')
  const [slug, setSlug] = useState(event.slug)

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [copied, setCopied] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const save = async () => {
    setSaving(true)
    setError('')
    const r = await patchAccreditationEvent(event.id, {
      name: name.trim(),
      description: description.trim() || null,
      starts_at: startsAt || null,
      ends_at: endsAt || null,
      venue: venue.trim() || null,
      address: address.trim() || null,
      maps_url: mapsUrl.trim() || null,
      socials,
      success_message: successMessage.trim() || null,
      capacity: capacity.trim() ? Number(capacity) : null,
      slug: slug.trim(),
    })
    setSaving(false)
    if (!r.ok) {
      setError(r.error)
      return
    }
    setEvent(r.data)
    setSlug(r.data.slug)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  const toggleAccepting = async (accepting: boolean) => {
    const r = await patchAccreditationEvent(event.id, { accepting })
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
    const msg =
      event.counts.registered > 0
        ? `Vas a eliminar "${event.name}" y sus ${event.counts.registered} registros. Los QR dejan de funcionar. ¿Seguro?`
        : `¿Eliminar "${event.name}"?`
    if (!window.confirm(msg)) return
    const r = await deleteAccreditationEvent(event.id)
    if (r.ok) router.replace(ACCREDITATION_HOME)
    else setError(r.error)
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-16">
      <OrganizerToolHeading
        title="Evento"
        description="Lo que ve la gente en la página del formulario."
        actions={
          <Btn onClick={() => void save()} loading={saving}>
            {saved ? 'Guardado' : 'Guardar cambios'}
          </Btn>
        }
      />
      <ErrorNote>{error}</ErrorNote>

      <Panel
        title="Link del formulario"
        description="Compartilo para que la gente se registre."
        actions={<Switch label="Recibir registros" checked={cfg.accepting} onChange={v => void toggleAccepting(v)} />}
      >
        <div className="flex flex-col gap-2 sm:flex-row">
          <code className="min-w-0 flex-1 truncate rounded-xl bg-gray-50 px-3.5 py-2.5 text-[13px] text-[#2A2A33]">{publicUrl(event.slug)}</code>
          <div className="flex gap-2">
            <Btn variant="secondary" onClick={() => void copyLink()}>
              <Copy size={14} aria-hidden /> {copied ? 'Copiado' : 'Copiar'}
            </Btn>
            <a
              href={`/acreditacion/${event.slug}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-black/10 px-3.5 py-2 text-[13px] font-semibold text-[#0A0A0F] hover:bg-gray-50"
            >
              <ExternalLink size={14} aria-hidden /> Ver
            </a>
          </div>
        </div>
        <p className="text-[12px] text-[#8A8A96]">
          {cfg.accepting ? 'El formulario está recibiendo registros.' : 'Registro cerrado: la página muestra un aviso y no acepta nuevos registros.'}
        </p>
        <div>
          <FieldLabel htmlFor="acc-slug">Identificador del link</FieldLabel>
          <input id="acc-slug" className={inputClass} value={slug} onChange={e => setSlug(e.target.value)} />
          <Hint>Si lo cambiás, el link anterior deja de funcionar.</Hint>
        </div>
      </Panel>

      <Panel title="Portada y descripción">
        <div>
          <FieldLabel>Portada</FieldLabel>
          {event.cover_image_url ? (
            <div className="relative overflow-hidden rounded-xl border border-black/10">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={event.cover_image_url} alt="" className="aspect-[16/7] w-full object-cover" />
              <div className="absolute right-2 top-2 flex gap-2">
                <Btn variant="secondary" onClick={() => fileRef.current?.click()} loading={uploading}>Cambiar</Btn>
                <Btn variant="danger" onClick={() => void removeCover()} aria-label="Quitar portada">
                  <Trash2 size={14} aria-hidden />
                </Btn>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="flex aspect-[16/6] w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-black/15 text-[13px] text-[#8A8A96] hover:bg-gray-50"
            >
              <ImagePlus size={22} strokeWidth={1.5} aria-hidden />
              {uploading ? 'Subiendo…' : 'Subir portada (JPG, PNG o WebP)'}
            </button>
          )}
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={e => void onCover(e.target.files?.[0])} />
        </div>
        <div>
          <FieldLabel htmlFor="acc-name">Nombre</FieldLabel>
          <input id="acc-name" className={inputClass} value={name} onChange={e => setName(e.target.value)} maxLength={150} />
        </div>
        <div>
          <FieldLabel htmlFor="acc-desc" optional>Descripción</FieldLabel>
          <textarea id="acc-desc" rows={5} className={inputClass} value={description} onChange={e => setDescription(e.target.value)} placeholder="De qué se trata, agenda, quiénes pueden acreditarse…" />
        </div>
      </Panel>

      <Panel title="Cuándo y dónde">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="acc-start" optional>Empieza</FieldLabel>
            <input id="acc-start" type="datetime-local" className={inputClass} value={startsAt} onChange={e => setStartsAt(e.target.value)} />
          </div>
          <div>
            <FieldLabel htmlFor="acc-end" optional>Termina</FieldLabel>
            <input id="acc-end" type="datetime-local" className={inputClass} value={endsAt} onChange={e => setEndsAt(e.target.value)} />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="acc-venue" optional>Lugar</FieldLabel>
            <input id="acc-venue" className={inputClass} value={venue} onChange={e => setVenue(e.target.value)} placeholder="Ej. Centro de Convenciones" />
          </div>
          <div>
            <FieldLabel htmlFor="acc-address" optional>Dirección</FieldLabel>
            <input id="acc-address" className={inputClass} value={address} onChange={e => setAddress(e.target.value)} placeholder="Av. Siempre Viva 742, CABA" />
          </div>
        </div>
        <div>
          <FieldLabel htmlFor="acc-maps" optional>Link de Google Maps</FieldLabel>
          <input id="acc-maps" className={inputClass} value={mapsUrl} onChange={e => setMapsUrl(e.target.value)} placeholder="https://maps.app.goo.gl/…" />
        </div>
      </Panel>

      <Panel title="Redes" description="Se muestran como botones en la página del evento. Dejá vacío lo que no uses.">
        <div className="grid gap-4 sm:grid-cols-2">
          {SOCIAL_NETWORKS.map(n => (
            <div key={n.key}>
              <FieldLabel htmlFor={`acc-s-${n.key}`}>
                <span className="inline-flex items-center gap-1.5">
                  <SocialIcon network={n.key} size={13} className="text-[#55555F]" /> {n.label}
                </span>
              </FieldLabel>
              <input
                id={`acc-s-${n.key}`}
                className={inputClass}
                value={socials[n.key] ?? ''}
                onChange={e => setSocials(s => ({ ...s, [n.key]: e.target.value }))}
                placeholder={n.placeholder}
              />
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="Registro">
        <div>
          <FieldLabel htmlFor="acc-cap" optional>Cupo</FieldLabel>
          <input id="acc-cap" type="number" min={1} inputMode="numeric" className={inputClass} value={capacity} onChange={e => setCapacity(e.target.value)} placeholder="Sin límite" />
          <Hint>Al llenarse, el formulario deja de aceptar registros. Hoy hay {event.counts.registered} registrados.</Hint>
        </div>
        <div>
          <FieldLabel htmlFor="acc-success" optional>Mensaje al registrarse</FieldLabel>
          <textarea id="acc-success" rows={3} className={inputClass} value={successMessage} onChange={e => setSuccessMessage(e.target.value)} placeholder="Ej. ¡Te esperamos! Llegá 15 minutos antes para acreditarte." />
        </div>
        {event.whatsapp_enabled ? (
          <Hint>Tu cuenta tiene WhatsApp: si mostrás el campo Celular en el formulario, la gente puede pedir el QR también por WhatsApp.</Hint>
        ) : (
          <Hint>El QR llega por email. Para mandarlo también por WhatsApp, pedile a Nubapay que lo active en tu cuenta.</Hint>
        )}
      </Panel>

      {event.membership !== 'staff' && (
        <Panel title="Eliminar evento" description="Borra el evento, el formulario y todos los registros.">
          <div>
            <Btn variant="danger" onClick={() => void remove()}>
              <Trash2 size={14} aria-hidden /> Eliminar evento
            </Btn>
          </div>
        </Panel>
      )}
    </div>
  )
}
