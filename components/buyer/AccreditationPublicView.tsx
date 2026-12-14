'use client'

import {
  ArrowRight,
  CalendarDays,
  Check,
  Download,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  PauseCircle,
} from 'lucide-react'
import { type FormEvent, type ReactNode, useState } from 'react'

import {
  type AnswerValue,
  type FormField,
  type PublicAccreditation,
  SOCIAL_NETWORKS,
  qrImageUrl,
  socialHref,
  downloadAccreditationPdf,
  submitAccreditation,
} from '@/lib/accreditation'
import { SocialIcon } from '@/components/ui/SocialIcon'
import { BUYER_COLORS, BUYER_FONT } from '@/lib/buyerUi'
import { cn } from '@/lib/utils'

/** Lo que se muestra (y va al PDF) después de registrarse. */
type Registered = { orderId: string | null; noQr: boolean; firstName: string; fullName: string; organization: string | null; email: string; whatsapp: boolean }

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

const inputBase =
  'w-full min-w-0 rounded-xl border bg-white px-3.5 py-2.5 text-[15px] text-[#0A0A0F] outline-none transition-[border-color,box-shadow] placeholder:text-[#A8A8B3] focus:border-[#0A0A0F] focus:ring-4 focus:ring-black/5'

function inputState(invalid: boolean) {
  return invalid ? 'border-red-500 focus:border-red-500 focus:ring-red-500/10' : 'border-black/10 hover:border-black/20'
}


const HAS_ZONE = /(Z|[+-]\d{2}:?\d{2})$/

/**
 * Las fechas de acreditación llegan como hora de pared sin zona ("2026-12-07T16:45:00").
 * Se formatean con una zona fija (UTC para las que no traen zona, Argentina para las que sí) y
 * reloj de 24 h: así el servidor y el navegador generan el mismo texto, sin importar la zona del
 * equipo ni los espacios especiales que algunos ICU ponen en "p. m.".
 */
function parseWallClock(iso: string): { date: Date; timeZone: string } | null {
  const zoned = HAS_ZONE.test(iso)
  const date = new Date(zoned || !iso.includes('T') ? iso : `${iso}Z`)
  if (isNaN(date.getTime())) return null
  return { date, timeZone: zoned ? 'America/Argentina/Buenos_Aires' : 'UTC' }
}

function fmt(date: Date, timeZone: string, opts: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('es-AR', { timeZone, ...opts }).format(date).replace(/[\u00a0\u202f]/g, ' ')
}

