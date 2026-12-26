'use client'

import { ChevronDown, Search } from 'lucide-react'
import { buyBlockedMessage } from '@/lib/buyerAvailability'
import type { ReactNode } from 'react'
import { useLayoutEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { parkingPath, regretPath, ticketsPath } from '@/lib/buyerRoutes'
import { BUYER_COLORS, BUYER_FONT } from '@/lib/buyerUi'
import { groupProductsByCategory } from '@/lib/catalogGrouping'
import { useCart } from '@/lib/hooks/useCart'
import { CategoryFilter } from './CategoryFilter'
import { CategoryShortcuts } from './CategoryShortcuts'
import { CategorySheet } from './CategorySheet'
import { SortIcon, SortSheet, type SortOrder } from './SortSheet'
import { CatalogTopBar } from './CatalogTopBar'
import { CatalogSection } from './CatalogSection'
import { CatalogBlockSection } from './CatalogBlockSection'
import { ProductCard } from './ProductCard'
import { ComboCard } from './ComboCard'
import { FloatingCart } from './FloatingCart'
import { FloatingOrders } from './FloatingOrders'
import type { Event } from '@/types'

interface CatalogViewProps {
  event: Event
  /** Presente cuando el comprador entró por `/catalogo/:slug` (evita navegar a URLs con UUID). */
  catalogSlug?: string
}

function sortItems<T extends { price: number; available?: boolean }>(items: T[], order: SortOrder): T[] {
  const sorted = order === 'default' ? [...items] : [...items].sort((a, b) => order === 'asc' ? a.price - b.price : b.price - a.price)
  return sorted.sort((a, b) => {
    const aAvail = a.available !== false ? 0 : 1
    const bAvail = b.available !== false ? 0 : 1
    return aAvail - bAvail
  })
}

function EmptyState({ title, subtitle, icon }: { title: string; subtitle: string; icon: ReactNode }) {
  return (
    <div className="flex flex-col items-center py-16 px-4 text-center">
      <div
        className="mb-4 flex h-[72px] w-[72px] items-center justify-center rounded-[24px]"
        style={{ background: BUYER_COLORS.subtleFill }}
      >
        {icon}
      </div>
      <p className="mb-1 text-[17px] font-medium tracking-tight text-[#0A0A0F]" style={{ letterSpacing: '-0.02em' }}>
        {title}
      </p>
      <p className="max-w-full break-words text-sm" style={{ color: BUYER_COLORS.mutedText }}>
        {subtitle}
      </p>
    </div>
  )
}

/**
 * La categoría elegida vive en la URL (`?categoria=Bebidas`, `?categoria=todo` para "ver todos"), así:
 * - elegir una categoría en la presentación agrega una entrada al historial y el "atrás" del navegador vuelve
 *   a la presentación en lugar de salir del catálogo;
 * - al volver del detalle de un producto (`router.back()`) se restaura la misma categoría.
 * Sin parámetro se muestra la presentación de categorías (si el evento la tiene activada).
 */
const CATEGORY_PARAM = 'categoria'
const ALL_PARAM_VALUE = 'todo'

function categoryFromUrl(): string | null {
  if (typeof window === 'undefined') return null
  return new URLSearchParams(window.location.search).get(CATEGORY_PARAM)
}

function urlWithCategory(category: string | null): string {
  const url = new URL(window.location.href)
  if (category === null) url.searchParams.delete(CATEGORY_PARAM)
  else url.searchParams.set(CATEGORY_PARAM, category === 'all' ? ALL_PARAM_VALUE : category)
  return `${url.pathname}${url.search}${url.hash}`
}

export function CatalogView({ event, catalogSlug }: CatalogViewProps) {
  const [activeCategory, setActiveCategory] = useState('all')
  const [sortOrder, setSortOrder] = useState<SortOrder>('default')
  const [sheetOpen, setSheetOpen] = useState(false)
  const [sortSheetOpen, setSortSheetOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const hasGate = event.showCategoryShortcuts && event.categories.length > 0
  const hasTickets = event.tickets.length > 0
  const hasParking = (event.parking?.length ?? 0) > 0
  const hasTopBar = hasGate || hasTickets || hasParking
  const [gateOpen, setGateOpen] = useState(hasGate)
  /** Esta vista agregó la entrada del historial de la categoría actual: "Categorías" puede volver con back(). */
  const pushedRef = useRef(false)
  const listTopRef = useRef<HTMLDivElement>(null)

  /** Si el listado ya está scrolleado, vuelve a su comienzo: al filtrar, los resultados quedaban fuera de vista. */
  const scrollToListTop = () => {
    const el = listTopRef.current
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView?.({ block: 'start' })
  }

  const { items, addItem, updateQuantity, total, count } = useCart()
  const paymentsEnabled = event.paymentsEnabled
  const purchaseClosed = event.purchaseClosed ?? false
  const handleAdd = paymentsEnabled ? addItem : () => {}

  const slug = catalogSlug ?? event.id

  const heroSrc = event.coverImageUrl && event.coverImageUrl.trim() !== '' ? event.coverImageUrl : '/images/Frame.jpg'
  const heroRemote = heroSrc.startsWith('http')

  const categories = [...new Set(event.products.map(p => p.category))]
  const promoProducts = event.products.filter(p => p.promoLabel?.trim())

  const counts: Record<string, number> = {
    all: event.products.length + event.combos.length,
    descuentos: promoProducts.length,
    combos: event.combos.length,
    ...Object.fromEntries(categories.map(c => [c, event.products.filter(p => p.category === c).length])),
  }

  const q = searchQuery.trim().toLowerCase()
  const matchesQuery = (name: string) => !q || name.toLowerCase().includes(q)

  const baseFilteredProducts = (activeCategory === 'all' || activeCategory === 'descuentos'
    ? event.products.filter(p => !p.promoLabel?.trim())
    : event.products.filter(p => p.category === activeCategory && !p.promoLabel?.trim())
  ).filter(p => matchesQuery(p.name))

  const filteredProducts = sortItems(baseFilteredProducts, sortOrder)

  const filteredProductGroups = groupProductsByCategory(baseFilteredProducts).map(group => ({
    category: group.category,
    items: sortItems(group.items, sortOrder),
  }))

  const filteredPromos = sortItems(
    (activeCategory === 'all' || activeCategory === 'descuentos'
      ? promoProducts
      : promoProducts.filter(p => p.category === activeCategory)
    ).filter(p => matchesQuery(p.name)),
    sortOrder,
  )

  const filteredCombos = sortItems(event.combos.filter(c => matchesQuery(c.name)), sortOrder)

  /** Hay algo para mostrar con la categoría y la búsqueda actuales. */
  const hasResults =
    (activeCategory !== 'combos' && filteredPromos.length > 0) ||
    ((activeCategory === 'all' || activeCategory === 'combos') && filteredCombos.length > 0) ||
    (activeCategory !== 'combos' && activeCategory !== 'descuentos' && filteredProducts.length > 0)

  const hasActiveFilters = activeCategory !== 'all' || sortOrder !== 'default' || q !== ''

  const clearFilters = () => {
    changeCategory('all')
    setSortOrder('default')
    setSearchQuery('')
  }

  // Sincroniza con la URL al montar (en el servidor no hay `window`, por eso no va en el estado inicial) y
  // cada vez que el comprador usa atrás / adelante.
  useLayoutEffect(() => {
    if (!hasGate) return
    const valid = new Set(['all', 'descuentos', 'combos', ...categories])
    const sync = () => {
      const fromUrl = categoryFromUrl()
      if (fromUrl === null) {
        pushedRef.current = false
        setGateOpen(true)
        setActiveCategory('all')
        setSearchQuery('')
        return
      }
      const cat = fromUrl === ALL_PARAM_VALUE ? 'all' : fromUrl
      setGateOpen(false)
      setActiveCategory(valid.has(cat) ? cat : 'all')
    }
    sync()
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasGate, event.id])

  /** Desde la presentación: entra al listado con una entrada nueva en el historial. */
  const enterCatalog = (category: string) => {
    setActiveCategory(category)
    setGateOpen(false)
    scrollToListTop()
    window.history.pushState(null, '', urlWithCategory(category))
    pushedRef.current = true
  }

  /** Cambiar de categoría dentro del listado no agrega entradas: solo deja la URL al día. */
  const changeCategory = (category: string) => {
    setActiveCategory(category)
    scrollToListTop()
    if (hasGate) window.history.replaceState(null, '', urlWithCategory(category))
  }

  /** Vuelve a la presentación de categorías (igual que el "atrás" si veníamos de ahí). */
  const backToCategories = () => {
    if (pushedRef.current) {
      window.history.back()
      return
    }
    window.history.replaceState(null, '', urlWithCategory(null))
    setGateOpen(true)
    setActiveCategory('all')
    setSearchQuery('')
  }

  const getQuantity = (id: string) => items.find(i => i.productId === id)?.quantity ?? 0

  const stroke = BUYER_COLORS.iconMuted

  return (
    <div style={{ minHeight: '100svh', background: BUYER_COLORS.bg, fontFamily: BUYER_FONT }}>
      {hasTopBar && (
        <CatalogTopBar
          eventName={event.name}
          onBack={hasGate && !gateOpen ? backToCategories : undefined}
          ticketsHref={hasTickets ? ticketsPath(slug) : undefined}
          parkingHref={hasParking ? parkingPath(slug) : undefined}
        />
      )}

      {/* Hero */}
      <div className="relative h-[200px] overflow-hidden sm:h-[clamp(200px,45svh,380px)]">
        <Image
          src={heroSrc}
          alt={event.name}
          fill
          className="object-cover object-center"
          sizes="100vw"
          priority
          unoptimized={heroRemote}
        />
        {/* Oscurece sobre todo abajo: el nombre se lee aunque la portada tenga texto, sin apagar la imagen. */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/50 to-black/15" />
        <div className="relative mx-auto flex h-full max-w-5xl flex-col justify-end px-4 pb-5 pt-4 md:px-6 md:pb-8">
          <h1
            className="line-clamp-2 break-words text-[26px] font-medium leading-tight text-white md:text-4xl"
            style={{ letterSpacing: '-0.03em' }}
          >
            {event.name}
          </h1>
          {(event.venue?.trim() || event.description?.trim()) && (
            <p className="mt-1 line-clamp-1 text-sm md:line-clamp-2" style={{ color: 'rgba(255,255,255,0.85)' }}>
              {event.venue?.trim() || event.description?.trim()}
            </p>
          )}
        </div>
      </div>

      <div ref={listTopRef} aria-hidden />

      {gateOpen ? (
        <CategoryShortcuts
          categories={event.categories}
          onSelect={enterCatalog}
          onViewAll={() => enterCatalog('all')}
        />
      ) : (
      <>
      {/* Barra de filtros sticky */}
      <div
        className="sticky top-0 z-20 bg-white"
        style={{ borderBottom: `1px solid ${BUYER_COLORS.border}` }}
      >
        <div className="mx-auto max-w-5xl px-4 md:px-6">

          {/* Mobile: búsqueda arriba y filtros abajo. Desde md, todo en una fila. */}
          <div className="flex flex-col gap-2 py-3 md:flex-row md:items-center">
            <div className="relative min-w-0 md:min-w-[240px] md:flex-1">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" style={{ color: BUYER_COLORS.iconMuted }}>
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
                  <circle cx="6" cy="6" r="4.5" stroke="currentColor" strokeWidth="1.4" />
                  <path d="M10 10l2.5 2.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                </svg>
              </span>
              <input
                type="text"
                inputMode="search"
                enterKeyHint="search"
                aria-label="Buscar productos"
                placeholder="Buscar productos…"
                value={searchQuery}
                onChange={e => { setSearchQuery(e.target.value); scrollToListTop() }}
                // 16px en mobile: con menos, iOS hace zoom al enfocar el campo.
                className="h-11 w-full rounded-full pr-11 text-base outline-none transition-colors placeholder:text-[#6B6B78] focus-visible:ring-2 focus-visible:ring-black/15 md:text-sm"
                style={{
                  paddingLeft: '36px',
                  background: BUYER_COLORS.subtleFill,
                  border: `1px solid ${searchQuery ? BUYER_COLORS.text : BUYER_COLORS.border}`,
                  color: BUYER_COLORS.text,
                }}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center"
                  style={{ color: BUYER_COLORS.mutedText }}
                  aria-label="Limpiar búsqueda"
                >
                  <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
                    <path d="M2 2l9 9M11 2l-9 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  </svg>
                </button>
              )}
            </div>
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
              {/* Botón categorías */}
              <CategoryFilter
                active={activeCategory}
                onOpen={() => setSheetOpen(true)}
              />

              {/* Botón sort */}
              <button
                type="button"
                onClick={() => setSortSheetOpen(true)}
                aria-haspopup="dialog"
                aria-label={`Ordenar por precio${sortOrder === 'asc' ? ': menor primero' : sortOrder === 'desc' ? ': mayor primero' : ''}`}
                className="flex h-11 flex-shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors sm:px-4"
                style={
                  sortOrder !== 'default'
                    ? { background: BUYER_COLORS.accent, color: BUYER_COLORS.accentText, border: '1px solid transparent' }
                    : {
                        background: BUYER_COLORS.chipInactiveBg,
                        border: `1px solid ${BUYER_COLORS.chipInactiveBorder}`,
                        color: BUYER_COLORS.text,
                      }
                }
              >
                <SortIcon order={sortOrder} />
                Precio
                {/* Con "Limpiar" a la vista, en pantallas chicas le deja el lugar al nombre de la categoría. */}
                <ChevronDown size={14} className={hasActiveFilters ? 'hidden sm:block' : undefined} aria-hidden />
              </button>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  aria-label="Limpiar filtros"
                  className="h-11 flex-shrink-0 rounded-full px-3 text-sm font-medium transition-colors active:bg-black/5 sm:px-4"
                  style={{ border: `1px solid ${BUYER_COLORS.chipInactiveBorder}`, color: BUYER_COLORS.text }}
                >
                  Limpiar
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Aviso: compra inhabilitada desde el panel de admin o cerrada por el organizador */}
      {!paymentsEnabled && (
        <div className="mx-auto max-w-5xl px-4 pt-4 md:px-6">
          <div
            className="rounded-[14px] px-4 py-3 text-center text-[13px] font-medium"
            style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', color: '#DC2626' }}
          >
            {buyBlockedMessage(purchaseClosed, 'addOrPay')}
          </div>
        </div>
      )}

      {/* Productos. El padding de abajo deja lugar a la barra del carrito y al botón "Mis pedidos" (fijos). */}
      <div className="mx-auto max-w-5xl px-4 pb-40 pt-5 md:px-6">
        {!q && hasTickets && (
          <a
            href={ticketsPath(slug)}
            className="mb-6 flex items-center justify-between gap-4 rounded-[20px] border bg-white px-5 py-4 transition-opacity active:opacity-75"
            style={{ borderColor: BUYER_COLORS.border, color: BUYER_COLORS.text }}
          >
            <span className="min-w-0">
              <span className="block text-[15px] font-medium tracking-tight">Tickets</span>
              <span className="block text-[13px]" style={{ color: '#6B6B78' }}>
                Comprá tus entradas
              </span>
            </span>
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden className="flex-shrink-0">
              <path d="M7.5 4.5 13 10l-5.5 5.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </a>
        )}

        {!q && hasParking && (
          <a
            href={parkingPath(slug)}
            className="mb-6 flex items-center justify-between gap-4 rounded-[20px] border bg-white px-5 py-4 transition-opacity active:opacity-75"
            style={{ borderColor: BUYER_COLORS.border, color: BUYER_COLORS.text }}
          >
            <span className="min-w-0">
              <span className="block text-[15px] font-medium tracking-tight">Parking</span>
              <span className="block text-[13px]" style={{ color: '#6B6B78' }}>
                Reservá tu lugar de estacionamiento
              </span>
            </span>
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden className="flex-shrink-0">
              <path d="M7.5 4.5 13 10l-5.5 5.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </a>
        )}

        {/* Los destacados son de la vista general: con una categoría o una búsqueda tapaban los resultados. */}
        {activeCategory === 'all' && !q && event.blocks.map(block => (
          <CatalogBlockSection
            key={block.id}
            block={block}
            catalogSlug={slug}
            getQuantity={getQuantity}
            onAdd={handleAdd}
            onUpdateQuantity={updateQuantity}
            cartDisabled={!paymentsEnabled}
          />
        ))}

        {activeCategory !== 'combos' && filteredPromos.length > 0 && (
          <CatalogSection title="Descuentos">
            {filteredPromos.map(product => (
              <ProductCard
                key={product.id}
                product={product}
                quantity={getQuantity(product.id)}
                catalogSlug={slug}
                onAdd={handleAdd}
                onUpdateQuantity={updateQuantity}
                cartDisabled={!paymentsEnabled}
              />
            ))}
          </CatalogSection>
        )}

        {(activeCategory === 'all' || activeCategory === 'combos') && filteredCombos.length > 0 && (
          <CatalogSection title="Combos">
            {filteredCombos.map(combo => (
              <ComboCard
                key={combo.id}
                combo={combo}
                quantity={getQuantity(combo.id)}
                catalogSlug={slug}
                onAdd={handleAdd}
                onUpdateQuantity={updateQuantity}
                cartDisabled={!paymentsEnabled}
              />
            ))}
          </CatalogSection>
        )}

        {activeCategory !== 'combos' && activeCategory !== 'descuentos' && filteredProductGroups.map(group => (
          <CatalogSection key={group.category} title={group.category}>
            {group.items.map(product => (
              <ProductCard
                key={product.id}
                product={product}
                quantity={getQuantity(product.id)}
                catalogSlug={slug}
                onAdd={handleAdd}
                onUpdateQuantity={updateQuantity}
                cartDisabled={!paymentsEnabled}
              />
            ))}
          </CatalogSection>
        ))}

        {q && !hasResults && (
          <EmptyState
            title="Sin resultados"
            subtitle={`No encontramos nada para “${searchQuery.trim()}”`}
            icon={<Search size={30} color={stroke} aria-hidden />}
          />
        )}

        {!q && activeCategory !== 'combos' && activeCategory !== 'all' && filteredProducts.length === 0 && filteredPromos.length === 0 && (
          <EmptyState
            title="Sin productos en esta categoría"
            subtitle="Probá con otra categoría"
            icon={
              <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden>
                <circle cx="14" cy="14" r="7" stroke={stroke} strokeWidth="1.75" />
                <path d="M19 19l7 7" stroke={stroke} strokeWidth="1.75" strokeLinecap="round" />
              </svg>
            }
          />
        )}

        {!q && activeCategory === 'combos' && filteredCombos.length === 0 && (
          <EmptyState
            title="Sin combos disponibles"
            subtitle="Este evento todavía no tiene combos"
            icon={
              <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden>
                <rect x="5" y="5" width="10" height="10" rx="2" stroke={stroke} strokeWidth="1.75" />
                <rect x="17" y="5" width="10" height="10" rx="2" stroke={stroke} strokeWidth="1.75" />
                <rect x="5" y="17" width="10" height="10" rx="2" stroke={stroke} strokeWidth="1.75" />
                <rect x="17" y="17" width="10" height="10" rx="2" stroke={stroke} strokeWidth="1.75" />
              </svg>
            }
          />
        )}

        {!q && activeCategory === 'all' && !hasResults && (
          <EmptyState
            title="Sin productos disponibles"
            subtitle="El organizador todavía no cargó productos"
            icon={
              <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden>
                <path
                  d="M16 4L6 9v12l10 5 10-5V9L16 4z"
                  stroke={stroke}
                  strokeWidth="1.75"
                  strokeLinejoin="round"
                />
                <path d="M6 9l10 5 10-5" stroke={stroke} strokeWidth="1.75" strokeLinejoin="round" />
              </svg>
            }
          />
        )}

        {/* Arrepentimiento de compra: al final de la página, discreto y siempre a mano. */}
        <div
          className="mt-10 flex flex-col items-center gap-2 pt-6 text-center"
          style={{ borderTop: `1px solid ${BUYER_COLORS.border}` }}
        >
          <p className="text-[13px]" style={{ color: BUYER_COLORS.mutedText }}>
            ¿Te arrepentiste de tu compra?
          </p>
          <a
            href={regretPath(slug)}
            className="inline-flex items-center gap-1.5 rounded-full h-11 px-4 text-[13px] font-medium transition-colors active:opacity-70"
            style={{
              background: BUYER_COLORS.chipInactiveBg,
              border: `1px solid ${BUYER_COLORS.chipInactiveBorder}`,
              color: BUYER_COLORS.text,
            }}
          >
            <svg width="13" height="13" viewBox="0 0 13 13" fill="none" aria-hidden>
              <path d="M4.5 2.5L2 5l2.5 2.5M2 5h5.5a3 3 0 010 6H5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Botón de arrepentimiento
          </a>
        </div>
      </div>
      </>
      )}

      <FloatingCart count={count} total={total} eventId={event.id} catalogSlug={catalogSlug} />
      <FloatingOrders eventId={event.id} catalogSlug={catalogSlug} aboveCart={count > 0} />

      <CategorySheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        categories={categories}
        active={activeCategory}
        onChange={changeCategory}
        counts={counts}
      />
      <SortSheet
        open={sortSheetOpen}
        onClose={() => setSortSheetOpen(false)}
        active={sortOrder}
        onChange={order => { setSortOrder(order); scrollToListTop() }}
      />
    </div>
  )
}
