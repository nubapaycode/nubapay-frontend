'use client'

import type { ReactNode } from 'react'

import { Skeleton } from '@/components/ui/Skeleton'
import { BUYER_BOTTOM_BAR, BUYER_COLORS, BUYER_FONT } from '@/lib/buyerUi'
import { cn } from '@/lib/utils'

import { BuyerHeader } from './BuyerHeader'
import { CATALOG_GRID } from './CatalogItemCard'
import { TICKET_PAGE_BG } from './TicketCard'

/**
 * Skeletons del comprador, con la forma real de cada pantalla: mismos anchos, tarjetas y barras fijas, así no
 * salta nada al llegar los datos. Los usan los `loading.tsx` de las rutas y las vistas mientras cargan lo suyo.
 */

const BORDER = { border: `1px solid ${BUYER_COLORS.border}` }
const LINE = 'border-black/[0.07]'
/** Anchos que varían por fila, para que no se lea como bloques iguales. */
const NAME_WIDTHS = ['w-3/5', 'w-2/5', 'w-1/2']

function Busy({ label, className, background = BUYER_COLORS.bg, children }: {
  label: string
  className?: string
  background?: string
  children: ReactNode
}) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className={className} style={{ background, fontFamily: BUYER_FONT }}>
      {children}
    </div>
  )
}

function FieldSkeleton({ label = 'w-28' }: { label?: string }) {
  return (
    <div>
      <Skeleton className={cn('mb-2 h-4', label)} />
      <Skeleton className="h-[51px] rounded-[12px]" />
    </div>
  )
}

/** Barra fija de abajo: total a la izquierda y botón a la derecha. */
function BottomBarSkeleton({ container = 'max-w-lg', className }: { container?: string; className?: string }) {
  return (
    <div className={cn(BUYER_BOTTOM_BAR, 'z-20 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 md:px-6', LINE, className)}>
      <div className={cn('mx-auto flex items-center justify-between gap-4', container)}>
        <div className="space-y-2">
          <Skeleton className="h-3 w-10" />
          <Skeleton className="h-5 w-24" />
        </div>
        <Skeleton className="h-[52px] w-32 rounded-full" />
      </div>
    </div>
  )
}

function PaymentMethodsSkeleton({ count = 3, className }: { count?: number; className?: string }) {
  return (
    <div className={cn('grid gap-2.5', className)}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex items-center gap-4 rounded-[18px] p-4" style={BORDER}>
          <Skeleton className="h-10 w-12 shrink-0 rounded-[12px]" />
          <div className="flex-1 space-y-2">
            <Skeleton className={cn('h-4', i === 1 ? 'w-1/2' : 'w-1/3')} />
            <Skeleton className="h-3 w-3/5" />
          </div>
        </div>
      ))}
    </div>
  )
}

function TopBarSkeleton({ container = 'max-w-5xl' }: { container?: string }) {
  return (
    <div className="bg-white" style={{ borderBottom: `1px solid ${BUYER_COLORS.border}` }}>
      <div className={cn('mx-auto flex h-[51px] items-center justify-between px-4 md:px-6', container)}>
        <div className="flex items-center gap-2"><Skeleton className="size-8 rounded-full" /><Skeleton className="h-4 w-12" /></div>
        <div className="flex items-center gap-2"><Skeleton className="h-4 w-12" /><Skeleton className="size-8 rounded-full" /></div>
      </div>
    </div>
  )
}

/** Catálogo: portada, buscador, filtros y grilla de productos. */
export function CatalogSkeleton() {
  return (
    <Busy label="Cargando el catálogo" className="min-h-dvh">
      <TopBarSkeleton />
      <div className="h-[200px] bg-gray-100 sm:h-[clamp(200px,45svh,380px)]">
        <div className="mx-auto flex h-full max-w-5xl items-end px-4 pb-5 md:px-6 md:pb-8">
          <Skeleton className="h-8 w-44 bg-gray-200 md:h-10 md:w-64" />
        </div>
      </div>
      <div style={{ borderBottom: `1px solid ${BUYER_COLORS.border}` }}>
        <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-3 md:flex-row md:px-6">
          <Skeleton className="h-11 rounded-full md:flex-1" />
          <div className="flex gap-2">
            <Skeleton className="h-11 w-36 rounded-full" />
            <Skeleton className="h-11 w-24 rounded-full" />
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-5xl px-4 pb-16 pt-6 md:px-6">
        <Skeleton className="mb-4 h-5 w-32" />
        <div className={CATALOG_GRID}>
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="overflow-hidden rounded-[18px]" style={BORDER}>
              <Skeleton className="aspect-[8/7] rounded-none rounded-b-[18px]" />
              <div className="space-y-2 p-3">
                <Skeleton className={cn('h-4', i % 2 ? 'w-1/2' : 'w-3/4')} />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-4 w-16" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </Busy>
  )
}