function formatWhen(startsAt: string | null, endsAt: string | null): string {
  if (!startsAt) return ''
  const start = parseWallClock(startsAt)
  if (!start) return ''
  const { date: s, timeZone } = start
  const time = (d: Date) => fmt(d, timeZone, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  const dayKey = (d: Date) => fmt(d, timeZone, { year: 'numeric', month: '2-digit', day: '2-digit' })
  const hasTime = time(s) !== '00:00'
  const day = fmt(s, timeZone, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  let out = day.charAt(0).toUpperCase() + day.slice(1)
  if (hasTime) out += ` · ${time(s)}`
  const end = endsAt ? parseWallClock(endsAt) : null
  if (end) {
    const e = end.date
    out += dayKey(e) === dayKey(s)
      ? ` a ${time(e)}`
      : ` al ${fmt(e, timeZone, { day: 'numeric', month: 'long' })}`
  }
  return out
}

/** Página pública: portada, info del evento, redes y el formulario de acreditación. */
export function AccreditationPublicView({ slug, info }: { slug: string; info: PublicAccreditation }) {
  const { event } = info
  const [done, setDone] = useState<null | Registered>(null)
  const when = formatWhen(event.starts_at, event.ends_at)
  const socials = SOCIAL_NETWORKS.filter(n => event.socials?.[n.key])

  return (
    <div className="min-h-dvh bg-[#F6F6F8]" style={{ fontFamily: BUYER_FONT }}>
      <div className="mx-auto w-full max-w-2xl pb-16 sm:px-6 sm:pt-8">
        <article className="overflow-hidden bg-white sm:rounded-3xl sm:border sm:border-black/[0.06] sm:shadow-[0_1px_3px_rgba(16,24,40,0.05)]">
          {event.cover_image_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={event.cover_image_url} alt="" className="aspect-[16/8] w-full object-cover" />
          )}
          <header className="px-5 pb-6 pt-6 sm:px-8">
            <span
              className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wide"
              style={{ background: BUYER_COLORS.accent, color: BUYER_COLORS.accentText }}
            >
              Acreditación
            </span>
            <h1 className="mt-3 text-[26px] font-medium leading-tight tracking-tight text-[#0A0A0F] sm:text-[30px]">{event.name}</h1>
            <div className="mt-4 space-y-2 text-[14px] text-[#55555F]">
              {when && (
                <p className="flex items-start gap-2.5">
                  <CalendarDays size={17} strokeWidth={1.75} className="mt-0.5 shrink-0 text-[#0A0A0F]" aria-hidden />
                  {when}
                </p>
              )}
              {(event.venue || event.address) && (
                <p className="flex items-start gap-2.5">
                  <MapPin size={17} strokeWidth={1.75} className="mt-0.5 shrink-0 text-[#0A0A0F]" aria-hidden />
                  <span>
                    {event.venue && <span className="font-medium text-[#0A0A0F]">{event.venue}</span>}
                    {event.venue && event.address && <br />}
                    {event.address}
                    {event.maps_url && (
                      <>
                        {' · '}
                        <a href={event.maps_url} target="_blank" rel="noreferrer" className="font-medium text-[#0A0A0F] underline underline-offset-2">
                          Ver mapa
                        </a>
                      </>
                    )}
                  </span>
                </p>
              )}
            </div>
            {event.description && <p className="mt-5 whitespace-pre-line text-[15px] leading-relaxed text-[#2A2A33]">{event.description}</p>}
            {socials.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-2">
                {socials.map(n => {
                  return (
                    <a
                      key={n.key}
                      href={socialHref(n.key, event.socials[n.key]!)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full border border-black/10 px-3 py-1.5 text-[13px] font-medium text-[#0A0A0F] hover:bg-gray-50"
                    >
                      <SocialIcon network={n.key} /> {n.label}
                    </a>
                  )
                })}
              </div>
            )}
          </header>

          <div className="border-t border-black/[0.06]">
            {done ? (
              <Success done={done} message={event.success_message} event={event} />
            ) : !info.accepting || info.full ? (
              <Closed full={info.full && info.accepting} />
            ) : (
              <RegistrationForm
                slug={slug}
                fields={info.fields}
                whatsappAvailable={info.whatsapp_available}
                noQr={!!info.no_qr}
                onDone={setDone}
              />
            )}
          </div>
        </article>
      </div>
    </div>
  )
}

function Closed({ full }: { full: boolean }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-gray-100 text-[#0A0A0F]">
        <PauseCircle size={22} strokeWidth={1.75} aria-hidden />
      </span>
      <h2 className="mt-4 text-[18px] font-medium text-[#0A0A0F]">{full ? 'Cupo completo' : 'Registro cerrado'}</h2>
      <p className="mt-1 max-w-sm text-[14px] text-[#6B6B78]">
        {full ? 'Ya no quedan lugares para este evento.' : 'Este evento no está recibiendo registros en este momento.'}
      </p>
    </div>
  )
}

function Success({
  done,
  message,
  event,
}: {
  done: Registered
  message: string | null
  event: PublicAccreditation['event']
}) {
  const [downloading, setDownloading] = useState(false)
  const [pdfError, setPdfError] = useState('')

  const downloadPdf = async () => {
    if (!done.orderId) return
    setDownloading(true)
    setPdfError('')
    try {
      await downloadAccreditationPdf({
        orderId: done.orderId,
        eventName: event.name,
        personName: done.fullName,
        organization: done.organization,
        startsAt: event.starts_at,
        venue: event.venue,
      })
    } catch {
      setPdfError('No se pudo armar el PDF. Probá de nuevo.')
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      <span className="flex size-12 items-center justify-center rounded-full" style={{ background: BUYER_COLORS.accent, color: BUYER_COLORS.accentText }}>
        <Check size={24} strokeWidth={2.25} aria-hidden />
      </span>
      <h2 className="mt-4 text-[22px] font-medium tracking-tight text-[#0A0A0F]">
        ¡Listo{done.firstName ? `, ${done.firstName}` : ''}!
      </h2>
      <p className="mt-1 max-w-sm text-[14px] text-[#6B6B78]">
        {done.noQr ? 'Te registraste al evento. En la entrada te buscan por tu DNI.' : 'Tu acreditación está confirmada. Mostrá este QR en la entrada.'}
      </p>
      {done.orderId && (
        <div className="mt-6 rounded-2xl border border-black/[0.07] bg-white p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qrImageUrl(done.orderId, 240)} width={240} height={240} alt="Tu QR de acceso" className="rounded-lg" />
          <p className="mt-2 font-mono text-[11px] tracking-[0.1em] text-[#A8A8B3]">#{done.orderId.slice(0, 8).toUpperCase()}</p>
        </div>
      )}
      {done.orderId && (
        <button
          type="button"
          onClick={() => void downloadPdf()}
          disabled={downloading}
          className="mt-4 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-[14px] font-medium transition-opacity disabled:opacity-60"
          style={{ background: BUYER_COLORS.accent, color: BUYER_COLORS.accentText }}
        >
          {downloading ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Download size={16} aria-hidden />}
          {downloading ? 'Armando PDF…' : 'Descargar PDF'}
        </button>
      )}
      {pdfError && <p className="mt-2 text-[12px] font-medium text-red-600">{pdfError}</p>}
      <p className="mt-5 flex items-center gap-1.5 text-[13px] text-[#55555F]">
        <Mail size={14} aria-hidden /> {done.noQr ? 'Te mandamos la confirmación a' : 'También te lo mandamos a'} <strong className="font-medium text-[#0A0A0F]">{done.email}</strong>
      </p>
      {done.whatsapp && (
        <p className="mt-1.5 flex items-center gap-1.5 text-[13px] text-[#55555F]">
          <MessageCircle size={14} aria-hidden /> y por WhatsApp
        </p>
      )}
      {message && <p className="mt-6 max-w-md whitespace-pre-line rounded-2xl bg-[#F6F6F8] px-4 py-3 text-[14px] text-[#2A2A33]">{message}</p>}
    </div>
  )
}

function emptyAnswers(fields: FormField[]): Record<string, AnswerValue> {
  const a: Record<string, AnswerValue> = {}
  for (const f of fields) a[f.key] = f.type === 'checkbox' ? false : f.type === 'choice' && f.multiple ? [] : ''
  return a
}

function clientError(f: FormField, v: AnswerValue): string | null {
  if (f.type === 'checkbox') return f.required && v !== true ? `Marcá «${f.label}»` : null
  const empty = Array.isArray(v) ? v.length === 0 : !String(v ?? '').trim()
  if (empty) return f.required ? (f.type === 'choice' ? 'Elegí una opción' : 'Completá este campo') : null
  if (f.key === 'email' && !EMAIL_RE.test(String(v).trim())) return 'Ingresá un email válido: ahí te llega la confirmación'
  return null
}

function RegistrationForm({
  slug,
  fields,
  whatsappAvailable,
  noQr,
  onDone,
}: {
  slug: string
  fields: FormField[]
  whatsappAvailable: boolean
  noQr: boolean
  onDone: (d: Registered) => void
}) {
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>(() => emptyAnswers(fields))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [whatsapp, setWhatsapp] = useState(false)
  const [website, setWebsite] = useState('') // señuelo anti-bots
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')

  const set = (key: string, value: AnswerValue) => {
    setAnswers(a => ({ ...a, [key]: value }))
    setErrors(e => {
      if (!e[key]) return e
      const next = { ...e }
      delete next[key]
      return next
    })
  }

  const phoneValue = String(answers.phone ?? '').trim()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setInfo('')
    const errs: Record<string, string> = {}
    for (const f of fields) {
      const msg = clientError(f, answers[f.key])
      if (msg) errs[f.key] = msg
    }
    setErrors(errs)
    const first = Object.keys(errs)[0]
    if (first) {
      document.getElementById(`acc-f-${first}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    setSubmitting(true)
    const r = await submitAccreditation(slug, { answers, whatsapp_opt_in: whatsapp && !!phoneValue, website })
    setSubmitting(false)
    if (!r.ok) {
      if (r.code === 'already_registered') {
        setInfo(r.error)
        return
      }
      if (r.field) setErrors(x => ({ ...x, [r.field!]: r.error }))
      setError(r.error)
      return
    }
    const reg = r.data.registration
    onDone({
      orderId: reg?.order_id ?? null,
      // Lo que respondió el servidor manda: la página puede tener unos segundos de caché.
      noQr: reg ? !reg.order_id : noQr,
      firstName: reg?.first_name ?? String(answers.first_name ?? ''),
      fullName: `${String(answers.first_name ?? '').trim()} ${String(answers.last_name ?? '').trim()}`.trim(),
      organization: String(answers.organization ?? '').trim() || null,
      email: reg?.email ?? String(answers.email ?? ''),
      whatsapp: !!reg?.whatsapp,
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Nombre y apellido en una fila cuando van seguidos.
  return (
    <form onSubmit={submit} noValidate className="px-5 py-6 sm:px-8 sm:py-8">
      <h2 className="text-[18px] font-medium tracking-tight text-[#0A0A0F]">Acreditate</h2>
      <p className="mt-0.5 text-[13px] text-[#8A8A96]">{noQr ? 'Completá tus datos para registrarte.' : 'Completá tus datos y te mandamos el QR para entrar.'}</p>

      <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
        {fields.map(f => (
          <div key={f.key} id={`acc-f-${f.key}`} className={cn(isWide(f) && 'sm:col-span-2')}>
            <FieldInput field={f} value={answers[f.key]} error={errors[f.key]} onChange={v => set(f.key, v)} />
            {f.key === 'phone' && whatsappAvailable && (
              <label className="mt-2.5 flex cursor-pointer items-center gap-2.5 text-[13px] text-[#2A2A33]">
                <input type="checkbox" className="size-4 accent-[#0A0A0F]" checked={whatsapp} onChange={e => setWhatsapp(e.target.checked)} />
                <SocialIcon network="whatsapp" className="text-[#25D366]" /> Quiero recibir el QR también por WhatsApp
              </label>
            )}
          </div>
        ))}
      </div>

      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="acc-website">Sitio web</label>
        <input id="acc-website" type="text" tabIndex={-1} autoComplete="off" value={website} onChange={e => setWebsite(e.target.value)} />
      </div>

      {info && (
        <p role="status" className="mt-6 rounded-xl bg-blue-50 px-3.5 py-2.5 text-[13px] font-medium text-blue-800">
          {info}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-6 rounded-xl bg-red-50 px-3.5 py-2.5 text-[13px] font-medium text-red-700">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-[15px] font-medium transition-opacity disabled:opacity-60"
        style={{ background: BUYER_COLORS.accent, color: BUYER_COLORS.accentText }}
      >
        {submitting ? <Loader2 size={17} className="animate-spin" aria-hidden /> : null}
        {submitting ? 'Enviando…' : 'Confirmar acreditación'}
        {!submitting && <ArrowRight size={17} aria-hidden />}
      </button>
      <p className="mt-3 text-center text-[12px] text-[#9A9AA8]">Sin cargo. Tus datos los recibe solo el organizador del evento.</p>
    </form>
  )
}

function isWide(f: FormField): boolean {
  if (f.key === 'first_name' || f.key === 'last_name') return false
  if (f.type === 'number' || f.type === 'date') return false
  return true
}

function FieldInput({
  field: f,
  value,
  error,
  onChange,
}: {
  field: FormField
  value: AnswerValue
  error?: string
  onChange: (v: AnswerValue) => void
}) {
  const id = `acc-in-${f.key}`
  const label = (
    <span className="text-[13px] font-medium text-[#2A2A33]">
      {f.label}
      {!f.required && f.type !== 'checkbox' && <span className="ml-1 font-normal text-[#9A9AA8]">(opcional)</span>}
    </span>
  )
  const footer: ReactNode = error ? (
    <p className="mt-1.5 text-[12px] font-medium text-red-600">{error}</p>
  ) : f.help ? (
    <p className="mt-1.5 text-[12px] text-[#8A8A96]">{f.help}</p>
  ) : null

  if (f.type === 'checkbox') {
    return (
      <div>
        <label htmlFor={id} className={cn('flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3', error ? 'border-red-500' : 'border-black/10')}>
          <input id={id} type="checkbox" className="mt-0.5 size-4 shrink-0 accent-[#0A0A0F]" checked={value === true} onChange={e => onChange(e.target.checked)} />
          <span className="text-[14px] text-[#2A2A33]">
            {f.label}
            {f.required && <span className="ml-0.5 text-red-500">*</span>}
          </span>
        </label>
        {footer}
      </div>
    )
  }

  if (f.type === 'choice') {
    const selected = Array.isArray(value) ? value : value ? [String(value)] : []
    const toggle = (opt: string) => {
      if (f.multiple) onChange(selected.includes(opt) ? selected.filter(o => o !== opt) : [...selected, opt])
      else onChange(opt)
    }
    return (
      <fieldset>
        <legend className="mb-2">
          {label}
          {f.multiple && <span className="ml-1.5 text-[12px] font-normal text-[#9A9AA8]">Podés elegir varias</span>}
        </legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {(f.options ?? []).map(opt => {
            const on = selected.includes(opt)
            return (
              <label
                key={opt}
                className={cn(
                  'flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-[14px] transition-colors',
                  on ? 'border-[#0A0A0F] bg-[#0A0A0F]/[0.03] text-[#0A0A0F]' : error ? 'border-red-300' : 'border-black/10 text-[#2A2A33] hover:border-black/20',
                )}
              >
                <input
                  type={f.multiple ? 'checkbox' : 'radio'}
                  name={id}
                  className="size-4 shrink-0 accent-[#0A0A0F]"
                  checked={on}
                  onChange={() => toggle(opt)}
                />
                {opt}
              </label>
            )
          })}
        </div>
        {footer}
      </fieldset>
    )
  }

  const common = {
    id,
    value: String(value ?? ''),
    onChange: (e: { target: { value: string } }) => onChange(e.target.value),
    className: cn(inputBase, inputState(!!error)),
    'aria-invalid': !!error,
  }

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block">
        {label}
      </label>
      {f.type === 'textarea' ? (
        <textarea rows={4} maxLength={2000} {...common} />
      ) : (
        <input
          type={f.key === 'email' ? 'email' : f.key === 'phone' ? 'tel' : f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text'}
          autoComplete={
            f.key === 'first_name'
              ? 'given-name'
              : f.key === 'last_name'
                ? 'family-name'
                : f.key === 'email'
                  ? 'email'
                  : f.key === 'organization'
                    ? 'organization'
                    : f.key === 'phone'
                      ? 'tel'
                      : 'off'
          }
          inputMode={f.type === 'number' ? 'decimal' : undefined}
          maxLength={f.type === 'text' ? 500 : undefined}
          {...common}
        />
      )}
      {footer}
    </div>
  )
}
