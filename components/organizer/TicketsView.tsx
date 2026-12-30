'use client'

import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { AlertTriangle, Bike, Car, Crown, Info, Motorbike, Plus, Ticket, Timer, Van, X } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'

import { Money, formatCount } from '@/components/organizer/dashboard/AnimatedNumber'
import { ParkingMapsCard } from '@/components/organizer/tickets/ParkingMapsCard'
import { ParkingSettings } from '@/components/organizer/tickets/ParkingSettings'
import { ParkingReservations } from '@/components/organizer/tickets/ParkingReservations'
import { ShareLinkCard } from '@/components/organizer/tickets/ShareLinkCard'
import { TICKET_ROW_GRID, TicketRow, TicketRowHeader } from '@/components/organizer/tickets/TicketRow'
import { TicketCard } from '@/components/organizer/tickets/TicketCard'
import {
  EMPTY_TICKET_FORM,
  TicketFormModal,
  type TicketFormState,
  type TicketPayload,
} from '@/components/organizer/tickets/TicketFormModal'
import { getAuthUser } from '@/lib/authSession'
import { parkingPath, ticketsPath } from '@/lib/buyerRoutes'
import { isParkingOwner } from '@/lib/modules'
import { usePublicOrigin } from '@/lib/hooks/usePublicOrigin'
import { fetchOrganizerEventDetail } from '@/lib/organizerEvents'
import {
  createTicket,
  deleteTicket,
  fetchTickets,
  patchTicket,
  reorderTickets,
  type TicketKind,
  type WorkspaceTicket,
} from '@/lib/organizerWorkspace'
import { organizerAccentFilledButtonStyle } from '@/lib/organizerAccentCss'
import { cn } from '@/lib/utils'
import { usePageTitleClass } from '@/components/organizer/PageTitleContext'
import { SettingsSectionSkeleton, SkeletonRegion, TableSkeleton } from '@/components/organizer/skeletons'
import { Skeleton } from '@/components/ui/Skeleton'

type Template = { label: string; icon: React.ReactNode; form: Partial<TicketFormState> }

/** Plantillas del estado vacío: abren el formulario con el nombre (y descripción) ya puestos. */
const TEMPLATES: Record<TicketKind, Template[]> = {
  ticket: [
    { label: 'Entrada general', icon: <Ticket size={15} strokeWidth={1.75} />, form: { name: 'Entrada general' } },
    { label: 'Anticipada', icon: <Timer size={15} strokeWidth={1.75} />, form: { name: 'Anticipada', description: 'Precio especial por tiempo limitado' } },
    { label: 'VIP', icon: <Crown size={15} strokeWidth={1.75} />, form: { name: 'VIP', description: 'Acceso preferencial' } },
  ],
  parking: [
    { label: 'Auto', icon: <Car size={15} strokeWidth={1.75} />, form: { name: 'Auto', icon: 'car' } },
    { label: 'Moto', icon: <Motorbike size={15} strokeWidth={1.75} />, form: { name: 'Moto', icon: 'motorcycle' } },
    { label: 'Camioneta', icon: <Van size={15} strokeWidth={1.75} />, form: { name: 'Camioneta', icon: 'van' } },
    { label: 'Bicicleta', icon: <Bike size={15} strokeWidth={1.75} />, form: { name: 'Bicicleta', icon: 'bicycle' } },
  ],
}

/** Textos de cada herramienta: Tickets y Parking comparten la pantalla. */
const COPY: Record<
  TicketKind,
  {
    title: string
    intro: string
    newButton: string
    loading: string
    emptyTitle: string
    emptyHint: string
    createLink: string
    deleteTitle: string
    shareLabel: string
    sold: string
    unit: string
  }
> = {
  ticket: {
    title: 'Tickets',
    intro:
      'Entradas con cupo y precio propios. Se venden en su propio link y aparecen en el catálogo como una sección aparte.',
    newButton: 'Nuevo ticket',
    loading: 'Cargando tickets…',
    emptyTitle: 'Todavía no hay tickets',
    emptyHint: 'Empezá con una plantilla y ajustá el precio y el cupo.',
    createLink: 'Crear ticket',
    deleteTitle: 'Eliminar ticket',
    shareLabel: 'Link para vender tickets',
    sold: 'vendidos',
    unit: 'ticket',
  },
  parking: {
    title: 'Parking',
    intro:
      'Tipos de vehículo con su precio y lugares. Se venden en su propio link, con un mapa de dónde queda el estacionamiento.',
    newButton: 'Nuevo vehículo',
    loading: 'Cargando parking…',
    emptyTitle: 'Todavía no hay vehículos',
    emptyHint: 'Empezá con un tipo de vehículo y ajustá el precio y los lugares.',
    createLink: 'Crear vehículo',
    deleteTitle: 'Eliminar vehículo',
    shareLabel: 'Link para vender parking',
    sold: 'vendidos',
    unit: 'vehículo',
  },
}

