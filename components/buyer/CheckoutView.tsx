'use client'

import { ShoppingCart } from 'lucide-react'
import Link from 'next/link'
import { buyBlockedLabel } from '@/lib/buyerAvailability'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type HTMLAttributes, type ReactNode } from 'react'

import { useElementHeight } from '@/lib/hooks/useElementHeight'
import { useRouter } from 'next/navigation'

import { catalogPaths } from '@/lib/api/paths'
import { buyerFlowPath } from '@/lib/buyerRoutes'
import { BUYER_BOTTOM_BAR, BUYER_COLORS, BUYER_FONT } from '@/lib/buyerUi'
import { useCart } from '@/lib/hooks/useCart'
import { saveOrder } from '@/lib/hooks/useOrderHistory'
import {
  cartItemsKey,
  clearPendingOrder,
  loadPendingOrder,
  pendingIdempotencyKey,
  savePendingOrder,
} from '@/lib/pendingOrder'
import { computeCartTotals, orderLinePayload } from '@/lib/serviceFee'
import { cn, formatPrice } from '@/lib/utils'
import type { ServiceFeePercent } from '@/types'

import { BuyerHeader } from './BuyerHeader'
import { CheckoutBodySkeleton } from './skeletons'
import { NubapayLoader } from '@/components/ui/NubapayLoader'
import { CARD_LOGO_METHOD_IDS, CardLogos, paymentMethods } from './paymentMethods'

interface CheckoutViewProps {
  eventId: string
  catalogSlug?: string
  /** Switch global de plataforma: si es false, no se puede completar el pago. */
  paymentsEnabled?: boolean
  /** La compra la cerró el organizador (solo cambia el mensaje). */
  purchaseClosed?: boolean
  /** Métodos de pago realmente configurados para este evento (ej. ['mp', 'sipago']). */
  availablePaymentMethods?: string[]
  /** Costo de servicio (%) vigente según el backend; si falta se usan los valores por defecto. */
  serviceFeePercent?: ServiceFeePercent
  /** El organizador tiene WhatsApp activo: se ofrece recibir el QR por ahí (pide teléfono). */
  whatsappEnabled?: boolean
}

type BuyerField = 'name' | 'email' | 'phone'
type FieldErrors = Partial<Record<BuyerField, string>>

const DANGER = '#DC2626'
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 text-[18px] font-medium tracking-tight" style={{ color: BUYER_COLORS.text }}>{title}</h2>
      {children}
    </section>
  )
}

interface TextFieldProps {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  onBlur?: () => void
  error?: string
  hint?: string
  type?: string
  inputMode?: HTMLAttributes<HTMLInputElement>['inputMode']
  autoComplete: string
  placeholder: string
}

function TextField({ id, label, value, onChange, onBlur, error, hint, type = 'text', inputMode, autoComplete, placeholder }: TextFieldProps) {
  const note = error ?? hint
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium" style={{ color: BUYER_COLORS.text }}>{label}</label>
      <input
        id={id}
        type={type}
        inputMode={inputMode}
        autoComplete={autoComplete}
        value={value}
        onChange={e => onChange(e.target.value)}
        onBlur={onBlur}
        placeholder={placeholder}
        aria-invalid={Boolean(error)}
        aria-describedby={note ? `${id}-note` : undefined}
        // text-[16px]: por debajo de 16px, iOS/Android hacen zoom automático al enfocar el input.
        // scroll-m: al enfocarlo por un error, no queda detrás del encabezado ni de la barra de pagar.
        className={cn(
          'w-full scroll-mb-40 scroll-mt-28 rounded-[12px] border-[1.5px] bg-white px-4 py-3 text-[16px] outline-none transition-colors',
          error ? 'border-[#DC2626]' : 'border-black/[0.12] focus:border-[#0A0A0F]',
        )}
        style={{ color: BUYER_COLORS.text }}
      />
      {note && (
        <p id={`${id}-note`} className="mt-1.5 text-[13px]" style={{ color: error ? DANGER : BUYER_COLORS.mutedText }}>
          {note}
        </p>
      )}
    </div>
  )
}

