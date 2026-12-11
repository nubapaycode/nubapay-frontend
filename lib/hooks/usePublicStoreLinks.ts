'use client'

import { parkingPath, ticketsPath } from '@/lib/buyerRoutes'
import { usePublicOrigin } from '@/lib/hooks/usePublicOrigin'
import { hasModule } from '@/lib/modules'
import { catalogPublicPath } from '@/lib/siteOrigin'

/** Links públicos del evento; cada uno solo existe si su módulo está habilitado. */
export function usePublicStoreLinks(eventSlug: string, modules?: readonly string[] | null) {
  const publicOrigin = usePublicOrigin()
  const slug = eventSlug.trim()
  const catalogUrl = slug && publicOrigin && hasModule(modules, 'catalogo') ? `${publicOrigin}${catalogPublicPath(slug)}` : ''
  const ticketsUrl = slug && publicOrigin && hasModule(modules, 'tickets') ? `${publicOrigin}${ticketsPath(slug)}` : ''
  const parkingUrl = slug && publicOrigin && hasModule(modules, 'parking') ? `${publicOrigin}${parkingPath(slug)}` : ''
  /** "Ver tienda" abre el primer módulo habilitado. */
  const storeUrl = catalogUrl || ticketsUrl || parkingUrl
  return { catalogUrl, ticketsUrl, parkingUrl, storeUrl }
}
