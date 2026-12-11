'use client'

import Link from 'next/link'
import {
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Car,
  CreditCard,
  Package,
  Rocket,
  Search,
  Settings,
  Smartphone,
  Users,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'

import { DOC_ARTICLES, DOC_GROUPS, type DocArticle, type DocGroupKey } from '@/lib/docs/organizerDocs'
import { cn } from '@/lib/utils'

const ACCENT = 'var(--organizer-accent, #C6FF00)'

const DOC_STYLES = `
@keyframes doc-fade-in { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
@keyframes doc-spot-ping { 0% { transform: scale(1); opacity: .55; } 80%, 100% { transform: scale(2.6); opacity: 0; } }
.doc-fade-in { animation: doc-fade-in 220ms cubic-bezier(.2,.7,.2,1) backwards; }
.doc-spot-ping { animation: doc-spot-ping 1.6s cubic-bezier(0,0,.2,1) infinite; }
@media (prefers-reduced-motion: reduce) {
  .doc-fade-in, .doc-spot-ping { animation: none; }
  .doc-spot-ping { opacity: 0; }
}
`

/** Ícono de cada sección, los mismos que usa la barra lateral del panel. */
export const DOC_GROUP_ICONS: Record<DocGroupKey, LucideIcon> = {
  inicio: Rocket,
  operacion: Zap,
  parking: Car,
  catalogo: Package,
  clientes: Users,
  cobros: CreditCard,
  ajustes: Settings,
  comprador: Smartphone,
}

function normalize(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

/** Texto en el que busca el filtro: título, resumen y pasos. */
function haystack(a: DocArticle) {
  return normalize([a.title, a.summary, a.location ?? '', ...a.steps.map(s => `${s.title} ${s.body}`), ...(a.notes ?? [])].join(' '))
}

/** Ruta de una guía. Con `eventId`, la conserva como `?evento=` para volver al panel y abrir cada herramienta. */
export function docsHref(slug?: string, eventId?: string) {
  const path = slug ? `/documentacion/${slug}` : '/documentacion'
  return eventId ? `${path}?evento=${encodeURIComponent(eventId)}` : path
}

function panelHref(eventId?: string) {
  return eventId ? `/eventos/${encodeURIComponent(eventId)}/resumen` : '/eventos'
}

function SidebarNav({ eventId, activeSlug, query }: { eventId?: string; activeSlug?: string; query: string }) {
  const q = normalize(query.trim())
  const index = useMemo(() => DOC_ARTICLES.map(a => ({ a, text: haystack(a) })), [])
  const visible = q ? index.filter(x => x.text.includes(q)).map(x => x.a) : DOC_ARTICLES

  if (visible.length === 0) {
    return <p className="px-3 py-2 text-[12.5px] text-gray-400">Ninguna guía coincide con “{query}”.</p>
  }
  return (
    <>
      {DOC_GROUPS.map(g => {
        const items = visible.filter(a => a.group === g.key)
        if (items.length === 0) return null
        const Icon = DOC_GROUP_ICONS[g.key]
        return (
          <div key={g.key} className="mb-3">
            <p className="flex items-center gap-2 px-3 pb-1 pt-2 text-[12px] text-gray-400">
              <Icon size={13} strokeWidth={1.75} aria-hidden />
              {g.label}
            </p>
            <ul>
              {items.map(a => {
                const active = a.slug === activeSlug
                return (
                  <li key={a.slug}>
                    <Link
                      href={docsHref(a.slug, eventId)}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'relative flex h-8 items-center rounded-lg pl-[33px] pr-3 text-[13.5px] transition-colors',
                        active ? 'bg-gray-100 font-medium text-gray-900' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900',
                      )}
                    >
                      {active ? (
                        <span className="absolute left-[15px] top-1/2 size-1.5 -translate-y-1/2 rounded-full" style={{ backgroundColor: ACCENT }} aria-hidden />
                      ) : null}
                      <span className="truncate">{a.title}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </>
  )
}

/**
 * Lista con scroll sin barra visible: cuando hay más guías arriba o abajo aparece
 * un degradé con blur leve y un botón “Ver más” que desplaza la lista.
 */
function ScrollFade({ children, label, resetKey }: { children: React.ReactNode; label: string; resetKey?: string }) {
  const ref = useRef<HTMLElement>(null)
  const [edges, setEdges] = useState({ top: false, bottom: false })

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => {
      const top = el.scrollTop > 4
      const bottom = el.scrollTop + el.clientHeight < el.scrollHeight - 4
      setEdges(prev => (prev.top === top && prev.bottom === bottom ? prev : { top, bottom }))
    }
    update()
    el.addEventListener('scroll', update, { passive: true })
    const ro = new ResizeObserver(update)
    ro.observe(el)
    if (el.firstElementChild) ro.observe(el.firstElementChild)
    return () => {
      el.removeEventListener('scroll', update)
      ro.disconnect()
    }
  }, [resetKey])

  const scrollBy = (dir: 1 | -1) => ref.current?.scrollBy({ top: dir * Math.round(ref.current.clientHeight * 0.6), behavior: 'smooth' })

  const fade = 'pointer-events-none absolute inset-x-0 z-10 flex h-14 justify-center transition-opacity duration-200'
  const pill =
    'pointer-events-auto inline-flex h-6 items-center gap-1 rounded-full border border-gray-200 bg-white px-2.5 text-[11.5px] text-gray-600 shadow-[0_2px_8px_-2px_rgba(15,23,42,0.18)] transition-colors hover:border-gray-300 hover:text-gray-900'

  return (
    <div className="relative min-h-0 flex-1">
      <div
        className={cn(fade, 'top-0 items-start pt-1.5 backdrop-blur-[2px] [mask-image:linear-gradient(to_bottom,black_45%,transparent)]', edges.top ? 'opacity-100' : 'opacity-0')}
        style={{ background: 'linear-gradient(to bottom, rgba(255,255,255,0.95), rgba(255,255,255,0))' }}
        aria-hidden={!edges.top}
      >
        <button type="button" tabIndex={edges.top ? 0 : -1} onClick={() => scrollBy(-1)} className={pill}>
          <ChevronUp size={12} aria-hidden />
          Ver más
        </button>
      </div>
      <nav ref={ref} aria-label={label} className="h-full overflow-y-auto px-3 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div>{children}</div>
      </nav>
      <div
        className={cn(fade, 'bottom-0 items-end pb-1.5 backdrop-blur-[2px] [mask-image:linear-gradient(to_top,black_45%,transparent)]', edges.bottom ? 'opacity-100' : 'opacity-0')}
        style={{ background: 'linear-gradient(to top, rgba(255,255,255,0.95), rgba(255,255,255,0))' }}
        aria-hidden={!edges.bottom}
      >
        <button type="button" tabIndex={edges.bottom ? 0 : -1} onClick={() => scrollBy(1)} className={pill}>
          Ver más
          <ChevronDown size={12} aria-hidden />
        </button>
      </div>
    </div>
  )
}

/**
 * Armazón de la documentación, con la misma forma que el panel: barra lateral blanca
 * por secciones, barra superior con la ruta y el contenido al lado. En celular las
 * guías quedan en una fila deslizable.
 */
export function DocsShell({
  eventId,
  activeSlug,
  crumbs,
  children,
}: {
  eventId?: string
  activeSlug?: string
  /** Ruta que se muestra en la barra superior, después de “Documentación”. */
  crumbs?: string[]
  children: React.ReactNode
}) {
  const [query, setQuery] = useState('')
  const chipsRef = useRef<HTMLElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  // En celular, la fila de guías arranca mostrando la guía abierta.
  useEffect(() => {
    const el = chipsRef.current?.querySelector<HTMLElement>('[aria-current="page"]')
    if (!el || !chipsRef.current) return
    chipsRef.current.scrollLeft = el.offsetLeft - 16
  }, [activeSlug])

  // "/" enfoca el buscador de guías, como en el panel.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey) return
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      e.preventDefault()
      searchRef.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="min-h-screen bg-white">
      <style>{DOC_STYLES}</style>

      {/* Barra lateral (escritorio) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col border-r border-gray-200 bg-white lg:flex">
        <div className="flex h-[60px] shrink-0 items-center gap-2.5 px-5">
          <Link href={docsHref(undefined, eventId)} className="flex items-center gap-2.5" aria-label="Documentación de Nubapay">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-nubapay.svg" alt="nubapay" width={75} height={26} className="h-[21px] w-auto" />
          </Link>
          <span className="rounded-md bg-gray-100 px-1.5 py-0.5 text-[11px] text-gray-500">Docs</span>
        </div>

        <div className="px-3 pb-2">
          <label className="relative block">
            <span className="sr-only">Buscar en la documentación</span>
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Buscar en las guías"
              className="h-9 w-full rounded-lg border border-gray-200 bg-gray-50 pl-8 pr-8 text-[13px] text-gray-900 placeholder:text-gray-400 focus:border-gray-300 focus:bg-white focus:outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2 top-1/2 flex size-5 -translate-y-1/2 items-center justify-center rounded text-gray-400 hover:text-gray-700"
                aria-label="Borrar búsqueda"
              >
                <X size={12} aria-hidden />
              </button>
            ) : (
              <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded border border-gray-200 bg-white px-1.5 text-[11px] text-gray-400">/</kbd>
            )}
          </label>
        </div>

        <ScrollFade label="Guías de la documentación" resetKey={query}>
          <Link
            href={docsHref(undefined, eventId)}
            aria-current={!activeSlug ? 'page' : undefined}
            className={cn(
              'mb-1 flex h-9 items-center gap-2.5 rounded-lg px-3 text-[13.5px] transition-colors',
              !activeSlug ? 'bg-gray-100 font-medium text-gray-900' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900',
            )}
          >
            <BookOpen size={15} strokeWidth={1.75} aria-hidden />
            Inicio
          </Link>
          <SidebarNav eventId={eventId} activeSlug={activeSlug} query={query} />
        </ScrollFade>

        <div className="shrink-0 border-t border-gray-100 p-3">
          <Link
            href={panelHref(eventId)}
            className="flex items-center justify-between rounded-xl border border-gray-200 px-3 py-2.5 text-[13px] text-gray-700 transition-colors hover:border-gray-300 hover:text-gray-900"
          >
            {eventId ? 'Volver al panel' : 'Ir al panel'}
            <ArrowUpRight size={14} className="text-gray-400" aria-hidden />
          </Link>
        </div>
      </aside>

      <div className="lg:pl-[264px]">
        {/* Barra superior */}
        <header className="sticky top-0 z-20 border-b border-gray-200 bg-white/90 backdrop-blur">
          <div className="flex h-[60px] items-center gap-3 px-4 md:px-8">
            <Link href={docsHref(undefined, eventId)} className="flex items-center lg:hidden" aria-label="Documentación de Nubapay">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo-nubapay.svg" alt="nubapay" width={75} height={26} className="h-[20px] w-auto" />
            </Link>
            <nav aria-label="Ruta" className="hidden min-w-0 items-center gap-1.5 text-[13.5px] lg:flex">
              <Link href={docsHref(undefined, eventId)} className={cn(crumbs?.length ? 'text-gray-500 hover:text-gray-900' : 'text-gray-900')}>
                Documentación
              </Link>
              {crumbs?.map((c, i) => (
                <span key={c} className="flex min-w-0 items-center gap-1.5">
                  <span className="text-gray-300" aria-hidden>/</span>
                  <span className={cn('truncate', i === crumbs.length - 1 ? 'text-gray-900' : 'text-gray-500')}>{c}</span>
                </span>
              ))}
            </nav>
            <Link
              href={panelHref(eventId)}
              className="ml-auto inline-flex items-center gap-1 text-[13.5px] text-gray-700 transition-colors hover:text-gray-900"
            >
              {eventId ? 'Volver al panel' : 'Ir al panel'}
              <ArrowUpRight size={14} className="text-gray-400" aria-hidden />
            </Link>
          </div>

          {/* Celular: todas las guías en una fila deslizable */}
          <nav
            ref={chipsRef}
            className="flex gap-1.5 overflow-x-auto px-4 pb-3 lg:hidden [scrollbar-width:none]"
            aria-label="Guías de la documentación"
          >
            <Link
              href={docsHref(undefined, eventId)}
              aria-current={!activeSlug ? 'page' : undefined}
              className={cn(
                'shrink-0 rounded-lg border px-3 py-1.5 text-[12.5px] transition-colors',
                !activeSlug ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 bg-white text-gray-600',
              )}
            >
              Inicio
            </Link>
            {DOC_ARTICLES.map(a => (
              <Link
                key={a.slug}
                href={docsHref(a.slug, eventId)}
                aria-current={a.slug === activeSlug ? 'page' : undefined}
                className={cn(
                  'shrink-0 rounded-lg border px-3 py-1.5 text-[12.5px] transition-colors',
                  a.slug === activeSlug ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 bg-white text-gray-600',
                )}
              >
                {a.title}
              </Link>
            ))}
          </nav>
        </header>

        <main className="mx-auto w-full max-w-[1120px] px-4 pb-20 pt-8 md:px-8 md:pt-10">{children}</main>
      </div>
    </div>
  )
}