/** Detalle de un producto. */
export function ProductSkeleton() {
  return (
    <Busy label="Cargando el producto" className="min-h-dvh">
      <div className="mx-auto max-w-5xl md:flex md:min-h-dvh">
        <Skeleton className="aspect-square w-full rounded-none md:h-dvh md:w-1/2 md:shrink-0" />
        <div className="flex-1 space-y-3 px-5 pb-36 pt-6 md:px-8 md:pt-10">
          <Skeleton className="h-5 w-3/5" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="!mt-6 h-7 w-28" />
        </div>
      </div>
      <div className={cn(BUYER_BOTTOM_BAR, 'z-20 px-5 pb-[max(16px,env(safe-area-inset-bottom))] pt-4 md:left-1/2', LINE)}>
        <div className="mb-3 flex justify-between"><Skeleton className="h-5 w-20" /><Skeleton className="h-5 w-24" /></div>
        <div className="flex gap-3"><Skeleton className="h-[54px] w-32 rounded-full" /><Skeleton className="h-[54px] flex-1 rounded-full" /></div>
      </div>
    </Busy>
  )
}

/** Contenido del carrito, sin encabezado. */
export function CartBodySkeleton() {
  return (
    <Busy label="Cargando tu carrito">
      <div className="mx-auto w-full max-w-lg space-y-3 px-4 pb-44 pt-4">
        {NAME_WIDTHS.slice(0, 2).map(w => (
          <div key={w} className="flex items-center gap-3 rounded-[18px] px-4 py-3" style={BORDER}>
            <Skeleton className="size-[68px] shrink-0 rounded-[14px]" />
            <div className="flex-1 space-y-2">
              <Skeleton className={cn('h-4', w)} />
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-4 w-20" />
            </div>
            <Skeleton className="h-9 w-[92px] shrink-0 rounded-full" />
          </div>
        ))}
        <Skeleton className="!mt-6 h-5 w-44" />
        <div className="flex gap-3 overflow-hidden">
          {[0, 1, 2].map(i => (
            <div key={i} className="w-[160px] shrink-0 overflow-hidden rounded-[14px]" style={BORDER}>
              <Skeleton className="aspect-square rounded-none" />
              <div className="space-y-2 p-2.5"><Skeleton className="h-3 w-3/4" /><Skeleton className="h-3 w-12" /></div>
            </div>
          ))}
        </div>
        <Skeleton className="h-[50px] rounded-full" />
      </div>
      <div className={cn(BUYER_BOTTOM_BAR, 'z-20', LINE)}>
        <div className="mx-auto max-w-lg px-5 pb-[max(16px,env(safe-area-inset-bottom))] pt-3">
          <div className="mb-3 flex justify-between"><Skeleton className="h-7 w-16" /><Skeleton className="h-7 w-24" /></div>
          <Skeleton className="h-[54px] rounded-full" />
        </div>
      </div>
    </Busy>
  )
}

/** Contenido del checkout, sin encabezado: pedido, datos, medios de pago y barra de pagar. */
export function CheckoutBodySkeleton() {
  return (
    <Busy
      label="Cargando tu pedido"
      className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)] gap-8 px-4 pb-28 pt-5 md:px-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-12 lg:pb-16 lg:pt-10"
    >
      <div className="mx-auto w-full max-w-lg lg:order-2 lg:max-w-none">
        <Skeleton className="mb-4 h-5 w-24" />
        <div className="space-y-3">
          {NAME_WIDTHS.slice(0, 2).map(w => (
            <div key={w} className="flex items-center gap-3 rounded-[18px] px-4 py-3" style={BORDER}>
              <Skeleton className="size-7 shrink-0 rounded-[8px]" />
              <div className="flex-1"><Skeleton className={cn('h-4', w)} /></div>
              <Skeleton className="h-4 w-16" />
            </div>
          ))}
        </div>
        <div className="mt-4 flex justify-between"><Skeleton className="h-4 w-32" /><Skeleton className="h-4 w-14" /></div>
        <div className={cn('mt-3 hidden justify-between border-t pt-3 lg:flex', LINE)}>
          <Skeleton className="h-5 w-12" /><Skeleton className="h-6 w-24" />
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-lg flex-col gap-8 lg:order-1 lg:max-w-none">
        <div className="space-y-4">
          <Skeleton className="h-5 w-24" />
          <FieldSkeleton label="w-32" />
          <FieldSkeleton label="w-12" />
          <FieldSkeleton label="w-40" />
        </div>
        <div>
          <Skeleton className="mb-4 h-5 w-32" />
          <PaymentMethodsSkeleton />
        </div>
        <Skeleton className="hidden h-[52px] rounded-full lg:block" />
      </div>
      <BottomBarSkeleton className="lg:hidden" />
    </Busy>
  )
}

