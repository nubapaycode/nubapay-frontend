'use client'

import { CalendarDays, Check, Copy, FileText, Image as ImageIcon, LayoutGrid, Link2, List, ListChecks, MapPin, Plus, QrCode, UsersRound } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

import { Btn, ErrorNote, StatusPill, formatDate, publicUrl } from '@/components/accreditation/ui'
import { DrawerField, fieldClass } from '@/components/organizer/catalog/CatalogDrawerParts'
import { DateTimeField } from '@/components/organizer/DateTimeField'
import { FormDrawer, drawerCancelClass, drawerPrimaryClass } from '@/components/organizer/FormDrawer'
import { organizerAccentFilledButtonStyle } from '@/lib/organizerAccentCss'
import { OrganizerToolHeading } from '@/components/organizer/OrganizerToolHeading'
import { Skeleton } from '@/components/ui/Skeleton'
import { type AccreditationEvent, createAccreditationEvent, fetchAccreditationEvents } from '@/lib/accreditation'
import { ACCREDITATION_HOME } from '@/lib/modules'
import { SkeletonRegion, TableSkeleton } from '@/components/organizer/skeletons'
import { cn } from '@/lib/utils'

type Layout = 'grid' | 'list'
const LAYOUT_KEY = 'nubapay_accreditation_layout'

/** Columnas de la lista: evento, fecha, lugar, registrados, acreditados y el link. */
const LIST_GRID = 'md:grid-cols-[minmax(240px,1.6fr)_130px_minmax(120px,1fr)_96px_140px_44px] md:gap-x-4'

