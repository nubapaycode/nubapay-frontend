'use client'

import { CalendarClock, CircleAlert, Mail, Power, Type } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'

import { DrawerField, fieldClass } from '@/components/organizer/catalog/CatalogDrawerParts'
import { DateTimeField } from '@/components/organizer/DateTimeField'
import { ORGANIZER_MOTION_CSS } from '@/components/organizer/motionStyles'
import { usePageTitleClass } from '@/components/organizer/PageTitleContext'
import { SettingsSection, SwitchRow } from '@/components/organizer/settings/SettingsParts'
import { SkeletonRegion } from '@/components/organizer/skeletons'
import { Skeleton } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import { parseApiDate } from '@/lib/dateTime'
import { PICKUP_POINTS_ENABLED } from '@/lib/features'
import { organizerAccentFilledButtonStyle } from '@/lib/organizerAccentCss'
import { fetchOrganizerEventDetail, patchOrganizerEvent } from '@/lib/organizerEvents'
import type { OrganizerEventDetail } from '@/lib/types/organizer'
import { cn } from '@/lib/utils'

const NAME_MAX = 120
const DESC_MAX = 500
const CUTOFF_PRESETS = [1, 2, 6, 24]

/** true si ambas fechas son el mismo instante (o ambas vacías). */
function sameInstant(a: string | null, b: string | null): boolean {
  if (!a || !b) return !a && !b
  return parseApiDate(a).getTime() === parseApiDate(b).getTime()
}

/**
 * ISO del backend (UTC sin "Z") → "2026-12-01T20:00" en hora local, el formato del selector de fecha.
 */