/** Contenido del pedido, sin encabezado: estado, QR, productos e información. */
export function OrderBodySkeleton() {
  return (
    <Busy label="Cargando tu pedido" className="mx-auto flex w-full max-w-lg flex-col gap-3 px-4 py-5">
      <div className="flex items-center gap-4 rounded-[18px] p-4" style={BORDER}>
        <Skeleton className="size-11 shrink-0 rounded-full" />
        <div className="flex-1 space-y-2"><Skeleton className="h-4 w-2/5" /><Skeleton className="h-3 w-4/5" /></div>
      </div>
      <div className="flex flex-col items-center gap-5 rounded-[18px] p-6" style={BORDER}>
        <div className="flex w-full flex-col items-center gap-2"><Skeleton className="h-4 w-3/5" /><Skeleton className="h-3 w-4/5" /></div>
        <Skeleton className="size-[228px] rounded-[18px]" />
        <Skeleton className="h-8 w-28 rounded-full" />
      </div>
      <div className="rounded-[18px]" style={BORDER}>
        <Skeleton className="mx-4 mb-2 mt-4 h-3.5 w-20" />
        {NAME_WIDTHS.slice(0, 2).map(w => (
          <div key={w} className="flex items-center gap-3 px-4 py-3">
            <Skeleton className="size-6 shrink-0 rounded-[6px]" />
            <div className="flex-1"><Skeleton className={cn('h-4', w)} /></div>
            <Skeleton className="h-4 w-14" />
          </div>
        ))}
        <div className={cn('flex justify-between border-t px-4 py-3.5', LINE)}><Skeleton className="h-4 w-12" /><Skeleton className="h-5 w-20" /></div>
      </div>
      <div className="rounded-[18px] px-4 pb-2 pt-4" style={BORDER}>
        <Skeleton className="mb-1 h-3.5 w-24" />
        {['w-28', 'w-14', 'w-12', 'w-24'].map((w, i) => (
          <div key={w} className={cn('flex justify-between py-3.5', i > 0 && 'border-t border-gray-100')}>
            <Skeleton className={cn('h-3.5', w)} /><Skeleton className="h-3.5 w-20" />
          </div>
        ))}
      </div>
    </Busy>
  )
}

/** Pantalla de compra completa: encabezado real (el título ya se sabe) y el contenido cargando. */
export function BuyerPageSkeleton({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh" style={{ background: BUYER_COLORS.bg, fontFamily: BUYER_FONT }}>
      <BuyerHeader title={title} />
      {children}
    </div>
  )
}

/** Código QR de retiro. */
export function QrSkeleton() {
  return (
    <Busy label="Cargando tu código QR" className="flex min-h-dvh items-center justify-center p-4">
      <div className="flex w-full max-w-sm flex-col items-center gap-6">
        <Skeleton className="h-7 w-36 rounded-full" />
        <div className="flex w-full flex-col items-center gap-2"><Skeleton className="h-6 w-48" /><Skeleton className="h-4 w-60" /></div>
        <Skeleton className="size-[250px] rounded-3xl" />
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-[46px] w-full rounded-full" />
      </div>
    </Busy>
  )
}

/** Formulario de una columna (arrepentimiento). */
export function BuyerFormSkeleton() {
  return (
    <Busy label="Cargando el formulario" className="mx-auto w-full max-w-lg space-y-5 px-4 py-6">
      <div className="space-y-2.5"><Skeleton className="h-7 w-3/5" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-3/4" /></div>
      <FieldSkeleton label="w-32" />
      <FieldSkeleton label="w-14" />
      <FieldSkeleton label="w-52" />
      <FieldSkeleton label="w-24" />
      <Skeleton className="h-[54px] rounded-full" />
    </Busy>
  )
}