/** Card de entrada en gris: cuerpo con nombre y ocupación, línea punteada y talón con el precio. */
function TicketCardSkeleton() {
  return (
    <div className="flex min-h-[148px] rounded-2xl border border-line bg-white shadow-card">
      <div className="flex min-w-0 flex-1 flex-col gap-3 p-4 pl-4">
        <div className="flex items-center gap-2">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
        <Skeleton className="h-3 w-48" />
        <div className="mt-auto space-y-2">
          <div className="flex justify-between">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-3 w-8" />
          </div>
          <Skeleton className="h-1.5 w-full rounded-full" />
          <Skeleton className="h-3 w-40" />
        </div>
      </div>
      <div className="w-px shrink-0 border-l border-dashed border-gray-200" />
      <div className="flex w-[128px] shrink-0 flex-col items-center justify-center gap-2 px-3 py-4 sm:w-[148px]">
        <Skeleton className="h-2.5 w-10" />
        <Skeleton className="h-5 w-16" />
        <Skeleton className="mt-1 h-5 w-9 rounded-full" />
      </div>
    </div>
  )
}

/** Skeleton con la forma de cada vista: entradas (cards), vehículos (ocupación y tabla) o configuración. */
function TicketsSkeleton({ label, variant }: { label: string; variant: 'tickets' | 'vehicles' | 'settings' }) {
  if (variant === 'settings') {
    return (
      <SkeletonRegion label={label} className="mx-auto max-w-2xl space-y-4">
        <SettingsSectionSkeleton>
          <div className="flex gap-5">
            <div className="min-w-0 flex-1 space-y-3">
              <Skeleton className="h-10 w-full rounded-xl" />
              <div className="flex gap-2">
                <Skeleton className="h-9 w-20 rounded-xl" />
                <Skeleton className="h-9 w-32 rounded-xl" />
              </div>
            </div>
            <Skeleton className="size-[112px] shrink-0 rounded-xl" />
          </div>
        </SettingsSectionSkeleton>
        <SettingsSectionSkeleton>
          <Skeleton className="h-56 w-full rounded-xl" />
          <div className="mt-3 flex gap-2">
            <Skeleton className="h-9 w-40 rounded-xl" />
            <Skeleton className="h-9 w-36 rounded-xl" />
          </div>
        </SettingsSectionSkeleton>
      </SkeletonRegion>
    )
  }
  if (variant === 'vehicles') {
    return (
      <SkeletonRegion label={label}>
        <section className="mb-4 rounded-2xl border border-line bg-white p-5 shadow-card">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="mt-2 h-7 w-36" />
          <Skeleton className="mt-3 h-2 w-full rounded-full" />
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-gray-100 pt-4 sm:grid-cols-3">
            {[0, 1, 2].map(i => (
              <div key={i} className="space-y-1.5">
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-3 w-14" />
              </div>
            ))}
          </div>
        </section>
        <div className="mb-3 flex items-center justify-between">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-9 w-36 rounded-xl" />
        </div>
        <TableSkeleton
          grid={TICKET_ROW_GRID}
          rows={4}
          rowClassName="py-3.5"
          header={['', 'w-12', 'w-16', 'w-10', 'w-12', '']}
          cells={[
            { type: 'grip' },
            { type: 'stack', avatar: 'square', w: ['w-24', 'w-32', 'w-20'], w2: ['w-16', 'w-20'] },
            { type: 'bar', w: ['w-36', 'w-28'] },
            { type: 'text', w: 'w-12' },
            { type: 'switch' },
            { type: 'dots' },
          ]}
        />
      </SkeletonRegion>
    )
  }
  return (
    <SkeletonRegion label={label}>
      <div className="mb-6 flex items-center gap-4 rounded-2xl border border-line bg-white p-4 shadow-card">
        <Skeleton className="size-10 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-3.5 w-40" />
          <Skeleton className="h-3 w-64 max-w-full" />
        </div>
        <Skeleton className="h-9 w-24 rounded-xl" />
      </div>
      <div className="grid gap-3 xl:grid-cols-2">
        {[0, 1, 2, 3].map(i => (
          <TicketCardSkeleton key={i} />
        ))}
      </div>
    </SkeletonRegion>
  )
}

