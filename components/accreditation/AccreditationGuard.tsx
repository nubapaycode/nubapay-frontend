'use client'

import { useEffect, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'

import { Spinner } from '@/components/ui/Spinner'
import { authPaths } from '@/lib/api'
import {
  type AuthUser,
  authHeadersJson,
  getAuthToken,
  getAuthUser,
  setAuthSession,
} from '@/lib/authSession'
import { browserFetch } from '@/lib/browserFetch'
import { hasAccreditation } from '@/lib/modules'

/**
 * Deja pasar a cuentas con el módulo `accreditation` (mismo criterio que `ParkingOwnerGuard`) y, dentro de
 * un evento (`/acreditaciones/<id>/...`), al equipo de ese evento: el backend decide qué puede ver.
 *
 * `OrganizerGuard` (el layout padre) ya valida el token, pero no los permisos, y el usuario guardado en
 * localStorage puede estar desactualizado (p. ej. el admin acaba de darle el permiso). Por eso se
 * confirma contra `/auth/me` antes de decidir; si el servidor falla, se usa lo guardado.
 */
export function AccreditationGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const eventId = /^\/acreditaciones\/([0-9a-f-]{36})(\/|$)/i.exec(pathname ?? '')?.[1] ?? null
  const [allowed, setAllowed] = useState(false)

  useEffect(() => {
    const token = getAuthToken()
    if (!token) {
      router.replace('/ingresar')
      return
    }

    let cancelled = false
    ;(async () => {
      let user: AuthUser | null = getAuthUser()
      try {
        const res = await browserFetch(authPaths.me(), { headers: authHeadersJson() })
        if (res.ok) {
          const body = (await res.json()) as {
            user?: AuthUser
            token?: string
            staff_memberships?: AuthUser['staff_memberships']
          }
          if (body.user) {
            user = { ...body.user, staff_memberships: body.staff_memberships ?? body.user.staff_memberships }
            setAuthSession(body.token ?? token, user)
          }
        }
      } catch {
        /* falla transitoria: se decide con el usuario guardado */
      }
      if (cancelled) return
      const isStaff = !!eventId && !!user?.staff_memberships?.some(m => m.event_id === eventId)
      if (hasAccreditation(user) || isStaff) setAllowed(true)
      else router.replace('/panel')
    })()

    return () => {
      cancelled = true
    }
  }, [router, eventId])

  if (!allowed) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-100">
        <Spinner size="lg" className="text-gray-900" />
      </div>
    )
  }
  return <>{children}</>
}