/** Venta de entradas o parking: portada y tarjetas sobre fondo gris. */
export function TicketsStoreSkeleton() {
  return (
    <Busy label="Cargando" className="min-h-dvh" background={TICKET_PAGE_BG}>
      <TopBarSkeleton container="max-w-3xl" />
      <div className="h-[220px] bg-gray-200 sm:h-[280px] md:h-[320px]">
        <div className="mx-auto flex h-full max-w-3xl items-end gap-4 px-4 pb-6 md:gap-5 md:px-6 md:pb-8">
          <Skeleton className="h-[76px] w-[60px] rounded-[14px] bg-gray-300 md:h-[88px] md:w-[72px]" />
          <div className="flex-1 space-y-2.5"><Skeleton className="h-7 w-1/2 bg-gray-300" /><Skeleton className="h-4 w-1/3 bg-gray-300" /></div>
        </div>
      </div>
      <div className="mx-auto max-w-3xl px-4 pb-10 pt-7 md:px-6 md:pt-10">
        <Skeleton className="mb-5 h-6 w-48 bg-gray-200" />
        <div className="flex flex-col gap-3 md:gap-4">
          {NAME_WIDTHS.map(w => (
            <div key={w} className="rounded-[20px] bg-white md:flex md:items-center">
              <div className="flex-1 space-y-2.5 px-5 pb-4 pt-5 md:py-6"><Skeleton className={cn('h-5', w)} /><Skeleton className="h-3.5 w-4/5" /></div>
              <div className="flex items-center justify-between gap-6 px-5 pb-5 pt-3 md:py-6"><Skeleton className="h-6 w-20" /><Skeleton className="h-10 w-28 rounded-full" /></div>
            </div>
          ))}
        </div>
      </div>
    </Busy>
  )
}

/** Contenido del checkout de entradas o parking, sin encabezado. */
export function TicketCheckoutBodySkeleton() {
  const card = 'rounded-[20px] bg-white p-5 md:p-7'
  return (
    <Busy label="Cargando tu compra" className="mx-auto flex max-w-3xl flex-col gap-4 px-4 pb-32 pt-5 md:gap-5 md:px-6 md:pt-8" background={TICKET_PAGE_BG}>
      <div className={card}>
        <Skeleton className="mb-5 h-6 w-28" />
        <Skeleton className="h-4 w-2/5" />
        <Skeleton className="mt-2 h-3.5 w-3/5" />
        <div className={cn('mt-4 flex justify-between border-y py-4', LINE)}><Skeleton className="h-4 w-1/3" /><Skeleton className="h-4 w-16" /></div>
        <div className="ml-auto mt-4 max-w-xs space-y-2.5">
          <div className="flex justify-between"><Skeleton className="h-4 w-16" /><Skeleton className="h-4 w-16" /></div>
          <div className="flex justify-between"><Skeleton className="h-5 w-14" /><Skeleton className="h-5 w-20" /></div>
        </div>
      </div>
      <Skeleton className="h-[62px] rounded-[20px] bg-gray-200" />
      <div className={card}>
        <Skeleton className="mb-5 h-6 w-44" />
        <div className="grid gap-4 md:grid-cols-2">
          <div className="md:col-span-2"><FieldSkeleton label="w-32" /></div>
          <FieldSkeleton label="w-12" />
          <FieldSkeleton label="w-24" />
          <div className="md:col-span-2"><FieldSkeleton label="w-20" /></div>
        </div>
      </div>
      <div className={card}>
        <Skeleton className="mb-5 h-6 w-36" />
        <PaymentMethodsSkeleton count={2} />
      </div>
      <BottomBarSkeleton container="max-w-3xl" />
    </Busy>
  )
}

export function TicketCheckoutSkeleton() {
  return (
    <div className="min-h-dvh" style={{ background: TICKET_PAGE_BG }}>
      <div className="border-b bg-white" style={{ borderColor: BUYER_COLORS.border }}>
        <div className="mx-auto flex h-[60px] max-w-3xl items-center gap-3 px-4 md:px-6">
          <Skeleton className="size-9 rounded-full" /><Skeleton className="h-5 w-28" />
        </div>
      </div>
      <TicketCheckoutBodySkeleton />
    </div>
  )
}

/** Campos de la tarjeta, mientras Mercado Pago arma su formulario. */
export function CardFormSkeleton() {
  return (
    <div className="space-y-4" aria-hidden>
      <FieldSkeleton label="w-32" />
      <div className="grid grid-cols-2 gap-3"><FieldSkeleton label="w-20" /><FieldSkeleton label="w-24" /></div>
      <FieldSkeleton label="w-36" />
      <Skeleton className="h-[52px] rounded-full" />
    </div>
  )
}
