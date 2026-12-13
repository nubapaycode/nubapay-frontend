'use client'

import { ArrowUpRight, Search } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Fragment } from 'react'

import { OPEN_COMMAND_EVENT } from '@/components/organizer/commandEvents'
import { usePublicStoreLinks } from '@/lib/hooks/usePublicStoreLinks'
import { organizerBreadcrumb } from '@/lib/organizerBreadcrumb'

/**
 * Barra superior del panel del evento (solo escritorio): dónde estás a la izquierda, el buscador ⌘K al
 * centro y la tienda pública a la derecha. En celular la navegación sigue en la barra inferior.
 */
export function OrganizerTopBar({
  basePath,
  eventSlug,
  modules,
}: {
  basePath: string
  eventSlug: string
  modules?: readonly string[] | null
}) {
  const { storeUrl } = usePublicStoreLinks(eventSlug, modules)
  const pathname = usePathname() ?? ''
  const crumbs = organizerBreadcrumb(pathname, basePath)

  return (
    <header className="hidden h-[60px] shrink-0 grid-cols-[minmax(7rem,1fr)_minmax(0,420px)_auto] lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)_minmax(0,1fr)] items-center gap-4 border-b border-line bg-white pl-[35px] pr-6 md:grid lg:pr-8">
      <nav aria-label="Ubicación" className="min-w-0">
        <ol className="flex min-w-0 items-center gap-1.5 text-[13px]">
          {crumbs.map((c, i) => {
            const last = i === crumbs.length - 1
            return (
              <Fragment key={`${c.label}-${i}`}>
                {i > 0 && (
                  <li aria-hidden className="text-gray-300">
                    /
                  </li>
                )}
                <li className={last ? 'min-w-0 truncate' : 'shrink-0 whitespace-nowrap'}>
                  {last ? (
                    <span aria-current="page" className="font-medium text-gray-900">
                      {c.label}
                    </span>
                  ) : c.href ? (
                    <Link href={c.href} className="text-gray-500 transition-colors hover:text-gray-900">
                      {c.label}
                    </Link>
                  ) : (
                    <span className="text-gray-500">{c.label}</span>
                  )}
                </li>
              </Fragment>
            )
          })}
        </ol>
      </nav>
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event(OPEN_COMMAND_EVENT))}
        className="flex h-9 w-full items-center gap-2 rounded-[10px] bg-[#f4f4f1] px-3 text-left text-[13px] text-gray-500 transition-colors hover:bg-surface-active hover:text-gray-700 focus-visible:outline-2 focus-visible:outline-gray-900"
      >
        <Search size={15} strokeWidth={1.75} aria-hidden />
        <span className="flex-1 truncate">Buscar pedido, cliente o herramienta</span>
        <kbd className="hidden shrink-0 rounded-md bg-[#ebebe6] px-1.5 py-0.5 font-sans text-[11px] font-medium text-gray-500 lg:inline">⌘K</kbd>
      </button>
      <div className="flex justify-end">
        {storeUrl && (
          <a
            href={storeUrl}
            target="_blank"
            rel="noopener"
            title={storeUrl}
            className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-[10px] px-2.5 lg:px-3 text-[13px] font-medium text-gray-700 transition-colors hover:bg-gray-50 hover:text-gray-900"
          >
            Ver tienda
            <ArrowUpRight size={14} strokeWidth={1.75} className="text-gray-400" aria-hidden />
          </a>
        )}
      </div>
    </header>
  )
}
