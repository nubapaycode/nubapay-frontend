'use client'

import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Link2,
  MessageCircle,
  Search,
  TriangleAlert,
  Undo2,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'

import { Money } from '@/components/organizer/dashboard/AnimatedNumber'
import { PAY_LABEL, fullDateTime, itemsSummary, relativeTime, statusUi } from '@/components/organizer/orders/orderUi'
import { RegretStatusBadge } from '@/components/organizer/regrets/RegretStatusBadge'
import { FaceAvatar } from '@/components/ui/FaceAvatar'
import { fetchRegret, patchOrderStatus, patchRegretStatus, type WorkspaceRegret } from '@/lib/organizerWorkspace'
import { cn } from '@/lib/utils'
import type { Order } from '@/types'

/** Duración de la salida del panel (coincide con `.nb-sheet-exit` / `.nb-fade-out` de motionStyles). */
const SHEET_EXIT_MS = 220

type Notify = (message: string, type: 'success' | 'error') => void

function SectionTitle({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="mb-2 flex items-baseline justify-between gap-2">
      <h3 className="text-[12px] font-medium text-gray-500">{children}</h3>
      {aside}
    </div>
  )
}

function CopyRow({ label, value, children }: { label: string; value: string; children?: React.ReactNode }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="group flex items-center justify-between gap-2 px-3.5 py-2.5">
      <div className="min-w-0">
        <p className="text-[11px] text-gray-400">{label}</p>
        <p className="break-words text-[13px] text-gray-900">{value || <span className="text-gray-300">—</span>}</p>
      </div>
      <div className="flex shrink-0 items-center gap-0.5">
        {children}
        {value && (
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(value).then(() => {
                setCopied(true)
                window.setTimeout(() => setCopied(false), 1400)
              })
            }}
            aria-label={`Copiar ${label.toLowerCase()}`}
            title="Copiar"
            className="rounded-lg p-1.5 text-gray-300 transition-colors hover:bg-gray-100 hover:text-gray-700 focus-visible:text-gray-700 md:opacity-0 md:transition-[opacity,color,background-color] md:focus-visible:opacity-100 md:group-hover:opacity-100"
          >
            {copied ? <Check size={14} strokeWidth={2} className="text-emerald-600" /> : <Copy size={14} strokeWidth={1.75} />}
          </button>
        )}
      </div>
    </div>
  )
}

/** Link de WhatsApp a partir del número que cargó el comprador (solo dígitos). */
function whatsappHref(raw: string): string | null {
  const digits = raw.replace(/\D/g, '')
  return digits.length >= 8 ? `https://wa.me/${digits}` : null
}

