'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

import { NubapayLoader } from '@/components/ui/NubapayLoader'
import { eventsPaths } from '@/lib/api'
import { authHeadersJson, getAuthToken, getAuthUser } from '@/lib/authSession'
import { browserFetch } from '@/lib/browserFetch'
import { accountHome } from '@/lib/modules'
import { eventPanelHref } from '@/lib/organizerStaffTools'
import type { OrganizerEventRow } from '@/lib/types/organizer'

/**
 * Punto de entrada "Ver dashboard" desde el sitio público.
 * Redirige al panel de métricas del primer evento disponible (misma lógica que post-login) o, si es equipo de
 * varios eventos, a "Mis eventos".
 */
export default function OrganizerDashboardEntryPage() {
  const router = useRouter()

  useEffect(() => {
    if (!getAuthToken()) {
      router.replace('/ingresar')
      return
    }

    const home = accountHome(getAuthUser())
    if (home !== '/panel') {
      router.replace(home)
      return
    }

    let cancelled = false
    ;(async () => {
      try {
        const res = await browserFetch(eventsPaths.list({ page: 1, page_size: 1, past: false }), {
          headers: authHeadersJson(),
        })
        const body = (await res.json()) as { events?: OrganizerEventRow[]; pagination?: { total?: number } }
        const first = body.events?.[0]
        if (!cancelled && first?.id) {
          // Quien está en el equipo de varios eventos elige a cuál entrar: el primero no tiene por qué ser el suyo de hoy.
          const choose = first.membership === 'staff' && (body.pagination?.total ?? 1) > 1
          router.replace(choose ? '/eventos' : eventPanelHref(first, getAuthUser()?.staff_memberships))
          return
        }
      } catch {
        /* misma reserva que login */
      }
      if (!cancelled) router.replace('/eventos')
    })()

    return () => {
      cancelled = true
    }
  }, [router])

  return (
    <div className="flex min-h-[50vh] items-center justify-center bg-white">
      <NubapayLoader />
    </div>
  )
}