/** Ocupación del estacionamiento: lo primero que se mira en Parking. */
function ParkingOccupancy({
  sold,
  occupied,
  capacity,
  revenue,
  redeemed,
}: {
  sold: number
  /** Lugares que ocupan los vehículos vendidos. */
  occupied: number
  capacity: number | null
  revenue: number
  redeemed: number
}) {
  const pct = capacity ? Math.min((occupied / capacity) * 100, 100) : 0
  const full = capacity != null && occupied >= capacity
  return (
    <section aria-label="Ocupación del estacionamiento" className="nb-rise mb-4 rounded-2xl border border-line bg-white p-5 shadow-card">
      <p className="text-[12px] font-medium text-gray-500">{occupied === sold ? 'Lugares vendidos' : 'Lugares ocupados'}</p>
      <p className="mt-1 text-[28px] font-medium leading-none tracking-tight tabular-nums text-gray-900">
        {formatCount(occupied)}
        {capacity != null ? (
          <span className="text-[16px] font-medium text-gray-400"> de {formatCount(capacity)}</span>
        ) : (
          <span className="text-[14px] font-medium text-gray-400"> · sin límite de lugares</span>
        )}
      </p>
      {capacity != null && (
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-gray-100">
          <div
            className={cn('nb-grow h-full rounded-full', full ? 'bg-red-500' : pct >= 85 ? 'bg-amber-400' : 'bg-gray-900')}
            style={{ width: `${Math.max(pct, occupied ? 2 : 0)}%` }}
          />
        </div>
      )}
      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-gray-100 pt-4 text-[12px] text-gray-500 sm:grid-cols-3">
        <div>
          <Money value={revenue} className="block text-[16px] font-medium tabular-nums text-gray-900" />
          recaudado
        </div>
        <div>
          <span className="block text-[16px] font-medium tabular-nums text-gray-900">
            {formatCount(redeemed)}
            <span className="text-[13px] font-medium text-gray-400"> de {formatCount(sold)}</span>
          </span>
          ingresaron
        </div>
        {capacity != null && (
          <div>
            <span className="block text-[16px] font-medium tabular-nums text-gray-900">{formatCount(Math.max(capacity - occupied, 0))}</span>
            libres
          </div>
        )}
      </div>
    </section>
  )
}

/** Sub herramienta de Parking (cada una tiene su página en el sidebar). */
export type ParkingView = 'vehicles' | 'reservations' | 'settings'

/** En un evento de un estacionamiento, los tipos de vehículo se cargan en el panel del estacionamiento. */
function InheritedParkingNotice() {
  const owner = isParkingOwner(getAuthUser())
  return (
    <div className="nb-rise rounded-2xl border border-dashed border-gray-300 bg-white px-5 py-6 text-center">
      <p className="text-[13px] text-gray-500">
        Este evento usa los tipos de vehículo de tu estacionamiento. Se cargan y se editan en el panel del estacionamiento.
      </p>
      {owner && (
        <Link
          href="/estacionamiento/vehiculos"
          className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-xl bg-gray-900 px-4 text-[13px] font-medium text-white transition-colors hover:bg-gray-800"
        >
          Ir a Vehículos del estacionamiento
        </Link>
      )}
    </div>
  )
}

const HIDE_UNLIMITED_KEY = 'nubapay_hide_unlimited_parking'