function OrderRow({
  order,
  confirming,
  cancelling,
  cancelError,
  onAskCancel,
  onAbortCancel,
  onConfirmCancel,
}: {
  order: Order
  confirming: boolean
  cancelling: boolean
  cancelError: string
  onAskCancel: () => void
  onAbortCancel: () => void
  onConfirmCancel: () => void
}) {
  const st = statusUi(order.status)
  const canCancel = order.status !== 'cancelled' && order.status !== 'delivered'
  return (
    <li className="border-t border-gray-100 first:border-t-0">
      <div className="flex items-start gap-3 px-3.5 py-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] font-medium tabular-nums text-gray-900">Pedido #{order.orderNumber ?? '—'}</span>
            <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium', st.badge)}>
              <span className={cn('size-1.5 rounded-full', st.dot)} aria-hidden />
              {st.label}
            </span>
          </div>
          <p className="mt-0.5 truncate text-[12px] text-gray-600" title={itemsSummary(order)}>
            {itemsSummary(order)}
          </p>
          <p className="mt-0.5 text-[11px] text-gray-400">
            {fullDateTime(order.createdAt)}
            {order.paymentMethod ? ` · ${PAY_LABEL[order.paymentMethod] ?? order.paymentMethod}` : ''}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <Money
            value={order.total}
            className={cn(
              'text-[14px] font-medium tabular-nums text-gray-900',
              order.status === 'cancelled' && 'text-gray-400 line-through',
            )}
          />
          {canCancel ? (
            !confirming && (
              <button
                type="button"
                onClick={onAskCancel}
                className="rounded-lg px-2 py-1 text-[12px] font-medium text-red-600 transition-colors hover:bg-red-50"
              >
                Cancelar QR
              </button>
            )
          ) : (
            <span className="px-2 py-1 text-[12px] text-gray-400">
              {order.status === 'cancelled' ? 'QR cancelado' : 'Ya entregado'}
            </span>
          )}
        </div>
      </div>

      {confirming && (
        <div className="nb-pop mx-3.5 mb-3 rounded-xl border border-red-100 bg-red-50/60 p-3">
          <p className="text-[13px] font-medium text-gray-900">¿Cancelar el QR del pedido #{order.orderNumber ?? '—'}?</p>
          <p className="mt-1 text-[12px] text-gray-600">
            El QR deja de funcionar en el escáner y el comprador recibe un aviso por e-mail. No se puede deshacer.
          </p>
          <div role="note" className="mt-2.5 flex gap-2 text-[12px] text-amber-900">
            <TriangleAlert size={14} className="mt-px shrink-0 text-amber-600" aria-hidden />
            <p>
              <span className="font-medium">Esto solo cancela el QR y no devuelve el pago.</span> El reembolso lo hacés
              vos, a la cuenta que indicó el comprador.
            </p>
          </div>
          {cancelError && (
            <p role="alert" className="mt-2 text-[12px] text-red-600">
              {cancelError}
            </p>
          )}
          <div className="mt-3 flex justify-end gap-1.5">
            <button
              type="button"
              onClick={onAbortCancel}
              disabled={cancelling}
              className="rounded-lg px-3 py-1.5 text-[13px] font-medium text-gray-700 transition-colors hover:bg-white disabled:opacity-60"
            >
              Volver
            </button>
            <button
              type="button"
              onClick={onConfirmCancel}
              disabled={cancelling}
              className="rounded-lg bg-red-600 px-3 py-1.5 text-[13px] font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-60"
            >
              {cancelling ? 'Cancelando…' : 'Sí, cancelar QR'}
            </button>
          </div>
        </div>
      )}
    </li>
  )
}

/**
 * Panel lateral de una solicitud de arrepentimiento: datos para el reembolso, lo que dice haber comprado,
 * los pedidos del evento con su e-mail (con "Cancelar QR") y el cambio de estado.
 * Recibe el resumen de la lista para pintar al instante y completa con el detalle del servidor.
 */