export function CheckoutView({
  eventId,
  catalogSlug,
  paymentsEnabled = true,
  purchaseClosed = false,
  availablePaymentMethods = ['mp'],
  serviceFeePercent,
  whatsappEnabled = false,
}: CheckoutViewProps) {
  const router = useRouter()
  const bottomBarRef = useRef<HTMLDivElement>(null)
  const { items, total, clearCart, isLoaded } = useCart()
  // Al pagar se vacía el carrito antes de que termine la navegación. Conservamos
  // los ítems de este render para no mostrar "carrito vacío" en el medio.
  const keptItemsRef = useRef(items)
  if (items.length > 0) keptItemsRef.current = items
  const displayItems = items.length > 0 ? items : keptItemsRef.current
  const isEmpty = displayItems.length === 0
  const bottomBarHeight = useElementHeight(bottomBarRef, !isEmpty)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  // WhatsApp: si el organizador lo tiene activo, el QR se manda siempre y el teléfono es obligatorio.
  const [phone, setPhone] = useState('')

  // Los tickets no se pueden pagar en efectivo (el backend también lo rechaza).
  const hasTickets = displayItems.some(i => i.kind === 'ticket')
  const allowedMethodIds = useMemo(
    () => availablePaymentMethods.filter(id => !(hasTickets && id === 'cash')),
    [availablePaymentMethods, hasTickets],
  )
  const cashBlocked = hasTickets && availablePaymentMethods.includes('cash')
  const enabledMethods = useMemo(
    () => paymentMethods.filter(m => allowedMethodIds.includes(m.id)),
    [allowedMethodIds],
  )
  // Sin medios habilitados no se elige ninguno: el evento no tiene configurado cómo cobrar.
  const [paymentMethod, setPaymentMethod] = useState(() => availablePaymentMethods[0] ?? '')
  const noPaymentMethods = enabledMethods.length === 0

  useEffect(() => {
    if (!allowedMethodIds.includes(paymentMethod)) {
      setPaymentMethod(allowedMethodIds[0] ?? '')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allowedMethodIds])

  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [loading, setLoading] = useState(false)

  // La orden se encola apenas hay ítems, con el medio de pago elegido, para que
  // el checkout del proveedor se arme mientras el comprador escribe sus datos.
  const pendingOrderIdRef = useRef<string | null>(null)
  const precreateRef = useRef<Promise<string | null> | null>(null)
  const [trackedOrderId, setTrackedOrderId] = useState<string | null>(null)
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null)

  const itemsKey = cartItemsKey(items)

  useEffect(() => {
    if (items.length === 0 || !paymentMethod || !paymentsEnabled) {
      precreateRef.current = null
      return
    }
    const slug = catalogSlug ?? eventId
    const existing = loadPendingOrder(slug, itemsKey, paymentMethod)
    if (existing) {
      pendingOrderIdRef.current = existing.orderId
      setTrackedOrderId(existing.orderId)
      precreateRef.current = Promise.resolve(existing.orderId)
      return
    }

    let cancelled = false
    const promise = (async (): Promise<string | null> => {
      try {
        const res = await fetch(catalogPaths.createOrder(slug), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Branded-Host': window.location.host,
          },
          body: JSON.stringify({
            customer_name: '',
            customer_email: '',
            payment_method: paymentMethod,
            items: items.map(orderLinePayload),
            idempotency_key: pendingIdempotencyKey(slug, itemsKey, paymentMethod),
          }),
        })
        if (!res.ok || cancelled) return null
        const data = await res.json()
        if (cancelled || !data.order_id) return null
        savePendingOrder({
          orderId: data.order_id,
          slug,
          itemsKey,
          createdAt: Date.now(),
          paymentMethod,
        })
        pendingOrderIdRef.current = data.order_id
        setTrackedOrderId(data.order_id)
        return data.order_id as string
      } catch {
        return null
      }
    })()
    precreateRef.current = promise
    return () => {
      cancelled = true
    }
  }, [items, itemsKey, paymentMethod, paymentsEnabled, catalogSlug, eventId])

  useEffect(() => {
    setCheckoutUrl(null)
  }, [paymentMethod])

  useEffect(() => {
    if (!trackedOrderId) return
    let cancelled = false
    let intervalId: ReturnType<typeof setInterval> | null = null
    const poll = async () => {
      try {
        const res = await fetch(catalogPaths.orderStatus(trackedOrderId), {
          headers: { 'X-Branded-Host': window.location.host },
        })
        if (!res.ok) return
        const data = await res.json()
        if (!cancelled && data.checkout_url) {
          setCheckoutUrl(data.checkout_url)
          if (intervalId) clearInterval(intervalId)
        }
      } catch {
        // la orden sigue en cola; el detalle de la orden retoma el polling
      }
    }
    poll()
    intervalId = setInterval(poll, 2000)
    return () => {
      cancelled = true
      if (intervalId) clearInterval(intervalId)
    }
  }, [trackedOrderId])

  const { serviceFee, total: grandTotal } = computeCartTotals(displayItems, serviceFeePercent)
  const listTotal = displayItems.reduce((s, i) => s + (i.listPrice ?? i.price) * i.quantity, 0)
  const hasDiscount = listTotal > total

  const clearFieldError = (field: BuyerField) => {
    setFieldErrors(prev => ({ ...prev, [field]: undefined }))
    if (error) setError('')
  }

  /** El teléfono rechazado se marca en su campo; cualquier otro error va junto al botón de pagar. */
  const showServerError = (body: { error?: string; code?: string }, fallback: string) => {
    const message = body.error ?? fallback
    if (body.code !== 'invalid_whatsapp_phone') { setError(message); return }
    setFieldErrors({ phone: message })
    // Recién cuando se va el overlay de carga.
    setTimeout(() => document.getElementById('checkout-phone')?.focus(), 0)
  }

  const handleConfirm = async (e: FormEvent) => {
    e.preventDefault()
    if (loading) return
    if (!paymentsEnabled) { setError(purchaseClosed ? 'La compra para este evento está cerrada.' : 'Compra inhabilitada. No es posible completar el pago en este momento.'); return }
    const trimmedName = name.trim()
    const trimmedEmail = email.trim()
    const phoneDigits = phone.replace(/\D/g, '')
    const wantsWhatsapp = whatsappEnabled
    // Todos los campos con problemas se marcan a la vez y el foco va al primero.
    const errors: FieldErrors = {}
    if (trimmedName === '') errors.name = 'Ingresá tu nombre para continuar'
    if (trimmedEmail === '') errors.email = 'Ingresá tu email para continuar'
    else if (!EMAIL_RE.test(trimmedEmail)) errors.email = 'Ingresá un email válido'
    if (wantsWhatsapp && (phoneDigits.length < 8 || phoneDigits.length > 15)) {
      errors.phone = 'Ingresá un teléfono válido, con código de área, para recibir tu QR por WhatsApp'
    }
    setFieldErrors(errors)
    const firstInvalid = (['name', 'email', 'phone'] as const).find(field => errors[field])
    if (firstInvalid) {
      setError('')
      document.getElementById(`checkout-${firstInvalid}`)?.focus()
      return
    }
    if (!paymentMethod) { setError('Seleccioná un método de pago'); return }
    if (displayItems.length === 0) return
    // Con WhatsApp activo en el organizador siempre viaja el teléfono (el backend exige el flag para guardarlo).
    const whatsappData = wantsWhatsapp ? { customer_phone: phone.trim(), whatsapp_opt_in: true } : {}

    setLoading(true)
    setError('')
    // Se mantiene en true para cualquier redirect (MP externo o router.push
    // interno) para que el overlay no se apague antes de que la navegación
    // termine — si no, queda una ventana "trabada" sin loader visible.
    let isNavigatingAway = false

    try {
      const slug = catalogSlug ?? eventId
      const payItemsKey = cartItemsKey(displayItems)
      let orderId = loadPendingOrder(slug, payItemsKey, paymentMethod)?.orderId ?? null
      if (!orderId && precreateRef.current) {
        orderId = await precreateRef.current
        orderId = loadPendingOrder(slug, payItemsKey, paymentMethod)?.orderId ?? orderId
      }
      let orderNumber: number | null = null

      if (orderId) {
        // Orden ya encolada desde el carrito: solo adjuntamos los datos.
        // El PATCH además promueve la orden a la cola prioritaria del backend.
        const res = await fetch(catalogPaths.updateOrderCustomer(orderId), {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'X-Branded-Host': window.location.host,
          },
          body: JSON.stringify({
            customer_name: name.trim(),
            customer_email: email.trim(),
            ...whatsappData,
          }),
        })
        if (!res.ok && res.status !== 409) {
          if (res.status === 404) {
            // La orden pre-creada expiró o se perdió — caemos al flujo clásico
            clearPendingOrder()
            pendingOrderIdRef.current = null
            orderId = null
          } else {
            const body = await res.json().catch(() => ({}))
            showServerError(body, 'Error al confirmar tus datos. Intentá de nuevo.')
            return
          }
        }
      }

      if (!orderId) {
        const res = await fetch(catalogPaths.createOrder(slug), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Branded-Host': window.location.host,
          },
          body: JSON.stringify({
            customer_name: name.trim(),
            customer_email: email.trim(),
            ...whatsappData,
            payment_method: paymentMethod,
            items: displayItems.map(orderLinePayload),
          }),
        })

        if (!res.ok) {
          const body = await res.json().catch(() => ({}))
          showServerError(body, 'Error al crear la orden. Intentá de nuevo.')
          return
        }

        const data = await res.json()
        orderId = data.order_id as string
        orderNumber = data.order_number ?? null
      }

      clearCart()
      clearPendingOrder()
      saveOrder({
        orderId,
        orderNumber,
        slug,
        total: grandTotal,
        createdAt: new Date().toISOString(),
      })

      if (checkoutUrl) {
        // El link de MP ya está listo: vamos directo, sin pasar por el tracker
        isNavigatingAway = true
        window.location.assign(checkoutUrl)
        return
      }
      isNavigatingAway = true
      router.push(buyerFlowPath(eventId, { catalogSlug, path: `order/${orderId}` }))
    } catch {
      setError('Error de conexión. Verificá tu internet e intentá de nuevo.')
    } finally {
      // Dejamos el overlay prendido hasta que la navegación (externa o
      // interna) complete y este componente se desmonte.
      if (!isNavigatingAway) setLoading(false)
    }
  }

  const cartPath = buyerFlowPath(eventId, { catalogSlug, path: 'cart' })
  const isCash = paymentMethod === 'cash'

  const shell = (children: ReactNode) => (
    <div className="min-h-dvh" style={{ background: BUYER_COLORS.bg, color: BUYER_COLORS.text, fontFamily: BUYER_FONT }}>
      <BuyerHeader title="Confirmar pedido" backHref={cartPath} backLabel="Volver al carrito" />
      {children}
    </div>
  )

  if (isEmpty) {
    // Hasta leer el carrito guardado no se sabe si está vacío.
    if (isLoaded === false) return shell(<CheckoutBodySkeleton />)
    return shell(
      <div className="flex flex-col items-center px-6 py-20 text-center">
        <span
          className="mb-4 flex h-[72px] w-[72px] items-center justify-center rounded-[24px]"
          style={{ background: BUYER_COLORS.subtleFill, color: BUYER_COLORS.mutedText }}
        >
          <ShoppingCart size={30} strokeWidth={1.75} aria-hidden />
        </span>
        <p className="mb-1 text-[17px] font-medium tracking-tight">Tu carrito está vacío</p>
        <p className="mb-5 text-sm" style={{ color: BUYER_COLORS.mutedText }}>Agregá productos para hacer tu pedido</p>
        <Link
          href={buyerFlowPath(eventId, { catalogSlug })}
          className="flex h-12 items-center rounded-full px-8 text-base font-medium tracking-tight transition-opacity active:opacity-85"
          style={{ background: BUYER_COLORS.accent, color: BUYER_COLORS.accentText }}
        >
          Ver el catálogo
        </Link>
      </div>,
    )
  }

  return shell(
    <>
      {loading && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-white/90 backdrop-blur-sm">
          <NubapayLoader label="Procesando tu pedido" />
          <p className="text-sm font-medium">Procesando tu pedido…</p>
        </div>
      )}

      <form
        noValidate
        onSubmit={handleConfirm}
        // La barra de abajo es fija y cambia de alto: el contenido deja ese espacio (+ aire) para no quedar tapado.
        style={{ '--bar': `${bottomBarHeight || 120}px` } as CSSProperties}
        className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)] gap-8 px-4 pb-[calc(var(--bar)+24px)] pt-5 md:px-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-12 lg:pb-16 lg:pt-10"
      >
        {/* Mobile: arriba de todo. Desktop: columna fija a la derecha. */}
        <aside className="mx-auto w-full max-w-lg lg:sticky lg:top-[92px] lg:order-2 lg:max-w-none">
          <Section title="Tu pedido">
            <ul className="flex flex-col gap-3">
              {displayItems.map(item => (
                <li
                  key={item.productId}
                  className="flex items-center justify-between rounded-[18px] bg-white px-4 py-3 text-sm font-medium"
                  style={{ border: `1px solid ${BUYER_COLORS.border}` }}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span
                      className="flex h-7 min-w-7 flex-shrink-0 items-center justify-center rounded-[8px] px-1.5 text-[13px] tabular-nums"
                      style={{ background: BUYER_COLORS.subtleFill }}
                    >
                      {item.quantity}
                    </span>
                    <span className="truncate">{item.name}</span>
                  </span>
                  <span className="ml-3 flex-shrink-0 tabular-nums">{formatPrice(item.price * item.quantity)}</span>
                </li>
              ))}
            </ul>

            <div className="mt-4 flex flex-col gap-2 text-sm">
              {hasDiscount && (
                <div className="flex items-center justify-between" style={{ color: BUYER_COLORS.mutedText }}>
                  <span>Sin descuento</span>
                  <span className="line-through tabular-nums">{formatPrice(listTotal)}</span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span style={{ color: BUYER_COLORS.mutedText }}>Cargo por servicio</span>
                {serviceFee > 0 ? (
                  <span className="font-medium tabular-nums">{formatPrice(serviceFee)}</span>
                ) : (
                  <span className="font-medium" style={{ color: '#15803D' }}>Gratis</span>
                )}
              </div>
              {/* En mobile el total está siempre a la vista en la barra de abajo. */}
              <div className="mt-1 hidden items-baseline justify-between border-t border-black/[0.07] pt-3 lg:flex">
                <span className="text-base font-medium">Total</span>
                <span className="text-xl font-medium tracking-tight tabular-nums">{formatPrice(grandTotal)}</span>
              </div>
            </div>
          </Section>
        </aside>

        <div className="mx-auto flex w-full max-w-lg flex-col gap-8 lg:order-1 lg:max-w-none">
          {!paymentsEnabled && (
            <div
              className="rounded-[14px] px-4 py-3 text-center text-[13px] font-medium"
              style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', color: DANGER }}
            >
              {purchaseClosed
                ? 'La compra para este evento está cerrada. Ya no es posible completar el pago.'
                : 'Compra inhabilitada temporalmente. No es posible completar el pago en este momento.'}
            </div>
          )}

          <Section title="Tus datos">
            <div className="flex flex-col gap-4">
              <TextField
                id="checkout-name"
                label="Nombre y apellido"
                autoComplete="name"
                placeholder="Ej: Juan Pérez"
                value={name}
                onChange={v => { setName(v); clearFieldError('name') }}
                error={fieldErrors.name}
              />
              <TextField
                id="checkout-email"
                label="Email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="Ej: juan@email.com"
                value={email}
                onChange={v => { setEmail(v); clearFieldError('email') }}
                // Un email mal escrito se avisa al salir del campo, sin esperar a pagar: ahí llega el QR.
                onBlur={() => {
                  if (email.trim() && !EMAIL_RE.test(email.trim())) setFieldErrors(prev => ({ ...prev, email: 'Ingresá un email válido' }))
                }}
                error={fieldErrors.email}
                hint={whatsappEnabled ? undefined : 'Te mandamos tu QR de retiro a este email.'}
              />
              {/* WhatsApp: solo si el organizador lo tiene activo. El QR se manda siempre, sin preguntar. */}
              {whatsappEnabled && (
                <TextField
                  id="checkout-phone"
                  label="Teléfono de WhatsApp"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="Ej: 11 5555-1234"
                  value={phone}
                  onChange={v => { setPhone(v); clearFieldError('phone') }}
                  error={fieldErrors.phone}
                  hint="Te mandamos tu QR de retiro por WhatsApp y por email."
                />
              )}
            </div>
          </Section>

          <Section title="Medio de pago">
            {cashBlocked && (
              <p className="mb-3 text-[13px]" style={{ color: BUYER_COLORS.mutedText }}>
                Los tickets no se pueden pagar en efectivo.
              </p>
            )}
            {noPaymentMethods ? (
              <p className="text-sm" style={{ color: BUYER_COLORS.mutedText }}>
                Este evento todavía no tiene medios de pago habilitados.
              </p>
            ) : (
              <div className="grid gap-2.5" role="radiogroup" aria-label="Medio de pago">
                {enabledMethods.map(method => {
                  const checked = paymentMethod === method.id
                  return (
                    <label
                      key={method.id}
                      className={cn(
                        'flex cursor-pointer items-center gap-4 rounded-[18px] p-4 transition-all has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2',
                        checked ? 'border-2 border-black/25' : 'border-[1.5px] border-black/[0.07]',
                      )}
                    >
                      <input
                        type="radio"
                        name="payment-method"
                        value={method.id}
                        checked={checked}
                        onChange={() => { setPaymentMethod(method.id); if (error) setError('') }}
                        className="sr-only"
                      />
                      <span
                        className="flex h-10 w-12 flex-shrink-0 items-center justify-center rounded-[12px]"
                        style={{ background: BUYER_COLORS.subtleFill }}
                      >
                        {method.icon}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-medium leading-snug tracking-tight">{method.label}</span>
                        {method.sub && (
                          <span className="mt-0.5 block text-[13px]" style={{ color: BUYER_COLORS.mutedText }}>{method.sub}</span>
                        )}
                        {CARD_LOGO_METHOD_IDS.includes(method.id) && <CardLogos methodId={method.id} />}
                      </span>
                    </label>
                  )
                })}
              </div>
            )}
          </Section>

          {/* Mobile: barra fija abajo. Desktop: cierra el formulario (el total está en el resumen). */}
          <div
            ref={bottomBarRef}
            className={cn(BUYER_BOTTOM_BAR, 'z-20 border-black/[0.07] px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 md:px-6 lg:static lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none lg:backdrop-blur-none')}
          >
            <div className="mx-auto max-w-lg lg:max-w-none">
              {error && (
                <p
                  role="alert"
                  className="mb-3 rounded-[12px] px-4 py-3 text-[13px]"
                  style={{ background: '#FEF2F2', border: '1px solid rgba(239,68,68,0.2)', color: DANGER }}
                >
                  {error}
                </p>
              )}
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0 lg:hidden">
                  <p className="text-[13px] leading-tight" style={{ color: BUYER_COLORS.mutedText }}>Total</p>
                  <p className="mt-0.5 truncate text-xl font-medium leading-tight tracking-tight tabular-nums">{formatPrice(grandTotal)}</p>
                </div>
                <button
                  type="submit"
                  disabled={loading || !paymentsEnabled || noPaymentMethods}
                  className="h-[52px] flex-shrink-0 whitespace-nowrap rounded-full px-7 text-base font-medium tracking-tight transition-opacity active:opacity-85 disabled:opacity-40 min-[360px]:px-10 lg:w-full"
                  style={{ background: BUYER_COLORS.accent, color: BUYER_COLORS.accentText }}
                >
                  {!paymentsEnabled
                    ? buyBlockedLabel(purchaseClosed)
                    : noPaymentMethods
                    ? 'Sin medios de pago'
                    : isCash
                    ? 'Confirmar'
                    : 'Pagar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </form>
    </>,
  )
}
