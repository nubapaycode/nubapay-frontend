'use client'

import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { ArrowRight, CalendarDays, CircleCheck, Eye, EyeOff, History, MoreHorizontal, Plus, RotateCcw, Trash2 } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { DrawerField, fieldClass } from '@/components/organizer/catalog/CatalogDrawerParts'
import { DateTimeField } from '@/components/organizer/DateTimeField'
import { FormDrawer, drawerCancelClass, drawerPrimaryClass } from '@/components/organizer/FormDrawer'
import { ORGANIZER_MOTION_CSS } from '@/components/organizer/motionStyles'
import { OrganizerHubBar } from '@/components/organizer/OrganizerHubBar'
import { usePageTitleClass } from '@/components/organizer/PageTitleContext'
import { SkeletonRegion } from '@/components/organizer/skeletons'
import { PaginationBar } from '@/components/ui/PaginationBar'
import { Skeleton } from '@/components/ui/Skeleton'
import { eventsPaths } from '@/lib/api'
import { authHeadersJson, getAuthUser } from '@/lib/authSession'
import { browserFetch } from '@/lib/browserFetch'
import { parseApiDate } from '@/lib/dateTime'
import { organizerAccentFilledButtonStyle } from '@/lib/organizerAccentCss'
import { accountPanels } from '@/lib/modules'
import { eventPanelHref } from '@/lib/organizerStaffTools'
import type { OrganizerEventRow } from '@/lib/types/organizer'
import { cn, formatPrice } from '@/lib/utils'

const LIST_PAGE_SIZE = 8

const STATUS: Record<string, { label: string; dot: string }> = {
  // "draft" es el estado con que se crea un evento, pero vende igual que uno activo: no se muestra como borrador.
  draft: { label: 'Activo', dot: 'bg-emerald-500' },
  active: { label: 'Activo', dot: 'bg-emerald-500' },
  paused: { label: 'Pausado', dot: 'bg-amber-400' },
  finished: { label: 'Finalizado', dot: 'bg-gray-400' },
  cancelled: { label: 'Cancelado', dot: 'bg-red-400' },
  closed: { label: 'Cerrado', dot: 'bg-red-400' },
  archived: { label: 'Archivado', dot: 'bg-gray-300' },
}

/** Estado a mostrar. Además del estado del evento, cuenta si se pausó en Configuración o se cerró el registro. */
function eventStatus(row: OrganizerEventRow) {
  if (row.status === 'draft' || row.status === 'active') {
    if (row.is_active === false) return STATUS.paused
    if (row.accepting === false) return { label: 'Registro cerrado', dot: 'bg-gray-400' }
  }
  return STATUS[row.status]
}