export function RegretDetailSheet({
  eventId,
  regretId,
  initial,
  now,
  onClose,
  onPrev,
  onNext,
  onRegretChange,
  notify,
}: {
  eventId: string
  regretId: string
  /** Resumen que ya está en la lista (puede faltar si se abrió por enlace). */
  initial: WorkspaceRegret | null
  /** Reloj de la lista, para la hora relativa. */
  now: number
  onClose: () => void
  onPrev?: () => void
  onNext?: () => void
  onRegretChange: (regret: WorkspaceRegret) => void
  notify: Notify
}) {
  const [detail, setDetail] = useState<{ id: string; regret: WorkspaceRegret; orders: Order[] } | null>(null)
  const [loadError, setLoadError] = useState<{ id: string; message: string } | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [cancelling, setCancelling] = useState(false)
  const [cancelError, setCancelError] = useState('')
  const [updatingStatus, setUpdatingStatus] = useState(false)
  const [linkCopied, setLinkCopied] = useState(false)

  // Al pasar a otra solicitud con ↑/↓ se descarta una cancelación a medio confirmar.
  const [shownId, setShownId] = useState(regretId)
  if (shownId !== regretId) {
    setShownId(regretId)
    setConfirmId(null)
    setCancelError('')
  }

  useEffect(() => {
    let cancelled = false
    void fetchRegret(eventId, regretId)
      .then(res => {
        if (cancelled) return
        if (res.ok) setDetail({ id: regretId, regret: res.regret, orders: res.orders })
        else setLoadError({ id: regretId, message: res.error })
      })
      .catch(() => {
        if (!cancelled) setLoadError({ id: regretId, message: 'No se pudo cargar la solicitud' })
      })
    return () => {
      cancelled = true
    }
  }, [eventId, regretId])

  const current = detail?.id === regretId ? detail : null
  const regret = current?.regret ?? (initial?.id === regretId ? initial : null)
  const orders = current?.orders ?? null
  const error = loadError?.id === regretId ? loadError.message : ''

  // Al cerrar, el panel y el fondo salen con una animación y recién después se desmonta.
  const [closing, setClosing] = useState(false)
  const closeTimer = useRef<number | null>(null)
  const requestClose = useCallback(() => {
    if (closeTimer.current !== null) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      onClose()
      return
    }
    setClosing(true)
    closeTimer.current = window.setTimeout(() => {
      closeTimer.current = null
      onClose()
    }, SHEET_EXIT_MS)
  }, [onClose])
  useEffect(
    () => () => {
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current)
    },
    [],
  )

  // Esc cierra; ↑/↓ o K/J pasan a la solicitud anterior/siguiente (igual que en Pedidos).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return
      if (e.key === 'Escape') requestClose()
      else if ((e.key === 'ArrowUp' || e.key === 'k') && onPrev) {
        e.preventDefault()
        onPrev()
      } else if ((e.key === 'ArrowDown' || e.key === 'j') && onNext) {
        e.preventDefault()
        onNext()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [requestClose, onPrev, onNext])

  const toggleResolved = async () => {
    if (!regret) return
    setUpdatingStatus(true)
    try {
      const next = regret.status === 'pending' ? 'resolved' : 'pending'
      const res = await patchRegretStatus(eventId, regret.id, next)
      if (!res.ok) {
        notify(res.error, 'error')
        return
      }
      const updated = { ...regret, status: res.regret.status }
      setDetail(prev => (prev?.id === regret.id ? { ...prev, regret: updated } : prev))
      onRegretChange(updated)
      notify(next === 'resolved' ? 'Solicitud marcada como gestionada' : 'La solicitud volvió a Pendientes', 'success')
    } catch {
      notify('No se pudo actualizar el estado', 'error')
    } finally {
      setUpdatingStatus(false)
    }
  }

  const confirmCancel = async (order: Order) => {
    setCancelling(true)
    setCancelError('')
    try {
      const res = await patchOrderStatus(eventId, order.id, 'cancelled')
      if (!res.ok) {
        setCancelError(res.error)
        return
      }
      setDetail(prev =>
        prev?.id === regretId ? { ...prev, orders: prev.orders.map(o => (o.id === res.order.id ? res.order : o)) } : prev,
      )
      setConfirmId(null)
      notify(`QR del pedido #${order.orderNumber ?? '—'} cancelado`, 'success')
    } catch {
      setCancelError('No se pudo cancelar el QR')
    } finally {
      setCancelling(false)
    }
  }

  const wa = regret ? whatsappHref(regret.whatsapp) : null
  const cancelledAny = orders?.some(o => o.status === 'cancelled') ?? false
  const ordersSearchHref = regret
    ? `/eventos/${eventId}/pedidos?q=${encodeURIComponent(regret.fullName)}`
    : `/eventos/${eventId}/pedidos`

  return (
    <>
      <button
        type="button"
        aria-label="Cerrar detalle"
        onClick={requestClose}
        className={cn('fixed inset-0 z-[70] cursor-default bg-gray-900/10', closing ? 'nb-fade-out' : 'nb-fade')}
      />
      <div
        aria-hidden
        className={cn(
          'pointer-events-none fixed inset-0 z-[70] bg-gray-900/10 backdrop-blur-[3px] [mask-image:linear-gradient(to_top,black_45%,transparent_85%)] md:[mask-image:linear-gradient(to_left,black_440px,transparent_900px)]',
          closing ? 'nb-fade-out' : 'nb-fade',
        )}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={regret ? `Arrepentimiento de ${regret.fullName}` : 'Detalle del arrepentimiento'}
        className={cn(
          closing ? 'nb-sheet-exit' : 'nb-sheet',
          'fixed inset-x-0 bottom-0 z-[71] flex max-h-[92dvh] flex-col overflow-hidden rounded-t-3xl border border-line bg-white shadow-[0_-12px_40px_-12px_rgba(16,24,40,0.25)] md:inset-x-auto md:bottom-3 md:right-3 md:top-3 md:max-h-none md:w-[440px] md:rounded-2xl md:shadow-[-24px_0_64px_-16px_rgba(16,24,40,0.28),0_8px_24px_-8px_rgba(16,24,40,0.12)]',
        )}
      >
        {/* Barra superior */}
        <div className="flex items-center justify-between gap-2 border-b border-gray-100 px-4 py-3">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onPrev}
              disabled={!onPrev}
              aria-label="Solicitud anterior"
              title="Anterior (↑)"
              className="rounded-lg p-1.5 text-gray-400 transition-colors enabled:hover:bg-gray-100 enabled:hover:text-gray-900 disabled:opacity-30"
            >
              <ChevronUp size={16} strokeWidth={2} />
            </button>
            <button
              type="button"
              onClick={onNext}
              disabled={!onNext}
              aria-label="Solicitud siguiente"
              title="Siguiente (↓)"
              className="rounded-lg p-1.5 text-gray-400 transition-colors enabled:hover:bg-gray-100 enabled:hover:text-gray-900 disabled:opacity-30"
            >
              <ChevronDown size={16} strokeWidth={2} />
            </button>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(window.location.href).then(() => {
                  setLinkCopied(true)
                  window.setTimeout(() => setLinkCopied(false), 1400)
                })
              }}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[12px] font-medium text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900"
            >
              {linkCopied ? <Check size={14} strokeWidth={2} className="text-emerald-600" /> : <Link2 size={14} strokeWidth={1.75} />}
              {linkCopied ? 'Copiado' : 'Copiar enlace'}
            </button>
            <button
              type="button"
              onClick={requestClose}
              aria-label="Cerrar"
              title="Cerrar (Esc)"
              className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900"
            >
              <X size={16} strokeWidth={2} />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {!regret ? (
            error ? (
              <p role="alert" className="m-5 rounded-xl bg-red-50 px-4 py-3 text-[13px] text-red-700">
                {error}
              </p>
            ) : (
              <div className="space-y-4 p-5" aria-busy="true">
                <div className="flex items-center gap-3">
                  <div className="size-11 animate-pulse rounded-full bg-gray-100" />
                  <div className="h-5 w-40 animate-pulse rounded bg-gray-100" />
                </div>
                <div className="h-10 animate-pulse rounded-xl bg-gray-100" />
                <div className="h-36 animate-pulse rounded-xl bg-gray-100" />
              </div>
            )
          ) : (
            <div key={regret.id} className="nb-swap space-y-6 px-5 pb-6 pt-5">
              {/* Encabezado */}
              <header>
                <div className="flex items-center gap-3">
                  <FaceAvatar seed={regret.fullName || regret.email} size={44} />
                  <div className="min-w-0">
                    <h2 className="truncate text-[19px] font-medium leading-tight tracking-tight text-gray-900">
                      {regret.fullName}
                    </h2>
                    <p className="mt-0.5 text-[12px] text-gray-500" title={fullDateTime(regret.createdAt)}>
                      Recibida {relativeTime(regret.createdAt, now)}
                    </p>
                  </div>
                  <span className="ml-auto self-start">
                    <RegretStatusBadge status={regret.status} />
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => void toggleResolved()}
                  disabled={updatingStatus}
                  className={cn(
                    'mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-[13px] font-medium transition-colors disabled:opacity-60',
                    regret.status === 'pending'
                      ? 'bg-gray-900 text-white hover:bg-gray-800'
                      : 'border border-gray-200 bg-white text-gray-700 hover:bg-gray-50',
                  )}
                >
                  {regret.status === 'pending' ? (
                    <Check size={15} strokeWidth={2} aria-hidden />
                  ) : (
                    <Undo2 size={15} strokeWidth={1.75} aria-hidden />
                  )}
                  {updatingStatus ? 'Guardando…' : regret.status === 'pending' ? 'Marcar como gestionada' : 'Volver a pendiente'}
                </button>
                {regret.status === 'pending' && cancelledAny && (
                  <p className="mt-2 text-center text-[12px] text-gray-500">
                    Ya cancelaste el QR. Cuando devuelvas el pago, marcala como gestionada.
                  </p>
                )}
              </header>

              {/* Datos para el reembolso */}
              <section>
                <SectionTitle>Datos para el reembolso</SectionTitle>
                <div className="divide-y divide-gray-100 rounded-xl border border-line">
                  <CopyRow label="Alias o datos bancarios" value={regret.bankAlias} />
                  <CopyRow label="WhatsApp" value={regret.whatsapp}>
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
                  </CopyRow>
                  <CopyRow label="E-mail" value={regret.email} />
                </div>
              </section>

              {/* Lo que dice haber comprado */}
              <section>
                <SectionTitle>Lo que dice haber comprado</SectionTitle>
                <div className="flex gap-3">
                  <p className="min-w-0 flex-1 whitespace-pre-line break-words rounded-xl bg-gray-50 px-3.5 py-3 text-[13px] text-gray-800">
                    {regret.purchaseDetail || <span className="text-gray-400">Sin detalle</span>}
                  </p>
                  {regret.screenshotUrl && (
                    <a
                      href={regret.screenshotUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group relative block w-[88px] shrink-0 self-start overflow-hidden rounded-xl border border-gray-200 bg-gray-50"
                      title="Abrir el screenshot en una pestaña nueva"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- URL remota de Storage */}
                      <img
                        src={regret.screenshotUrl}
                        alt="Screenshot de confirmación de compra"
                        className="h-[120px] w-full object-cover object-top transition-transform group-hover:scale-[1.03]"
                      />
                      <span className="absolute inset-x-1 bottom-1 flex items-center justify-center gap-1 rounded-md bg-white/90 py-0.5 text-[10px] font-medium text-gray-700">
                        <ExternalLink size={10} aria-hidden /> Ampliar
                      </span>
                    </a>
                  )}
                </div>
              </section>

              {/* Pedidos con el mismo e-mail */}
              <section>
                <SectionTitle aside={orders && orders.length > 0 ? <span className="text-[12px] text-gray-400">{orders.length}</span> : null}>
                  Pedidos con este e-mail
                </SectionTitle>
                {orders === null ? (
                  error ? (
                    <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-3 text-[13px] text-red-700">
                      {error}
                    </p>
                  ) : (
                    <div className="space-y-2" aria-busy="true">
                      <div className="h-16 animate-pulse rounded-xl bg-gray-100" />
                    </div>
                  )
                ) : orders.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-gray-200 px-4 py-5 text-center">
                    <p className="text-[13px] text-gray-600">No hay pedidos hechos con {regret.email}.</p>
                    <p className="mt-0.5 text-[12px] text-gray-400">Puede haber comprado con otro e-mail.</p>
                    <Link
                      href={ordersSearchHref}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[12px] font-medium text-gray-700 transition-colors hover:bg-gray-50"
                    >
                      <Search size={13} strokeWidth={1.75} aria-hidden />
                      Buscar “{regret.fullName}” en Pedidos
                    </Link>
                  </div>
                ) : (
                  <ul className="overflow-hidden rounded-xl border border-line">
                    {orders.map(o => (
                      <OrderRow
                        key={o.id}
                        order={o}
                        confirming={confirmId === o.id}
                        cancelling={cancelling}
                        cancelError={confirmId === o.id ? cancelError : ''}
                        onAskCancel={() => {
                          setCancelError('')
                          setConfirmId(o.id)
                        }}
                        onAbortCancel={() => setConfirmId(null)}
                        onConfirmCancel={() => void confirmCancel(o)}
                      />
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}
        </div>
      </aside>
    </>
  )
}