export function TicketsView({
  eventId,
  kind = 'ticket',
  scope = 'event',
  parkingView = 'vehicles',
}: {
  eventId: string
  kind?: TicketKind
  /** Parking de un evento: qué sub herramienta se muestra (Vehículos, Reservas o Configuración). */
  parkingView?: ParkingView
  /**
   * `account`: se usa en el panel del estacionamiento sobre su evento base. Los tipos de vehículo se definen
   * una vez y los heredan todos los eventos; el cupo es por evento, así que no hay link de venta ni ocupación
   * acá. Las reservas de todos los eventos se ven en Pedidos del panel.
   */
  scope?: 'event' | 'account'
}) {
  const pageTitleClass = usePageTitleClass()
  const isAccount = scope === 'account' && kind === 'parking'
  const copy = isAccount
    ? {
        ...COPY.parking,
        title: 'Vehículos',
        intro:
          'Tipos de vehículo con su precio y lugares. Los heredan todos tus eventos: se definen una sola vez acá y el cupo se cuenta por evento.',
      }
    : COPY[kind]
  const isParking = kind === 'parking'
  const [tickets, setTickets] = useState<WorkspaceTicket[]>([])
  /** Aviso de parking sin límite: la cruz lo oculta por ahora; "No volver a mostrar" para siempre. */
  const [unlimitedHidden, setUnlimitedHidden] = useState(
    () => typeof window !== 'undefined' && window.localStorage.getItem(HIDE_UNLIMITED_KEY) === '1',
  )
  // Tipos heredados del estacionamiento (solo en un evento): se muestran aparte y no se editan acá.
  const [inheritedTickets, setInheritedTickets] = useState<WorkspaceTicket[]>([])
  // Evento de un estacionamiento: los tipos de vehículo se cargan en el panel del estacionamiento, no acá.
  const [inheritsParking, setInheritsParking] = useState(false)
  const [eventSlug, setEventSlug] = useState('')
  const [hasCover, setHasCover] = useState(true)
  const [coverUrl, setCoverUrl] = useState<string | null>(null)
  const [eventName, setEventName] = useState('')
  const [mapsUrl, setMapsUrl] = useState<string | null>(null)
  const [mapsResolved, setMapsResolved] = useState<string | null>(null)
  const origin = usePublicOrigin()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<WorkspaceTicket | null>(null)
  const [formInitial, setFormInitial] = useState<TicketFormState>(EMPTY_TICKET_FORM)
  const [formFocusStock, setFormFocusStock] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState<WorkspaceTicket | null>(null)
  const [deleteSubmitting, setDeleteSubmitting] = useState(false)
  const [togglePending, setTogglePending] = useState<Set<string>>(() => new Set())

  const [dragId, setDragId] = useState<string | null>(null)
  const dragOrderBefore = useRef<WorkspaceTicket[] | null>(null)

  useEffect(() => {
    let cancelled = false
    void fetchOrganizerEventDetail(eventId).then(res => {
      if (cancelled || !res.ok) return
      setEventSlug(res.event.slug)
      setInheritsParking(Boolean(res.event.parent_event_id))
      setHasCover(Boolean(res.event.cover_image_url))
      setCoverUrl(res.event.cover_image_url ?? null)
      setEventName(res.event.name)
      setMapsUrl(res.event.parking_maps_url ?? null)
      setMapsResolved(res.event.parking_maps_resolved_url ?? null)
    })
    void fetchTickets(eventId, kind).then(res => {
      if (cancelled) return
      if (!res.ok) setError(res.error)
      else {
        setTickets(res.tickets.filter(t => !t.inherited))
        setInheritedTickets(res.tickets.filter(t => t.inherited))
      }
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [eventId, kind])

  const openCreate = (preset: Partial<TicketFormState> = {}) => {
    setEditing(null)
    setFormFocusStock(false)
    setFormInitial({ ...EMPTY_TICKET_FORM, ...preset })
    setFormOpen(true)
  }

  const openEdit = (t: WorkspaceTicket, focusStock = false) => {
    setEditing(t)
    setFormFocusStock(focusStock)
    setFormInitial({
      name: t.name,
      description: t.description,
      price: String(t.price),
      stock: t.stock == null ? '' : String(t.stock),
      spaces: (t.spaces ?? 1) === 1 ? '' : String(t.spaces),
      icon: t.icon ?? EMPTY_TICKET_FORM.icon,
    })
    setFormOpen(true)
  }

  const closeForm = () => {
    setFormOpen(false)
    setEditing(null)
  }

  const saveTicket = async (payload: TicketPayload): Promise<string | null> => {
    const res = editing ? await patchTicket(eventId, editing.id, payload) : await createTicket(eventId, { ...payload, kind })
    if (!res.ok) return res.error
    setTickets(list => (editing ? list.map(x => (x.id === res.ticket.id ? res.ticket : x)) : [...list, res.ticket]))
    closeForm()
    return null
  }

  const duplicate = async (t: WorkspaceTicket) => {
    const res = await createTicket(eventId, {
      name: `${t.name} (copia)`.slice(0, 150),
      description: t.description,
      price: t.price,
      stock: t.stock,
      is_active: false,
      kind,
      ...(isParking ? { icon: t.icon ?? EMPTY_TICKET_FORM.icon, spaces: t.spaces ?? 1 } : {}),
    })
    if (!res.ok) setError(res.error)
    else setTickets(list => [...list, res.ticket])
  }

  const toggleActive = async (t: WorkspaceTicket) => {
    if (togglePending.has(t.id)) return
    const next = !t.is_active
    setTogglePending(s => new Set(s).add(t.id))
    setTickets(list => list.map(x => (x.id === t.id ? { ...x, is_active: next } : x)))
    const res = await patchTicket(eventId, t.id, { is_active: next })
    if (!res.ok) {
      setTickets(list => list.map(x => (x.id === t.id ? { ...x, is_active: t.is_active } : x)))
      setError(res.error)
    } else {
      setTickets(list => list.map(x => (x.id === t.id ? res.ticket : x)))
    }
    setTogglePending(s => {
      const n = new Set(s)
      n.delete(t.id)
      return n
    })
  }

  const confirmDelete = async () => {
    if (!deleteTarget || deleteSubmitting) return
    setDeleteSubmitting(true)
    const res = await deleteTicket(eventId, deleteTarget.id)
    setDeleteSubmitting(false)
    if (!res.ok) setError(res.error)
    else setTickets(prev => prev.filter(x => x.id !== deleteTarget.id))
    setDeleteTarget(null)
  }

  /** Guarda un orden nuevo; si falla, vuelve al anterior. */
  const persistOrder = async (next: WorkspaceTicket[], previous: WorkspaceTicket[]) => {
    setTickets(next)
    const res = await reorderTickets(eventId, next.map(t => t.id), kind)
    if (!res.ok) {
      setTickets(previous)
      setError(res.error)
    }
  }

  const move = (index: number, delta: number) => {
    const target = index + delta
    if (target < 0 || target >= tickets.length) return
    const next = [...tickets]
    ;[next[index], next[target]] = [next[target], next[index]]
    void persistOrder(next, tickets)
  }

  // La ocupación del evento incluye los tipos heredados: su cupo y sus ventas son del propio evento.
  const totals = useMemo(() => {
    const all = [...tickets, ...inheritedTickets]
    const sold = all.reduce((a, t) => a + t.sold, 0)
    const revenue = all.reduce((a, t) => a + (t.revenue ?? 0), 0)
    const redeemed = all.reduce((a, t) => a + (t.redeemed ?? 0), 0)
    // Lugares ocupados: un vehículo puede ocupar más de uno, o ninguno (ese no necesita cupo).
    const occupied = all.reduce((a, t) => a + t.sold * (t.spaces ?? 1), 0)
    const counted = all.filter(t => t.spaces !== 0)
    const limited = counted.length > 0 && counted.every(t => t.stock != null)
    const capacity = limited ? counted.reduce((a, t) => a + (t.stock ?? 0), 0) : null
    return { sold, occupied, revenue, redeemed, capacity }
  }, [tickets, inheritedTickets])

  /** En un evento de un estacionamiento no se crean tipos de vehículo propios. */
  const noOwnParking = isParking && !isAccount && inheritsParking

  // El estacionamiento (evento base) no se vende en un link propio: sus eventos sí.
  const publicUrl =
    !isAccount && eventSlug && origin ? `${origin}${(isParking ? parkingPath : ticketsPath)(eventSlug)}` : ''
  /** Parking sin límite de lugares: se avisa para no vender más de los que hay. */
  /** Cartel para imprimir el link (nombre del evento y QR). */
  const sharePoster = {
    title: eventName || (isParking ? 'Parking' : 'Tickets'),
    kicker: isParking ? 'Parking' : 'Tickets',
    cta: isParking ? 'Escaneá para reservar tu lugar' : 'Escaneá para comprar tu entrada',
    lastStep: isParking ? 'Reservá y pagá online' : 'Comprá y pagá online',
    coverUrl,
  }
  const unlimitedParking = isParking ? tickets.filter(t => t.stock == null && t.spaces !== 0 && t.is_active) : []

  const renderUnlimitedNotice = () =>
    unlimitedParking.length > 0 && !unlimitedHidden && (
      <div
        role="note"
        className="nb-rise relative mb-4 flex items-start gap-3 rounded-2xl border border-line bg-white p-4 pr-11 shadow-card"
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
          <AlertTriangle size={16} strokeWidth={1.75} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium text-gray-900">
            {unlimitedParking.length === 1
              ? `${unlimitedParking[0].name} no tiene límite de lugares`
              : `${unlimitedParking.map(t => t.name).join(', ')} no tienen límite de lugares`}
          </p>
          <p className="mt-0.5 text-[12.5px] text-gray-500">Definí cuántos hay para no vender de más.</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {unlimitedParking.map(t => (
              <button
                key={t.id}
                type="button"
                onClick={() => openEdit(t, true)}
                className="inline-flex h-8 items-center rounded-lg bg-gray-900 px-3 text-[12px] font-medium text-white transition-colors hover:bg-gray-800"
              >
                Definir lugares de {t.name}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                window.localStorage.setItem(HIDE_UNLIMITED_KEY, '1')
                setUnlimitedHidden(true)
              }}
              className="inline-flex h-8 items-center rounded-lg px-2.5 text-[12px] font-medium text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900"
            >
              No volver a mostrar
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setUnlimitedHidden(true)}
          aria-label="Cerrar aviso"
          className="absolute right-2.5 top-2.5 rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900"
        >
          <X size={15} strokeWidth={2} aria-hidden />
        </button>
      </div>
    )

  const renderInherited = () =>
    inheritedTickets.length === 0 ? null : (
      <section className="mt-6" aria-label="Heredados del estacionamiento">
        <div className="mb-3 px-1">
          <h2 className="text-[14px] font-medium text-gray-900">Del estacionamiento</h2>
          <p className="mt-0.5 text-[12px] text-gray-500">
            Los define el dueño en su panel del estacionamiento. El cupo se cuenta por evento.
          </p>
        </div>
        <ul className="grid gap-3">
          {inheritedTickets.map(t => (
            <li key={t.id}>
              <TicketCard ticket={t} variant="inherited" />
            </li>
          ))}
        </ul>
      </section>
    )

  const renderList = () =>
    tickets.length === 0 && inheritedTickets.length > 0 ? (
      <InheritedParkingNotice />
    ) : tickets.length === 0 && noOwnParking ? (
      <InheritedParkingNotice />
    ) : tickets.length === 0 ? (
      <div className="nb-rise rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-14 text-center">
        <div className="relative mx-auto mb-5 flex h-14 w-24 items-center justify-center">
          {/* Silueta de entrada: el borde también sigue los semicírculos de arriba y abajo. */}
          <svg viewBox="0 0 96 56" className="absolute inset-0 size-full" aria-hidden>
            <path
              d="M12 0.5H41A7 7 0 0 0 55 0.5H84A11.5 11.5 0 0 1 95.5 12V44A11.5 11.5 0 0 1 84 55.5H55A7 7 0 0 0 41 55.5H12A11.5 11.5 0 0 1 0.5 44V12A11.5 11.5 0 0 1 12 0.5Z"
              fill="#F9FAFB"
              stroke="#E5E7EB"
              strokeWidth="1"
            />
          </svg>
          {isParking ? (
            <Car size={22} strokeWidth={1.5} className="relative text-gray-400" aria-hidden />
          ) : (
            <Ticket size={22} strokeWidth={1.5} className="relative text-gray-400" aria-hidden />
          )}
        </div>
        <p className="text-[16px] font-medium text-gray-900">{copy.emptyTitle}</p>
        <p className="mx-auto mt-1 max-w-sm text-[13px] text-gray-500">{copy.emptyHint}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {TEMPLATES[kind].map(t => (
            <button
              key={t.label}
              type="button"
              onClick={() => openCreate(t.form)}
              className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-[13px] font-medium text-gray-700 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-[border-color,color,transform] hover:-translate-y-px hover:border-gray-300 hover:text-gray-900"
            >
              <span className="text-gray-400">{t.icon}</span>
              {t.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => openCreate()}
          className="mt-4 text-[13px] font-medium text-gray-500 underline-offset-4 transition-colors hover:text-gray-900 hover:underline"
        >
          {copy.createLink}
        </button>
      </div>
    ) : (
      <>
        {/* Totales de todos los tickets (en parking están en la tarjeta de ocupación) */}
        {isParking ? (
          <div className="mb-3 flex items-center justify-between gap-3 px-1">
            <div className="flex min-w-0 items-baseline gap-3">
              <h2 className="text-[14px] font-medium text-gray-900">Tipos de vehículo</h2>
              {tickets.length > 1 && (
                <span className="hidden truncate text-[11px] text-gray-400 md:inline">Arrastrá para cambiar el orden</span>
              )}
            </div>
            {!isAccount && !noOwnParking && (
              <button
                type="button"
                onClick={() => openCreate()}
                style={organizerAccentFilledButtonStyle()}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-[13px] font-medium shadow-[0_1px_2px_rgba(16,24,40,0.08)] transition-[filter] hover:brightness-95"
              >
                <Plus size={15} strokeWidth={2.25} aria-hidden />
                {copy.newButton}
              </button>
            )}
          </div>
        ) : (
          <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-1 px-1 text-[13px] text-gray-500">
            <span>
              <span className="font-medium tabular-nums text-gray-900">{formatCount(totals.sold)}</span>
              {totals.capacity != null && <span className="tabular-nums"> de {formatCount(totals.capacity)}</span>} {copy.sold}
            </span>
            <span>
              <Money value={totals.revenue} className="font-medium tabular-nums text-gray-900" /> recaudado
            </span>
            <span>
              <span className="font-medium tabular-nums text-gray-900">{formatCount(totals.redeemed)}</span> ingresaron
            </span>
            {tickets.length > 1 && (
              <span className="ml-auto hidden text-[11px] text-gray-400 md:inline">Arrastrá para cambiar el orden en que se muestran</span>
            )}
          </div>
        )}

        {isParking && <TicketRowHeader variant={isAccount ? 'account' : 'event'} />}
        <ul
          className={cn(
            isParking
              ? 'divide-y divide-gray-100 rounded-b-2xl border border-line bg-white shadow-card md:rounded-t-none max-md:rounded-t-2xl'
              : 'grid gap-3 xl:grid-cols-2',
          )}
        >
          {tickets.map((t, i) => (
            <li
              key={t.id}
              // La animación de entrada hace de cada card una capa aparte: la que tiene el menú abierto
              // va arriba para que el menú no quede tapado por la card siguiente.
              className={cn(
                'nb-rise relative has-[[aria-expanded=true]]:z-30',
                dragId && dragId !== t.id && 'transition-transform',
              )}
              style={{ animationDelay: `${i * 40}ms` }}
              onDragOver={e => {
                if (!dragId || dragId === t.id) return
                e.preventDefault()
                // Reordena en vivo mientras se arrastra; se guarda al soltar.
                setTickets(list => {
                  const from = list.findIndex(x => x.id === dragId)
                  const to = list.findIndex(x => x.id === t.id)
                  if (from < 0 || to < 0 || from === to) return list
                  const next = [...list]
                  const [moved] = next.splice(from, 1)
                  next.splice(to, 0, moved)
                  return next
                })
              }}
              onDrop={e => e.preventDefault()}
            >
              {isParking ? (
                <TicketRow
                  ticket={t}
                  variant={isAccount ? 'account' : 'event'}
                  dragging={dragId === t.id}
                  dragHandleProps={
                    tickets.length > 1
                      ? {
                          draggable: true,
                          onDragStart: e => {
                            e.dataTransfer.effectAllowed = 'move'
                            dragOrderBefore.current = tickets
                            setDragId(t.id)
                          },
                          onDragEnd: () => {
                            const before = dragOrderBefore.current
                            setDragId(null)
                            dragOrderBefore.current = null
                            if (before && before.map(x => x.id).join() !== tickets.map(x => x.id).join()) {
                              void persistOrder(tickets, before)
                            }
                          },
                        }
                      : undefined
                  }
                  actions={{
                    toggling: togglePending.has(t.id),
                    onToggle: () => void toggleActive(t),
                    onEdit: () => openEdit(t),
                    onDuplicate: noOwnParking ? undefined : () => void duplicate(t),
                    onMoveUp: i > 0 ? () => move(i, -1) : undefined,
                    onMoveDown: i < tickets.length - 1 ? () => move(i, 1) : undefined,
                    onDelete: () => setDeleteTarget(t),
                  }}
                />
              ) : (
                <TicketCard
                  ticket={t}
                  variant={isAccount ? 'account' : 'event'}
                  dragging={dragId === t.id}
                  dragHandleProps={
                    tickets.length > 1
                      ? {
                          draggable: true,
                          onDragStart: e => {
                            e.dataTransfer.effectAllowed = 'move'
                            dragOrderBefore.current = tickets
                            setDragId(t.id)
                          },
                          onDragEnd: () => {
                            const before = dragOrderBefore.current
                            setDragId(null)
                            dragOrderBefore.current = null
                            if (before && before.map(x => x.id).join() !== tickets.map(x => x.id).join()) {
                              void persistOrder(tickets, before)
                            }
                          },
                        }
                      : undefined
                  }
                  actions={{
                    toggling: togglePending.has(t.id),
                    onToggle: () => void toggleActive(t),
                    onEdit: () => openEdit(t),
                    onDuplicate: noOwnParking ? undefined : () => void duplicate(t),
                    onMoveUp: i > 0 ? () => move(i, -1) : undefined,
                    onMoveDown: i < tickets.length - 1 ? () => move(i, 1) : undefined,
                    onDelete: () => setDeleteTarget(t),
                  }}
                />
              )}
            </li>
          ))}
        </ul>
      </>
    )


  return (
    <div className="mx-auto w-full min-w-0 max-w-[1180px]">
      <style>{`
        @keyframes nb-rise { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
        @keyframes nb-pop { from { opacity: 0; transform: translateY(-4px) scale(0.98); } to { opacity: 1; transform: none; } }
        @keyframes nb-grow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
        .nb-rise { animation: nb-rise 420ms cubic-bezier(0.22,1,0.36,1) both; }
        .nb-pop { animation: nb-pop 160ms ease-out both; transform-origin: top right; }
        .nb-grow { transform-origin: left; animation: nb-grow 700ms cubic-bezier(0.22,1,0.36,1) both; }
        @media (prefers-reduced-motion: reduce) { .nb-rise, .nb-pop, .nb-grow { animation: none; } }
      `}</style>

      {isParking && !isAccount ? (
        <h1
          className={cn(
            'mb-5 text-[26px] font-medium tracking-tight text-gray-900',
            parkingView === 'settings' && 'mx-auto max-w-2xl',
            pageTitleClass,
          )}
        >
          {parkingView === 'reservations' ? 'Reservas' : parkingView === 'settings' ? 'Configuración' : 'Vehículos'}
        </h1>
      ) : (
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-[620px]">
            <h1 className={`text-[26px] font-medium tracking-tight text-gray-900 ${pageTitleClass}`}>{copy.title}</h1>
            <p className="mt-1 text-[13px] text-gray-500">{copy.intro}</p>
          </div>
          {!noOwnParking && (
            <button
              type="button"
              onClick={() => openCreate()}
              style={organizerAccentFilledButtonStyle()}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-[14px] font-medium shadow-[0_1px_2px_rgba(16,24,40,0.08)] transition-[filter] hover:brightness-95"
            >
              <Plus size={16} strokeWidth={2.25} aria-hidden />
              {copy.newButton}
            </button>
          )}
        </header>
      )}

      {isParking && !isAccount && parkingView === 'reservations' ? (
        <ParkingReservations eventId={eventId} />
      ) : loading ? (
        <TicketsSkeleton
          label={copy.loading}
          variant={isParking ? (!isAccount && parkingView === 'settings' ? 'settings' : 'vehicles') : 'tickets'}
        />
      ) : isParking && !isAccount && parkingView === 'settings' ? (
        // Lo que se configura una vez: el link de venta y dónde queda el estacionamiento.
        <>
          {error && (
            <div role="alert" className="mx-auto mb-4 max-w-2xl rounded-xl border border-red-100 bg-red-50/70 px-4 py-2.5 text-[13px] text-red-700">
              {error}
            </div>
          )}
          <ParkingSettings
            eventId={eventId}
            publicUrl={publicUrl}
            hasCover={hasCover}
            fileName={`parking-${eventSlug}`}
            poster={sharePoster}
            mapsUrl={mapsUrl}
            mapsResolved={mapsResolved}
            onMapsSaved={(url, resolved) => {
              setMapsUrl(url)
              setMapsResolved(resolved)
            }}
            onError={setError}
          />
        </>
      ) : isParking && !isAccount ? (
        // Vehículos: ocupación y la tabla de tipos, a todo el ancho.
        <div className="min-w-0">
          {error && (
            <div role="alert" className="mb-4 rounded-xl border border-red-100 bg-red-50/70 px-4 py-2.5 text-[13px] text-red-700">
              {error}
            </div>
          )}
          {tickets.length + inheritedTickets.length > 0 && (
            <ParkingOccupancy sold={totals.sold} occupied={totals.occupied} capacity={totals.capacity} revenue={totals.revenue} redeemed={totals.redeemed} />
          )}
          {renderUnlimitedNotice()}
          {renderList()}
          {renderInherited()}
          <p className="mt-4 flex items-start gap-2 px-1 text-[12px] text-gray-500">
            <Info size={14} strokeWidth={1.75} className="mt-px shrink-0 text-gray-400" aria-hidden />
            Cada vehículo se reserva una sola vez. Al comprar se pide la patente, que no se puede repetir.
          </p>
        </div>
      ) : isParking ? (
        // Parking: lo que se mira seguido (ocupación y vehículos) a la izquierda; lo que se configura
        // una vez (link y ubicación) a la derecha. En mobile, la configuración queda al final.
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-6">
          <div className="min-w-0">
            {error && (
              <div role="alert" className="mb-4 rounded-xl border border-red-100 bg-red-50/70 px-4 py-2.5 text-[13px] text-red-700">
                {error}
              </div>
            )}

            {!isAccount && tickets.length + inheritedTickets.length > 0 && (
              <ParkingOccupancy sold={totals.sold} occupied={totals.occupied} capacity={totals.capacity} revenue={totals.revenue} redeemed={totals.redeemed} />
            )}

            {renderUnlimitedNotice()}

            {renderList()}
            {renderInherited()}

            <p className="mt-4 flex items-start gap-2 px-1 text-[12px] text-gray-500">
              <Info size={14} strokeWidth={1.75} className="mt-px shrink-0 text-gray-400" aria-hidden />
              Cada vehículo se reserva una sola vez. Al comprar se pide la patente, que no se puede repetir.
            </p>
          </div>

          <aside className="mt-6 flex flex-col gap-4 lg:sticky lg:top-6 lg:mt-0" aria-label="Venta y ubicación">
            {publicUrl && (
              <ShareLinkCard
                url={publicUrl}
                hasCover={hasCover}
                label={copy.shareLabel}
                fileName={`parking-${eventSlug}`}
                onError={setError}
                poster={sharePoster}
                stacked
                className="mb-0"
              />
            )}
            <ParkingMapsCard
              eventId={eventId}
              initialUrl={mapsUrl}
              initialResolvedUrl={mapsResolved}
              onSaved={(url, resolved) => {
                setMapsUrl(url)
                setMapsResolved(resolved)
              }}
              onError={setError}
            />
          </aside>
        </div>
      ) : (
        <>
          {publicUrl && (
            <ShareLinkCard
              url={publicUrl}
              hasCover={hasCover}
              label={copy.shareLabel}
              fileName={`tickets-${eventSlug}`}
              onError={setError}
              poster={sharePoster}
            />
          )}

          {error && (
            <div role="alert" className="mb-4 rounded-xl border border-red-100 bg-red-50/70 px-4 py-2.5 text-[13px] text-red-700">
              {error}
            </div>
          )}

          {renderList()}
        </>
      )}

      <TicketFormModal
        open={formOpen}
        kind={kind}
        editing={editing}
        initial={formInitial}
        focusStock={formFocusStock}
        perEvent={isAccount}
        onClose={closeForm}
        onSubmit={saveTicket}
      />

      <ConfirmDialog
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
        title={copy.deleteTitle}
        confirmLabel="Eliminar"
        busyLabel="Eliminando…"
        busy={deleteSubmitting}
      >
        ¿Eliminar “{deleteTarget?.name}”? Los pedidos que ya lo compraron no cambian.
        {deleteTarget && deleteTarget.sold > 0 && (
          <span className="mt-2 block rounded-lg bg-amber-50 px-3 py-2 text-amber-800">
            Ya se vendieron {formatCount(deleteTarget.sold)}. Si solo querés frenar la venta, pausalo en vez de eliminarlo.
          </span>
        )}
      </ConfirmDialog>
    </div>
  )
}