function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = parseApiDate(iso)
  if (isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function fromLocalInput(v: string): string | null {
  if (!v) return null
  const d = new Date(v)
  return isNaN(d.getTime()) ? null : d.toISOString()
}

const WHEN_FMT = new Intl.DateTimeFormat('es-AR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

/** "6 h", "2 días y 4 h". */
function formatDuration(ms: number): string {
  const totalH = Math.round(ms / 3_600_000)
  if (totalH < 1) return `${Math.max(1, Math.round(ms / 60_000))} min`
  const days = Math.floor(totalH / 24)
  const h = totalH % 24
  if (!days) return `${h} h`
  const d = `${days} ${days === 1 ? 'día' : 'días'}`
  return h ? `${d} y ${h} h` : d
}

type Draft = {
  name: string
  description: string
  startsAt: string
  endsAt: string
  cutoffEnabled: boolean
  cutoffHours: string
  isActive: boolean
  notifyPickupPoint: boolean
}

function draftFrom(ev: OrganizerEventDetail): Draft {
  return {
    name: ev.name,
    description: ev.description ?? '',
    startsAt: toLocalInput(ev.starts_at),
    endsAt: toLocalInput(ev.ends_at),
    cutoffEnabled: ev.purchase_cutoff_hours != null,
    cutoffHours: ev.purchase_cutoff_hours != null ? String(ev.purchase_cutoff_hours) : '',
    isActive: ev.is_active,
    notifyPickupPoint: ev.notify_pickup_point,
  }
}

/** null = sin cierre. NaN = valor inválido. */
function cutoffValue(d: Draft): number | null {
  if (!d.cutoffEnabled) return null
  const n = Number(d.cutoffHours)
  return d.cutoffHours.trim() !== '' && Number.isInteger(n) && n >= 0 && n <= 8760 ? n : NaN
}

function ConfigSkeleton({ pageTitleClass }: { pageTitleClass: string }) {
  const block = (rows: ReactNode) => (
    <div className="grid gap-4 border-t border-gray-100 py-8 first:border-t-0 first:pt-0 md:grid-cols-[240px_minmax(0,1fr)] md:gap-10">
      <div className="flex gap-3 md:block">
        <Skeleton className="size-8 shrink-0 rounded-lg md:mb-3" />
        <div className="w-full space-y-2">
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="h-3 w-full max-w-[200px]" />
          <Skeleton className="h-3 w-32" />
        </div>
      </div>
      <div className="space-y-4 rounded-2xl border border-line bg-white p-5 shadow-card">{rows}</div>
    </div>
  )
  const field = (h = 'h-10') => (
    <div className="space-y-1.5">
      <Skeleton className="h-3 w-20" />
      <Skeleton className={cn(h, 'w-full rounded-xl')} />
    </div>
  )
  const toggle = (
    <div className="flex items-start justify-between gap-4">
      <div className="w-full space-y-2">
        <Skeleton className="h-3.5 w-40" />
        <Skeleton className="h-3 w-full max-w-[320px]" />
      </div>
      <Skeleton className="h-[22px] w-10 shrink-0 rounded-full" />
    </div>
  )
  return (
    <SkeletonRegion label="Cargando configuración" className="mx-auto w-full max-w-[920px]">
      <Skeleton className={cn('mb-6 h-7 w-40', pageTitleClass)} />
      {block(
        <>
          {field()}
          {field('h-24')}
        </>,
      )}
      {block(<div className="grid gap-4 sm:grid-cols-2"><>
            {field()}
            {field()}
          </></div>)}
      {block(
        <>
          {toggle}
          {toggle}
        </>,
      )}
    </SkeletonRegion>
  )
}

// ---------------------------------------------------------------------------
// ConfigView
// ---------------------------------------------------------------------------

export function ConfigView({ eventId }: { eventId: string }) {
  const pageTitleClass = usePageTitleClass()
  const [event, setEvent] = useState<OrganizerEventDetail | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [saving, setSaving] = useState(false)
  const [tried, setTried] = useState(false)
  const { show: showToast, ToastPortal } = useToast()

  useEffect(() => {
    let cancelled = false
    fetchOrganizerEventDetail(eventId).then(res => {
      if (cancelled) return
      if (res.ok) {
        setEvent(res.event)
        setDraft(draftFrom(res.event))
      } else setLoadError(res.error)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [eventId])

  if (loading) return <ConfigSkeleton pageTitleClass={pageTitleClass} />

  if (!event || !draft) {
    return (
      <div className="mx-auto w-full max-w-[920px]">
        <ToastPortal />
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-800">
          {loadError || 'No se pudo cargar el evento.'}
        </p>
      </div>
    )
  }

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft(d => (d ? { ...d, [key]: value } : d))

  // --- Validaciones (se muestran debajo de cada campo) ---
  const name = draft.name.trim()
  const cutoff = cutoffValue(draft)
  const startMs = draft.startsAt ? new Date(draft.startsAt).getTime() : null
  const endMs = draft.endsAt ? new Date(draft.endsAt).getTime() : null
  const nameErr = !name ? 'El evento necesita un nombre.' : ''
  const datesErr = startMs != null && endMs != null && endMs <= startMs ? 'El fin tiene que ser después del inicio.' : ''
  const cutoffErr =
    cutoff !== null && Number.isNaN(cutoff)
      ? 'Poné un número entero de horas (0 a 8760).'
      : cutoff !== null && !draft.startsAt
        ? 'Definí la fecha de inicio para que el cierre funcione.'
        : ''
  const invalid = !!(nameErr || datesErr || cutoffErr)

  const hasChanges =
    name !== event.name ||
    (draft.description.trim() || null) !== event.description ||
    !sameInstant(fromLocalInput(draft.startsAt), event.starts_at) ||
    !sameInstant(fromLocalInput(draft.endsAt), event.ends_at) ||
    !Object.is(cutoff, event.purchase_cutoff_hours ?? null) ||
    draft.isActive !== event.is_active ||
    draft.notifyPickupPoint !== event.notify_pickup_point

  // Cuándo cierra la compra, para mostrarlo en palabras.
  const closesAt = cutoff != null && !Number.isNaN(cutoff) && startMs != null ? new Date(startMs - cutoff * 3_600_000) : null

  const save = async () => {
    setTried(true)
    if (invalid) return
    setSaving(true)
    const res = await patchOrganizerEvent(eventId, {
      name,
      description: draft.description.trim() || null,
      starts_at: fromLocalInput(draft.startsAt),
      ends_at: fromLocalInput(draft.endsAt),
      purchase_cutoff_hours: cutoff,
      is_active: draft.isActive,
      notify_pickup_point: draft.notifyPickupPoint,
    })
    setSaving(false)
    if (!res.ok) {
      showToast(res.error, 'error')
      return
    }
    setEvent(res.event)
    setDraft(draftFrom(res.event))
    setTried(false)
    window.dispatchEvent(new CustomEvent('nubapay-event-updated', { detail: { name: res.event.name } }))
    showToast('Cambios guardados.', 'success')
  }

  const discard = () => {
    setDraft(draftFrom(event))
    setTried(false)
  }

  return (
    <div className="mx-auto w-full max-w-[920px] pb-20">
      <style>{ORGANIZER_MOTION_CSS}</style>
      <ToastPortal />
      <h1 className={cn('mb-6 text-[26px] font-medium tracking-tight text-gray-900', pageTitleClass)}>Configuración</h1>

      <form
        noValidate
        onSubmit={e => {
          e.preventDefault()
          void save()
        }}
      >
        <SettingsSection
          icon={<Type size={15} strokeWidth={1.8} />}
          title="Evento"
          description="Cómo se llama y de qué se trata. Se ve en la tienda, los emails y los QR."
        >
          <div className="space-y-4">
            <DrawerField label="Nombre del evento" htmlFor="cfg-name" error={(tried || !name) && nameErr}>
              <input
                id="cfg-name"
                className={fieldClass(!!nameErr)}
                value={draft.name}
                onChange={e => set('name', e.target.value)}
                placeholder="Festival de verano 2026"
                maxLength={NAME_MAX}
              />
            </DrawerField>
            <DrawerField
              label="Descripción"
              htmlFor="cfg-desc"
              optional
              hint={
                <span className="flex justify-between gap-3">
                  <span>Un par de líneas alcanzan.</span>
                  <span className="tabular-nums">
                    {draft.description.length}/{DESC_MAX}
                  </span>
                </span>
              }
            >
              <textarea
                id="cfg-desc"
                rows={4}
                className={cn(fieldClass(), 'h-auto resize-none py-2.5 leading-relaxed')}
                value={draft.description}
                onChange={e => set('description', e.target.value)}
                placeholder="Una descripción breve del evento…"
                maxLength={DESC_MAX}
              />
            </DrawerField>
          </div>
        </SettingsSection>

        <SettingsSection
          icon={<CalendarClock size={15} strokeWidth={1.8} />}
          title="Fechas"
          description="Cuándo empieza y termina. El inicio también marca el cierre de la compra, si lo activás."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <DrawerField label="Inicio" optional>
              <DateTimeField value={draft.startsAt} onChange={v => set('startsAt', v)} placeholder="Sin fecha" />
            </DrawerField>
            <DrawerField label="Fin" optional>
              <DateTimeField value={draft.endsAt} onChange={v => set('endsAt', v)} placeholder="Sin fecha" />
            </DrawerField>
          </div>
          {datesErr ? (
            <p role="alert" className="mt-3 flex items-center gap-1.5 text-[12px] text-red-600">
              <CircleAlert size={13} aria-hidden />
              {datesErr}
            </p>
          ) : startMs != null && endMs != null ? (
            <p className="mt-3 text-[12px] text-gray-500">
              Dura <span className="font-medium text-gray-700">{formatDuration(endMs - startMs)}</span>.
            </p>
          ) : null}
        </SettingsSection>

        <SettingsSection
          icon={<Power size={15} strokeWidth={1.8} />}
          title="Venta"
          description="Si la tienda acepta pedidos y hasta cuándo."
        >
          <div className="divide-y divide-gray-100">
            <SwitchRow
              title="Evento activo"
              description={
                draft.isActive ? (
                  <>
                    <span className="mr-1.5 inline-block size-1.5 rounded-full bg-emerald-500 align-middle" aria-hidden />
                    La tienda está aceptando pedidos.
                  </>
                ) : (
                  <>
                    <span className="mr-1.5 inline-block size-1.5 rounded-full bg-gray-300 align-middle" aria-hidden />
                    Pausado: la tienda se ve, pero no acepta pedidos nuevos.
                  </>
                )
              }
              checked={draft.isActive}
              onChange={() => set('isActive', !draft.isActive)}
            />
            <SwitchRow
              title="Cerrar la compra antes del evento"
              description="La tienda deja de aceptar pedidos unas horas antes del inicio. Los pedidos ya hechos no cambian."
              checked={draft.cutoffEnabled}
              onChange={() => {
                setDraft(d => (d ? { ...d, cutoffEnabled: !d.cutoffEnabled, cutoffHours: d.cutoffHours || '2' } : d))
              }}
            >
              <div className="rounded-xl bg-gray-50 p-4">
                <div className="flex flex-wrap items-end gap-3">
                  <div className="w-32">
                    <label htmlFor="cfg-cutoff" className="mb-1.5 block text-[12px] font-medium text-gray-700">
                      Horas antes del inicio
                    </label>
                    <div className="relative">
                      <input
                        id="cfg-cutoff"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={8760}
                        step={1}
                        className={cn(fieldClass(!!cutoffErr && !!draft.startsAt), 'pr-8 tabular-nums')}
                        value={draft.cutoffHours}
                        onChange={e => set('cutoffHours', e.target.value)}
                      />
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[12px] text-gray-400">h</span>
                    </div>
                  </div>
                  <div className="flex gap-1.5 pb-0.5">
                    {CUTOFF_PRESETS.map(h => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => set('cutoffHours', String(h))}
                        aria-pressed={draft.cutoffHours === String(h)}
                        className={cn(
                          'h-9 rounded-lg border px-2.5 text-[12.5px] font-medium tabular-nums transition-colors',
                          draft.cutoffHours === String(h)
                            ? 'border-gray-900 bg-gray-900 text-white'
                            : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300 hover:text-gray-900',
                        )}
                      >
                        {h} h
                      </button>
                    ))}
                  </div>
                </div>
                {cutoffErr ? (
                  <p role="alert" className={cn('mt-3 text-[12px]', draft.startsAt ? 'text-red-600' : 'text-amber-700')}>
                    {cutoffErr}
                  </p>
                ) : closesAt ? (
                  <p className="mt-3 text-[12.5px] text-gray-700">
                    La compra cierra el <span className="font-medium">{WHEN_FMT.format(closesAt)}</span>
                  </p>
                ) : null}
                <p className="mt-2 flex gap-1.5 text-[12px] leading-relaxed text-gray-500">
                  <Mail size={13} className="mt-0.5 shrink-0 text-gray-400" aria-hidden />
                  <span>
                    Cuando cierre, te mandamos por email un resumen con las compras y las estadísticas del evento, con un CSV adjunto de
                    todos los pedidos.
                  </span>
                </p>
              </div>
            </SwitchRow>
          </div>
        </SettingsSection>

        {PICKUP_POINTS_ENABLED && (
          <SettingsSection
            icon={<Mail size={15} strokeWidth={1.8} />}
            title="Emails"
            description="Qué incluye el email que recibe el comprador."
          >
            <SwitchRow
              title="Avisar el punto de retiro"
              description="El email de confirmación del pedido dice en qué punto lo retira."
              checked={draft.notifyPickupPoint}
              onChange={() => set('notifyPickupPoint', !draft.notifyPickupPoint)}
            />
          </SettingsSection>
        )}

        {/* Barra de guardado: aparece abajo solo cuando hay cambios. */}
        {/* Pegada al fondo de la pantalla, centrada sobre el contenido (no ocupa lugar: alto 0). */}
        <div className="sticky bottom-4 z-30 h-0">
          <div
            className={cn(
              'absolute inset-x-0 bottom-0 flex justify-center transition-[opacity,transform] duration-300',
              hasChanges ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-4 opacity-0',
            )}
            style={{ transitionTimingFunction: 'cubic-bezier(0.22,1,0.36,1)' }}
            aria-hidden={!hasChanges}
          >
            <div className="flex w-full max-w-[560px] items-center gap-3 rounded-2xl border border-gray-200 bg-white/95 py-2.5 pl-4 pr-2.5 shadow-[0_12px_40px_-12px_rgba(16,24,40,0.35)] backdrop-blur">
              <span className="flex min-w-0 flex-1 items-center gap-2 text-[13px] text-gray-700">
                <span className="size-1.5 shrink-0 rounded-full bg-amber-400" aria-hidden />
                <span className="truncate">{invalid && tried ? 'Revisá los campos marcados.' : 'Tenés cambios sin guardar.'}</span>
              </span>
              <button
                type="button"
                onClick={discard}
                disabled={saving}
                tabIndex={hasChanges ? 0 : -1}
                className="h-9 rounded-xl px-3 text-[13px] font-medium text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900 disabled:opacity-50"
              >
                Descartar
              </button>
              <button
                type="submit"
                disabled={saving || !hasChanges}
                tabIndex={hasChanges ? 0 : -1}
                style={organizerAccentFilledButtonStyle()}
                className="h-9 rounded-xl px-4 text-[13px] font-medium shadow-[0_1px_2px_rgba(16,24,40,0.08)] transition-[filter,opacity] hover:brightness-95 disabled:opacity-50"
              >
                {saving ? 'Guardando…' : 'Guardar cambios'}
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  )
}