/** Lista de eventos de acreditación del organizador + alta. */
export function AccreditationEventsView() {
  const router = useRouter()
  const [events, setEvents] = useState<AccreditationEvent[] | null>(null)
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)
  // Lista o grilla (por defecto, lista): se recuerda en este navegador.
  const [layout, setLayoutState] = useState<Layout>(() => {
    if (typeof window === 'undefined') return 'list'
    return window.localStorage.getItem(LAYOUT_KEY) === 'grid' ? 'grid' : 'list'
  })
  const setLayout = (l: Layout) => {
    setLayoutState(l)
    try {
      window.localStorage.setItem(LAYOUT_KEY, l)
    } catch {
      /* sin almacenamiento */
    }
  }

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
        actions={
          <div className="flex items-center gap-2">
            <div role="radiogroup" aria-label="Vista" className="flex h-9 items-center rounded-xl border border-gray-200 bg-white p-0.5">
              {(
                [
                  { key: 'list', label: 'Lista', Icon: List },
                  { key: 'grid', label: 'Grilla', Icon: LayoutGrid },
                ] as const
              ).map(({ key, label, Icon }) => (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={layout === key}
                  aria-label={label}
                  title={label}
                  onClick={() => setLayout(key)}
                  className={cn(
                    'flex h-full w-8 items-center justify-center rounded-[9px] transition-colors',
                    layout === key ? 'bg-gray-100 text-gray-900' : 'text-gray-400 hover:text-gray-700',
                  )}
                >
                  <Icon size={15} strokeWidth={1.75} aria-hidden />
                </button>
              ))}
            </div>
            <Btn onClick={() => setCreating(true)}>
              <Plus size={15} aria-hidden /> Nuevo evento
            </Btn>
          </div>
        }
      />
      <ErrorNote>{error}</ErrorNote>
      {events === null && !error && layout === 'list' ? (
        <SkeletonRegion label="Cargando eventos">
          <TableSkeleton
            grid={LIST_GRID}
            rows={4}
            header={['w-16', 'w-12', 'w-12', 'w-16', 'w-16', '']}
            cells={[
              { type: 'stack', w: ['w-36', 'w-28', 'w-40'], w2: ['w-16', 'w-20', 'w-14'] },
              { type: 'text', w: ['w-20', 'w-24'] },
              { type: 'text', w: ['w-24', 'w-16'] },
              { type: 'text', w: 'w-8' },
              { type: 'bar', w: 'w-16' },
              { type: 'empty' },
            ]}
          />
        </SkeletonRegion>
      ) : events === null && !error ? (
        <SkeletonRegion label="Cargando eventos">
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ['w-40', 'w-28'],
              ['w-32', 'w-36'],
              ['w-44', 'w-24'],
            ].map(([w1, w2], i) => (
              <li key={i} className="overflow-hidden rounded-2xl border border-line bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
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
                <div className="flex items-center justify-between border-t border-gray-100 px-4 py-2.5">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="size-6 rounded-lg" />
                </div>
              </li>
            ))}
          </ul>
        </SkeletonRegion>
      ) : events && events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 px-6 py-14 text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-gray-100 text-gray-900">
            <UsersRound size={22} strokeWidth={1.75} aria-hidden />
          </span>
          <h2 className="mt-4 text-[16px] font-medium text-gray-900">Todavía no creaste eventos</h2>
          <p className="mx-auto mt-1 max-w-sm text-[13px] text-gray-500">
            Creá un evento, armá el formulario y compartí el link. Cada asistente recibe su QR, o los buscás por nombre o DNI en una lista.
          </p>
          <Btn className="mt-5" onClick={() => setCreating(true)}>
            <Plus size={15} aria-hidden /> Crear evento
          </Btn>
        </div>
      ) : layout === 'list' ? (
        <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
          <div className={cn('hidden border-b border-gray-100 bg-gray-50/70 px-4 py-2.5 text-[11.5px] text-gray-500 md:grid', LIST_GRID)}>
            <span>Evento</span>
            <span>Fecha</span>
            <span>Lugar</span>
            <span className="text-right">Registrados</span>
            <span>Acreditados</span>
            <span />
          </div>
          <ul className="divide-y divide-gray-100">
            {events?.map(ev => {
              const { registered, checked_in } = ev.counts
              const pct = registered > 0 ? Math.min(100, Math.round((checked_in / registered) * 100)) : 0
              return (
                <li key={ev.id} className="relative transition-colors hover:bg-gray-50/80">
                  <div className={cn('grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 px-4 py-3', LIST_GRID)}>
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="h-10 w-14 shrink-0 overflow-hidden rounded-lg bg-gray-100">
                        {ev.cover_image_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={ev.cover_image_url} alt="" className="size-full object-cover" />
                        ) : (
                          <div className="flex size-full items-center justify-center text-gray-300">
                            <CalendarDays size={16} strokeWidth={1.5} aria-hidden />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        {/* El link cubre toda la fila; el botón de copiar queda por encima. */}
                        <Link
                          href={`${ACCREDITATION_HOME}/${ev.id}/resumen`}
                          className="block truncate text-[13px] font-medium text-gray-900 outline-none after:absolute after:inset-0 focus-visible:underline"
                        >
                          {ev.name}
                        </Link>
                        <div className="mt-0.5">
                          <StatusPill accepting={ev.accepting} status={ev.status} />
                        </div>
                      </div>
                    </div>
                    <span className="hidden truncate text-[12.5px] tabular-nums text-gray-600 md:block">
                      {ev.starts_at ? formatDate(ev.starts_at) : <span className="text-gray-300">—</span>}
                    </span>
                    <span className="hidden truncate text-[12.5px] text-gray-600 md:block">
                      {ev.venue ?? <span className="text-gray-300">—</span>}
                    </span>
                    <span className="hidden text-right text-[13px] tabular-nums text-gray-900 md:block">{registered}</span>
                    <div className="col-span-2 min-w-0 md:col-span-1">
                      <p className="text-[12px] tabular-nums text-gray-700">
                        {checked_in} <span className="text-gray-400">· {pct}%</span>
                        <span className="text-gray-400 md:hidden"> de {registered} registrados</span>
                      </p>
                      <div className="mt-1 h-1 w-full max-w-[120px] overflow-hidden rounded-full bg-gray-100">
                        <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                    <div className="relative col-start-2 row-start-1 flex justify-end md:col-start-auto md:row-start-auto">
                      <button
                        type="button"
                        onClick={() => void copyLink(ev.slug)}
                        aria-label={`Copiar link del formulario de ${ev.name}`}
                        title={copied === ev.slug ? 'Link copiado' : 'Copiar link del formulario'}
                        className="flex size-8 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900"
                      >
                        {copied === ev.slug ? <Check size={14} strokeWidth={2} className="text-emerald-600" aria-hidden /> : <Copy size={14} aria-hidden />}
                      </button>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {events?.map(ev => (
            <li key={ev.id} className="group overflow-hidden rounded-2xl border border-line bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-shadow hover:shadow-md">
              <Link href={`${ACCREDITATION_HOME}/${ev.id}/resumen`} className="block">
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
                    <h3 className="line-clamp-2 text-[15px] font-medium tracking-tight text-gray-900">{ev.name}</h3>
                    <StatusPill accepting={ev.accepting} status={ev.status} />
                  </div>
                  <div className="mt-2 space-y-1 text-[12px] text-gray-500">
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
                  <p className="mt-3 text-[13px] text-gray-700">
                    <strong className="font-medium">{ev.counts.registered}</strong> registrados ·{' '}
                    <strong className="font-medium">{ev.counts.checked_in}</strong> acreditados
                  </p>
                </div>
              </Link>
              <div className="border-t border-gray-100 px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => void copyLink(ev.slug)}
                  className="inline-flex items-center gap-1.5 text-[12px] font-medium text-gray-500 hover:text-gray-900"
                >
                  <Copy size={13} aria-hidden /> {copied === ev.slug ? '¡Link copiado!' : 'Copiar link del formulario'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <CreateEventDrawer
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={ev => router.push(`${ACCREDITATION_HOME}/${ev.id}/evento`)}
      />
    </div>
  )
}

/** Panel lateral para crear un evento de acreditación. Al crearlo se abre su configuración. */
function CreateEventDrawer({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (e: AccreditationEvent) => void }) {
  const [name, setName] = useState('')
  const [startsAt, setStartsAt] = useState('')
  const [noQr, setNoQr] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [tried, setTried] = useState(false)

  // Cada vez que se abre arranca vacío.
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setName('')
      setStartsAt('')
      setNoQr(false)
      setError('')
      setTried(false)
    }
  }

  const nameErr = tried && name.trim().length < 2 ? 'Ponele un nombre al evento.' : ''

  const create = async () => {
    setTried(true)
    if (name.trim().length < 2) return
    setSaving(true)
    setError('')
    const r = await createAccreditationEvent({ name: name.trim(), starts_at: startsAt || null, no_qr: noQr })
    setSaving(false)
    if (!r.ok) {
      setError(r.error)
      return
    }
    onCreated(r.data)
  }

  return (
    <FormDrawer
      open={open}
      onClose={onClose}
      title="Nuevo evento"
      subtitle="Un evento con formulario de registro y control de ingreso."
      footer={
        <>
          <button type="button" onClick={onClose} className={drawerCancelClass}>
            Cancelar
          </button>
          <button type="submit" form="new-accreditation-form" disabled={saving} style={organizerAccentFilledButtonStyle()} className={drawerPrimaryClass}>
            {saving ? 'Creando…' : 'Crear evento'}
          </button>
        </>
      }
    >
      <form
        id="new-accreditation-form"
        noValidate
        className="flex flex-col gap-5"
        onSubmit={e => {
          e.preventDefault()
          void create()
        }}
      >
        <DrawerField label="Nombre del evento" htmlFor="acc-name" error={nameErr}>
          <input
            id="acc-name"
            autoFocus
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="Congreso de Innovación 2027"
            maxLength={150}
            className={fieldClass(!!nameErr)}
            disabled={saving}
          />
        </DrawerField>
        <DrawerField label="Fecha y hora" optional>
          <DateTimeField value={startsAt} onChange={setStartsAt} disabled={saving} placeholder="Sin fecha" />
        </DrawerField>

        <fieldset>
          <legend className="mb-1.5 text-[12px] font-medium text-gray-700">Cómo se acreditan</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {[
              { value: false, Icon: QrCode, label: 'Con QR', text: 'Les llega por email y lo escaneás en la entrada.' },
              { value: true, Icon: ListChecks, label: 'Sin QR', text: 'Los buscás por nombre o DNI en una lista. Podés importarla de un Excel.' },
            ].map(({ value, Icon, label, text }) => (
              <label
                key={label}
                className={cn(
                  'flex cursor-pointer gap-2.5 rounded-xl border p-3 transition-colors focus-within:ring-4 focus-within:ring-gray-900/5',
                  noQr === value ? 'border-gray-900 bg-gray-50' : 'border-gray-200 hover:border-gray-300',
                )}
              >
                <input type="radio" name="acc-mode" className="sr-only" checked={noQr === value} onChange={() => setNoQr(value)} disabled={saving} />
                <Icon size={16} strokeWidth={1.75} className="mt-0.5 shrink-0 text-gray-500" aria-hidden />
                <span>
                  <span className="block text-[13px] font-medium text-gray-900">{label}</span>
                  <span className="mt-0.5 block text-[12px] leading-snug text-gray-500">{text}</span>
                </span>
              </label>
            ))}
          </div>
          <p className="mt-1.5 text-[11.5px] text-gray-400">Lo podés cambiar después en Evento.</p>
        </fieldset>

        <div className="rounded-xl border border-gray-200 bg-gray-50/70 px-4 py-3.5">
          <p className="text-[12px] font-medium text-gray-700">Después de crearlo</p>
          <ul className="mt-2 space-y-2">
            {[
              { Icon: FileText, text: 'El formulario arranca con nombre, apellido, organización y email. Podés sumar campos.' },
              { Icon: ImageIcon, text: 'Cargás la portada y las redes que se ven en el formulario.' },
              { Icon: Link2, text: 'Compartís el link y te va llegando la lista de asistentes.' },
            ].map(({ Icon, text }) => (
              <li key={text} className="flex gap-2.5 text-[12.5px] leading-snug text-gray-600">
                <Icon size={14} strokeWidth={1.75} className="mt-px shrink-0 text-gray-400" aria-hidden />
                {text}
              </li>
            ))}
          </ul>
        </div>

        {error && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12.5px] text-red-700">
            {error}
          </p>
        )}
      </form>
    </FormDrawer>
  )
}
