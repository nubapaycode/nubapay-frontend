import { cache } from 'react'

import type { PublicAccreditation } from '@/lib/accreditation'
import { accreditationPublicPaths } from '@/lib/api'
import { brandedRequestHeaders } from '@/lib/server/brandedRequestHeaders'
import { resolveInternalFetchUrl } from '@/lib/server/resolveInternalFetchUrl'

/** Datos públicos de una acreditación (SSR); null si no existe. */
export const fetchPublicAccreditation = cache(async (slug: string): Promise<PublicAccreditation | null> => {
  const url = await resolveInternalFetchUrl(accreditationPublicPaths.event(slug))
  const extra = await brandedRequestHeaders()
  const res = await fetch(url, { next: { revalidate: 15 }, headers: extra })
  if (!res.ok) return null
  return res.json() as Promise<PublicAccreditation>
})