const WHEN_FMT = new Intl.DateTimeFormat('es-AR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

function eventWhen(row: OrganizerEventRow): string {
  if (!row.starts_at) return 'Sin fecha'
  const d = parseApiDate(row.starts_at)
  return isNaN(d.getTime()) ? 'Sin fecha' : WHEN_FMT.format(d)
}

/** La descripción se guarda como "Lugar\n\nDescripción": el primer bloque es el lugar. */
function eventVenue(row: OrganizerEventRow): string {
  return (row.description ?? '').split('\n\n')[0]?.trim() ?? ''
}

/** Portada o, si no tiene, un fondo con la inicial del evento. */
function EventCover({ event }: { event: OrganizerEventRow }) {
  if (event.cover_image_url) {
    return <Image src={event.cover_image_url} alt="" fill unoptimized className="object-cover" />
  }
  return (
    <div className="flex size-full items-center justify-center bg-[radial-gradient(120%_120%_at_0%_0%,#F4F4F5_0%,#E4E4E7_100%)]">
      <span className="text-[15px] font-medium tracking-tight text-gray-400">{event.name.trim().charAt(0).toUpperCase() || '·'}</span>
    </div>
  )
}

/** Menú ··· de la fila: ocultar/mostrar y eliminar. */
function CardMenu({
  event,
  hiddenList,
  busy,
  onToggleHidden,
  onFinish,
  onDelete,
}: {
  event: OrganizerEventRow
  hiddenList: boolean
  busy: boolean
  onToggleHidden: () => void
  onFinish: () => void
  onDelete: () => void
}) {
  /** Posición del menú en la pantalla (null = cerrado). Va en un portal para quedar encima de las demás filas. */
  const [pos, setPos] = useState<{ top: number; right: number; up: boolean } | null>(null)
  const open = pos !== null
  const ref = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  const toggle = () => {
    if (open) return setPos(null)
    const r = ref.current?.getBoundingClientRect()
    if (!r) return
    // Si no entra abajo, abre hacia arriba.
    const up = window.innerHeight - r.bottom < 120
    setPos({ top: up ? r.top - 6 : r.bottom + 6, right: window.innerWidth - r.right, up })
  }

  useEffect(() => {
    if (!open) return
    const close = () => setPos(null)
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node
      if (!ref.current?.contains(t) && !menuRef.current?.contains(t)) close()
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [open])

  const setOpen = (v: boolean) => !v && setPos(null)

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={`Opciones de ${event.name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={busy}
        onClick={toggle}
        className="flex size-8 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900 aria-expanded:bg-gray-100 aria-expanded:text-gray-900 disabled:opacity-50"
      >
        <MoreHorizontal size={16} aria-hidden />
      </button>
      {pos &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            style={{ top: pos.top, right: pos.right, transform: pos.up ? 'translateY(-100%)' : undefined }}
            className="nb-pop fixed z-[80] w-52 rounded-xl border border-gray-200 bg-white p-1 shadow-[0_12px_32px_-8px_rgba(16,24,40,0.18)]"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                onToggleHidden()
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] text-gray-700 hover:bg-gray-50 hover:text-gray-900"
            >
              {hiddenList ? <Eye size={14} aria-hidden /> : <EyeOff size={14} aria-hidden />}
              {hiddenList ? 'Mostrar en Mis eventos' : 'Ocultar solo de mi lista'}
            </button>
            {event.membership !== 'staff' && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false)
                  onFinish()
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] text-gray-700 hover:bg-gray-50 hover:text-gray-900"
              >
                {event.status === 'finished' ? <RotateCcw size={14} aria-hidden /> : <CircleCheck size={14} aria-hidden />}
                {event.status === 'finished' ? 'Reabrir evento' : 'Marcar como finalizado'}
              </button>
            )}
            {event.membership !== 'staff' && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false)
                  onDelete()
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] text-red-600 hover:bg-red-50"
              >
                <Trash2 size={14} aria-hidden />
                Eliminar
              </button>
            )}
          </div>,
          document.body,
        )}
    </div>
  )
}

/** Columnas de la tabla: evento · fecha · lugar · recaudado · pedidos · menú. */
const EVENTS_GRID = 'md:grid-cols-[minmax(0,1fr)_150px_minmax(0,160px)_110px_80px_32px]'

function EventRow({
  event,
  index,
  href,
  current,
  hiddenList,
  busy,
  onToggleHidden,
  onFinish,
  onDelete,
}: {
  event: OrganizerEventRow
  index: number
  href: string
  current: boolean
  hiddenList: boolean
  busy: boolean
  onToggleHidden: () => void
  onFinish: () => void
  onDelete: () => void
}) {
  const rawStatus = eventStatus(event)
  const status = rawStatus && rawStatus.label !== 'Activo' ? rawStatus : null
  const hasMeta = Boolean(status || event.is_accreditation || event.membership === 'staff')
  const venue = eventVenue(event)
  return (
    <li className={cn('nb-row relative', busy && 'opacity-60')} style={{ animationDelay: `${Math.min(index, 12) * 25}ms` }}>
      <Link
        href={href}
        className={cn(
          'group grid grid-cols-[minmax(0,1fr)_32px] items-center gap-3 px-4 py-3 pr-14 outline-none transition-colors hover:bg-gray-50/80 focus-visible:bg-gray-50 md:gap-4 md:pr-4',
          EVENTS_GRID,
        )}
      >
        {/* Evento */}
        <div className="flex min-w-0 items-center gap-3">
          <div className="relative h-11 w-[72px] shrink-0 overflow-hidden rounded-lg bg-gray-100 ring-1 ring-black/5">
            <EventCover event={event} />
          </div>
          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate text-[13.5px] font-medium text-gray-900">{event.name}</span>
              {current && (
                <span className="shrink-0 rounded-md bg-gray-900 px-1.5 py-px text-[10.5px] font-medium text-white">Estás acá</span>
              )}
            </div>
            {/* Debajo del nombre: estado (salvo "Activo", que es lo normal), etiquetas y, en celular, la fecha */}
            <div className={cn('flex min-w-0 items-center gap-2 text-[12px] text-gray-500', hasMeta ? 'mt-1' : 'mt-1 md:hidden')}>
              {status && (
                <span className="inline-flex shrink-0 items-center gap-1.5">
                  <span className={cn('size-1.5 rounded-full', status.dot)} aria-hidden />
                  {status.label}
                </span>
              )}
              {event.is_accreditation && (
                <span className="shrink-0 rounded-md bg-gray-100 px-1.5 py-px text-[10.5px] font-medium text-gray-600">Acreditación</span>
              )}
              {event.membership === 'staff' && (
                <span className="shrink-0 rounded-md bg-gray-100 px-1.5 py-px text-[10.5px] font-medium text-gray-600">Equipo</span>
              )}
              <span className="truncate md:hidden">
                {status && '· '}
                {eventWhen(event)}
              </span>
            </div>
          </div>
        </div>

        <span className={cn('hidden text-[12.5px] md:block', event.starts_at ? 'text-gray-700' : 'text-gray-400')}>{eventWhen(event)}</span>
        <span className={cn('hidden truncate text-[12.5px] md:block', venue ? 'text-gray-700' : 'text-gray-400')}>{venue || '—'}</span>
        <span className="hidden text-right text-[13px] tabular-nums text-gray-900 md:block">
          {event.total_revenue != null ? formatPrice(event.total_revenue) : <span className="text-gray-400">—</span>}
        </span>
        <span className="hidden text-right text-[13px] tabular-nums text-gray-900 md:block">
          {event.order_count != null ? event.order_count : <span className="text-gray-400">—</span>}
        </span>
        <span aria-hidden />
      </Link>
      {/* El menú va fuera del link (un botón no puede estar dentro de un enlace). */}
      <div className="absolute right-4 top-1/2 -translate-y-1/2">
        <CardMenu event={event} hiddenList={hiddenList} busy={busy} onToggleHidden={onToggleHidden} onFinish={onFinish} onDelete={onDelete} />
      </div>
    </li>
  )
}

function EventsTableHeader() {
  return (
    <div
      className={cn(
        'hidden gap-4 border-b border-gray-100 bg-gray-50/70 px-4 py-2.5 text-[11.5px] text-gray-500 md:grid md:items-center',
        EVENTS_GRID,
      )}
    >
      <span>Evento</span>
      <span>Fecha</span>
      <span>Lugar</span>
      <span className="text-right">Recaudado</span>
      <span className="text-right">Pedidos</span>
      <span />
    </div>
  )
}

function EventsSkeleton() {
  return (
    <SkeletonRegion label="Cargando eventos">
      <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
        <div className={cn('hidden gap-4 border-b border-gray-100 bg-gray-50/70 px-4 py-3 md:grid md:items-center', EVENTS_GRID)}>
          <Skeleton className="h-2.5 w-12" />
          <Skeleton className="h-2.5 w-10" />
          <Skeleton className="h-2.5 w-10" />
          <Skeleton className="h-2.5 w-16 justify-self-end" />
          <Skeleton className="h-2.5 w-12 justify-self-end" />
          <span />
        </div>
        <ul className="divide-y divide-gray-100">
          {[0, 1, 2, 3, 4].map(i => (
            <li key={i} className={cn('grid grid-cols-[minmax(0,1fr)_32px] items-center gap-3 px-4 py-3 md:gap-4', EVENTS_GRID)}>
              <div className="flex min-w-0 items-center gap-3">
                <Skeleton className="h-11 w-[72px] shrink-0 rounded-lg" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Skeleton className={cn('h-3.5', ['w-40', 'w-28', 'w-36', 'w-24', 'w-32'][i])} />
                  <Skeleton className="h-2.5 w-16" />
                </div>
              </div>
              <Skeleton className="hidden h-3 w-24 md:block" />
              <Skeleton className={cn('hidden h-3 md:block', ['w-28', 'w-20', 'w-24', 'w-16', 'w-24'][i])} />
              <Skeleton className="hidden h-3 w-16 justify-self-end md:block" />
              <Skeleton className="hidden h-3 w-6 justify-self-end md:block" />
              <Skeleton className="size-6 justify-self-end rounded-lg" />
            </li>
          ))}
        </ul>
      </div>
    </SkeletonRegion>
  )
}

/** Panel lateral para crear un evento. */
function NewEventDrawer({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const [name, setName] = useState('')
  const [venue, setVenue] = useState('')
  const [description, setDescription] = useState('')
  const [startsAt, setStartsAt] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [tried, setTried] = useState(false)

  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setName('')
      setVenue('')
      setDescription('')
      setStartsAt('')
      setError('')
      setTried(false)
    }
  }

  const nameErr = tried && !name.trim() ? 'Ponele un nombre al evento.' : ''

  const create = async () => {
    setTried(true)
    if (!name.trim()) return
    setSaving(true)
    setError('')
    try {
      const descParts = [venue.trim(), description.trim()].filter(Boolean)
      const starts = startsAt ? new Date(startsAt) : null
      const res = await browserFetch(eventsPaths.list(), {
        method: 'POST',
        headers: authHeadersJson(),
        body: JSON.stringify({
          name: name.trim(),
          description: descParts.length ? descParts.join('\n\n') : undefined,
          starts_at: starts && !isNaN(starts.getTime()) ? starts.toISOString() : undefined,
          status: 'draft',
        }),
      })
      const body = (await res.json()) as { error?: string }
      if (!res.ok) {
        setError(body.error ?? 'No se pudo crear el evento')
        return
      }
      onCreated()
      onClose()
    } catch {
      setError('No se pudo contactar al servidor')
    } finally {
      setSaving(false)
    }
  }

  return (
    <FormDrawer
      open={open}
      onClose={onClose}
      title="Nuevo evento"
      subtitle="Después vas a poder cargar el catálogo, la portada y los cobros."
      footer={
        <>
          <button type="button" onClick={onClose} className={drawerCancelClass}>
            Cancelar
          </button>
          <button
            type="submit"
            form="new-event-form"
            disabled={saving}
            style={organizerAccentFilledButtonStyle()}
            className={drawerPrimaryClass}
          >
            {saving ? 'Creando…' : 'Crear evento'}
          </button>
        </>
      }
    >
      <form
        id="new-event-form"
        noValidate
        className="flex flex-col gap-4"
        onSubmit={e => {
          e.preventDefault()
          void create()
        }}
      >
        <DrawerField label="Nombre del evento" htmlFor="ev-name" error={nameErr}>
          <input
            id="ev-name"
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="Festival de verano 2026"
            maxLength={120}
            className={fieldClass(!!nameErr)}
            disabled={saving}
            autoFocus
          />
        </DrawerField>
        <DrawerField label="Lugar" htmlFor="ev-venue" optional>
          <input
            id="ev-venue"
            value={venue}
            onChange={e => setVenue(e.target.value)}
            placeholder="Hipódromo de Palermo"
            className={fieldClass()}
            disabled={saving}
          />
        </DrawerField>
        <DrawerField label="Fecha y hora de inicio" optional>
          <DateTimeField value={startsAt} onChange={setStartsAt} disabled={saving} placeholder="Sin fecha" />
        </DrawerField>
        <DrawerField label="Descripción" htmlFor="ev-desc" optional>
          <textarea
            id="ev-desc"
            rows={3}
            value={description}
            onChange={e => setDescription(e.target.value)}
            placeholder="Una línea sobre el evento…"
            className={cn(fieldClass(), 'h-auto resize-none py-2.5 leading-relaxed')}
            disabled={saving}
          />
        </DrawerField>
        {error && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12.5px] text-red-700">
            {error}
          </p>
        )}
      </form>
    </FormDrawer>
  )
}

export function EventsView({ embedded = false }: { embedded?: boolean } = {}) {
  const pageTitleClass = usePageTitleClass()
  const params = useParams<{ eventId?: string }>()
  const currentEventId = embedded ? params?.eventId : undefined
  const [events, setEvents] = useState<OrganizerEventRow[]>([])
  const [listPage, setListPage] = useState(1)
  const [listPagination, setListPagination] = useState({ page: 1, page_size: LIST_PAGE_SIZE, total: 0 })
  const [refreshNonce, setRefreshNonce] = useState(0)
  const [loading, setLoading] = useState(true)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [listError, setListError] = useState('')
  const [canCreateEvents, setCanCreateEvents] = useState(true)
  /** Paneles propios de la cuenta (estacionamiento, acreditaciones): sus eventos no están en esta lista. */
  const [panels, setPanels] = useState<{ href: string; label: string }[]>([])
  const [eventToDelete, setEventToDelete] = useState<OrganizerEventRow | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  /** Lista visible: la principal, los finalizados (para todo el equipo) o los que ocultó este usuario. */
  const [view, setView] = useState<'main' | 'past' | 'hidden'>('main')
  const showHidden = view === 'hidden'
  const showPast = view === 'past'
  const [hiddenCount, setHiddenCount] = useState(0)
  const [pastCount, setPastCount] = useState(0)
  /** Evento a finalizar (desde la lista principal) o a reabrir (desde los anteriores). */
  const [eventToFinish, setEventToFinish] = useState<OrganizerEventRow | null>(null)
  const [finishing, setFinishing] = useState(false)
  const [finishError, setFinishError] = useState('')
  const [togglingId, setTogglingId] = useState<string | null>(null)

  const loadEvents = useCallback(async () => {
    try {
      const res = await browserFetch(eventsPaths.list({ page: listPage, page_size: LIST_PAGE_SIZE, hidden: showHidden, past: showHidden ? undefined : showPast }), {
        headers: authHeadersJson(),
      })
      const body = (await res.json()) as {
        events?: OrganizerEventRow[]
        pagination?: { page: number; page_size: number; total: number }
        hidden_count?: number
        past_count?: number
        error?: string
      }
      if (!res.ok) {
        setListError(body.error ?? 'No se pudieron cargar los eventos')
        return
      }
      setListError('')
      const rows = body.events ?? []
      setEvents(rows)
      setHiddenCount(body.hidden_count ?? 0)
      setPastCount(body.past_count ?? 0)
      const p = body.pagination
      setListPagination(p && typeof p.total === 'number' ? p : { page: listPage, page_size: LIST_PAGE_SIZE, total: rows.length })
    } catch {
      setListError('Error de red al cargar eventos')
    } finally {
      setLoading(false)
    }
    // refreshNonce fuerza la recarga después de crear, ocultar o eliminar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listPage, refreshNonce, showHidden, showPast])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- la carga escribe el estado recién al responder el servidor
    void loadEvents()
  }, [loadEvents])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- el rol se lee del almacenamiento local recién en el cliente
    setCanCreateEvents(getAuthUser()?.role !== 'ORGANIZER_STAFF')
    setPanels(accountPanels(getAuthUser()))
  }, [])

  const handleDelete = async (id: string) => {
    setDeleting(true)
    setDeleteError('')
    try {
      const res = await browserFetch(eventsPaths.detail(id), { method: 'DELETE', headers: authHeadersJson() })
      if (!res.ok) {
        const body = (await res.json()) as { error?: string }
        setDeleteError(body.error ?? 'No se pudo eliminar el evento')
        return
      }
      setEventToDelete(null)
      setRefreshNonce(n => n + 1)
    } catch {
      setDeleteError('Error de red. Verificá tu conexión.')
    } finally {
      setDeleting(false)
    }
  }

  const switchList = (next: 'main' | 'past' | 'hidden') => {
    if (next === view) return
    setLoading(true)
    setView(next)
    setListPage(1)
  }

  /** Oculta el evento de "Mis eventos" (o lo vuelve a mostrar). Solo cambia la lista de este usuario. */
  const toggleHidden = async (event: OrganizerEventRow) => {
    const hide = !showHidden
    setTogglingId(event.id)
    setListError('')
    try {
      const res = await browserFetch(eventsPaths.hidden(event.id), { method: hide ? 'PUT' : 'DELETE', headers: authHeadersJson() })
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string }
        setListError(body.error ?? (hide ? 'No se pudo ocultar el evento' : 'No se pudo mostrar el evento'))
        return
      }
      // Si era el último de la página, volvé a la anterior.
      if (events.length === 1 && listPage > 1) setListPage(p => p - 1)
      else setRefreshNonce(n => n + 1)
    } catch {
      setListError('Error de red. Verificá tu conexión.')
    } finally {
      setTogglingId(null)
    }
  }

  const reopening = eventToFinish?.status === 'finished'

  /** Finaliza el evento (pasa a "Eventos anteriores" para todo el equipo) o lo reabre. Solo el organizador. */
  const handleFinish = async () => {
    if (!eventToFinish) return
    setFinishing(true)
    setFinishError('')
    try {
      const res = await browserFetch(eventsPaths.detail(eventToFinish.id), {
        method: 'PATCH',
        headers: authHeadersJson(),
        body: JSON.stringify({ status: reopening ? 'active' : 'finished' }),
      })
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string }
        setFinishError(body.error ?? 'No se pudo guardar el cambio')
        return
      }
      setEventToFinish(null)
      if (events.length === 1 && listPage > 1) setListPage(p => p - 1)
      else setRefreshNonce(n => n + 1)
    } catch {
      setFinishError('Error de red. Verificá tu conexión.')
    } finally {
      setFinishing(false)
    }
  }

  const closeFinishModal = () => {
    if (finishing) return
    setEventToFinish(null)
    setFinishError('')
  }

  const closeDeleteModal = () => {
    if (deleting) return
    setEventToDelete(null)
    setDeleteError('')
  }

  const visibleTotal = view === 'main' ? listPagination.total : null
  const showTabs = hiddenCount > 0 || pastCount > 0 || view !== 'main'
  const showNewButton = canCreateEvents && view === 'main' && (loading || listPagination.total > 0 || hiddenCount > 0 || pastCount > 0)

  const tabClass = (active: boolean) =>
    cn(
      'relative -mb-px inline-flex h-10 items-center gap-1.5 border-b-2 px-1 text-[13px] font-medium transition-colors',
      active ? 'border-gray-900 text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-900',
    )

  return (
    <div>
      <style>{ORGANIZER_MOTION_CSS}</style>

      {!embedded && (
        <div className="mb-10 border-b border-black/[0.07] pb-5">
          <OrganizerHubBar compact />
        </div>
      )}

      {/* Título y botón de nuevo evento en la misma fila */}
      <div className="mb-5 flex items-center justify-between gap-3">
        <h1 className={cn('text-[26px] font-medium tracking-tight text-gray-900', embedded && pageTitleClass)}>Mis eventos</h1>
        {showNewButton && (
          <button
            type="button"
            data-tour="new-event-btn"
            onClick={() => setDrawerOpen(true)}
            style={organizerAccentFilledButtonStyle()}
            className="ml-auto inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-[13px] font-medium shadow-[0_1px_2px_rgba(16,24,40,0.08)] transition-[filter] hover:brightness-95"
          >
            <Plus size={15} strokeWidth={2.25} aria-hidden />
            Nuevo evento
          </button>
        )}
      </div>

      {panels.length > 0 && (
        <nav aria-label="Otros paneles" className="-mt-2 mb-5 flex flex-wrap gap-2">
          {panels.map(p => (
            <Link
              key={p.href}
              href={p.href}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 text-[13px] font-medium text-gray-700 transition-colors hover:bg-gray-50 hover:text-gray-900"
            >
              {p.label}
              <ArrowRight size={14} strokeWidth={1.75} className="text-gray-400" aria-hidden />
            </Link>
          ))}
        </nav>
      )}

      {/* Pestañas (solo si hay anteriores u ocultos) */}
      {showTabs && (
        <div className="mb-5 flex items-end border-b border-gray-200">
          <div role="tablist" aria-label="Lista de eventos" className="flex gap-5">
            <button
              type="button"
              role="tab"
              aria-selected={view === 'main'}
              onClick={() => switchList('main')}
              className={tabClass(view === 'main')}
            >
              Activos
              {visibleTotal != null && !loading && (
                <span className="rounded-md bg-gray-100 px-1.5 py-px text-[11px] tabular-nums text-gray-500">{visibleTotal}</span>
              )}
            </button>
            {(pastCount > 0 || showPast) && (
              <button type="button" role="tab" aria-selected={showPast} onClick={() => switchList('past')} className={tabClass(showPast)}>
                <History size={13} aria-hidden />
                Anteriores
                <span className="rounded-md bg-gray-100 px-1.5 py-px text-[11px] tabular-nums text-gray-500">
                  {pastCount || (showPast ? listPagination.total : 0)}
                </span>
              </button>
            )}
            {(hiddenCount > 0 || showHidden) && (
              <button type="button" role="tab" aria-selected={showHidden} onClick={() => switchList('hidden')} className={tabClass(showHidden)}>
                <EyeOff size={13} aria-hidden />
                Ocultos
                <span className="rounded-md bg-gray-100 px-1.5 py-px text-[11px] tabular-nums text-gray-500">
                  {hiddenCount || (showHidden ? listPagination.total : 0)}
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {showHidden && !loading && listPagination.total > 0 && (
        <p className="mb-4 text-[12.5px] text-gray-500">
          Los ocultaste de tu lista. Siguen funcionando igual y podés volver a mostrarlos cuando quieras.
        </p>
      )}

      {showPast && !loading && listPagination.total > 0 && (
        <p className="mb-4 text-[12.5px] text-gray-500">
          Los que el organizador marcó como finalizados. Podés entrar a ver sus pedidos y métricas.
        </p>
      )}

      {listError && (
        <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-700">
          {listError}
        </p>
      )}

      {loading ? (
        <EventsSkeleton />
      ) : listPagination.total === 0 && (view !== 'main' || hiddenCount > 0 || pastCount > 0) ? (
        <div className="nb-rise rounded-2xl border border-dashed border-gray-200 px-6 py-12 text-center">
          <p className="text-[14px] font-medium text-gray-900">
            {showHidden ? 'No tenés eventos ocultos' : showPast ? 'No hay eventos anteriores' : 'No tenés eventos en curso'}
          </p>
          <p className="mt-1 text-[13px] text-gray-500">
            {showHidden
              ? 'Desde el menú ··· de un evento lo podés sacar de la lista.'
              : showPast
                ? 'Cuando el organizador finaliza un evento, aparece acá.'
                : `Los encontrás en ${[pastCount > 0 && 'la pestaña Anteriores', hiddenCount > 0 && 'la pestaña Ocultos'].filter(Boolean).join(' y ')}.`}
          </p>
        </div>
      ) : listPagination.total === 0 ? (
        <div className="nb-rise rounded-2xl border border-line bg-white px-6 py-14 text-center shadow-card">
          <span className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl bg-gray-100 text-gray-600" aria-hidden>
            <CalendarDays size={22} strokeWidth={1.75} />
          </span>
          <p className="text-[17px] font-medium tracking-tight text-gray-900">
            {canCreateEvents ? 'Creá tu primer evento' : 'Todavía no tenés eventos'}
          </p>
          <p className="mx-auto mt-1.5 max-w-sm text-[13px] leading-relaxed text-gray-500">
            {canCreateEvents
              ? 'Cada evento tiene su panel: catálogo, pedidos, cobros y escáner QR.'
              : 'Cuando alguien te invite a su equipo vas a ver el evento acá.'}
          </p>
          {canCreateEvents && (
            <button
              type="button"
              data-tour="new-event-btn"
              onClick={() => setDrawerOpen(true)}
              style={organizerAccentFilledButtonStyle()}
              className="mt-6 inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-[13.5px] font-medium shadow-[0_1px_2px_rgba(16,24,40,0.08)] transition-[filter] hover:brightness-95"
            >
              <Plus size={15} strokeWidth={2.25} aria-hidden />
              Crear evento
            </button>
          )}
        </div>
      ) : events.length === 0 ? (
        <p className="py-6 text-[13px] text-gray-500">No hay eventos en esta página.</p>
      ) : (
        <>
          <div data-tour="events-list" className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
            <EventsTableHeader />
            <ul className="divide-y divide-gray-100">
              {events.map((event, i) => (
                <EventRow
                  key={event.id}
                  event={event}
                  index={i}
                  href={eventPanelHref(event, getAuthUser()?.staff_memberships)}
                  current={event.id === currentEventId}
                  hiddenList={showHidden}
                  busy={togglingId === event.id}
                  onToggleHidden={() => void toggleHidden(event)}
                  onFinish={() => setEventToFinish(event)}
                  onDelete={() => setEventToDelete(event)}
                />
              ))}
            </ul>
          </div>
          <div className="mt-5">
            <PaginationBar
              page={listPagination.page}
              pageSize={listPagination.page_size}
              total={listPagination.total}
              onPageChange={setListPage}
            />
          </div>
        </>
      )}

      <NewEventDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onCreated={() => {
          setView('main')
          setListPage(1)
          setRefreshNonce(n => n + 1)
        }}
      />

      <ConfirmDialog
        isOpen={eventToFinish !== null}
        onClose={closeFinishModal}
        onConfirm={() => void handleFinish()}
        title={reopening ? '¿Reabrir evento?' : '¿Marcar como finalizado?'}
        confirmLabel={reopening ? 'Reabrir' : 'Finalizar'}
        busyLabel="Guardando…"
        busy={finishing}
        error={finishError}
        tone="primary"
        icon={reopening ? 'reopen' : 'finish'}
        containerClassName="z-[60]"
      >
        <span className="font-medium text-gray-900">{eventToFinish?.name}</span>{' '}
        {reopening
          ? 'vuelve a la lista principal de todo el equipo y la tienda puede vender de nuevo.'
          : 'pasa a Anteriores para vos y todo tu equipo, y se cierra la compra en la tienda. Los pedidos, los QR y las métricas siguen disponibles. Lo podés reabrir cuando quieras.'}
      </ConfirmDialog>

      <ConfirmDialog
        isOpen={eventToDelete !== null}
        onClose={closeDeleteModal}
        onConfirm={() => eventToDelete && void handleDelete(eventToDelete.id)}
        title="¿Eliminar evento?"
        confirmLabel="Eliminar"
        busyLabel="Eliminando…"
        busy={deleting}
        error={deleteError}
        containerClassName="z-[60]"
      >
        Vas a eliminar <span className="font-medium text-gray-900">{eventToDelete?.name}</span> con su catálogo, pedidos y cobros. No se puede
        deshacer.
        {!eventToDelete?.membership || eventToDelete.membership === 'owner' ? (
          <span className="mt-2 block text-[12px] text-gray-400">Si solo querés sacarlo de la vista, usá “Ocultar solo de mi lista”.</span>
        ) : null}
      </ConfirmDialog>
    </div>
  )
}
