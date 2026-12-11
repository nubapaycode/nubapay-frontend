'use client'

import { PARKING_OWNER_HOME, hasModule, isParkingOwner, type ModuleKey } from '@/lib/modules'
import { usePathname, useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { NubapayLoader } from '@/components/ui/NubapayLoader'
import { eventsPaths } from '@/lib/api'
import { authHeadersJson, clearAuthSession, getAuthUser } from '@/lib/authSession'
import { browserFetch } from '@/lib/browserFetch'
import { workspaceToolsForEvent, firstAllowedWorkspaceSegment } from '@/lib/organizerStaffTools'
import type { OrganizerStaffTools } from '@/lib/authSession'
import { visibleSectionTabs } from '@/lib/organizerWorkspaceSections'
import type { OrganizerEventDetail } from '@/lib/types/organizer'

import { CommandPalette } from './CommandPalette'
import { EventOrganizerSidebar } from './EventOrganizerSidebar'
import { KeyboardShortcutsDialog } from './KeyboardShortcutsDialog'
import { OrganizerTopBar } from './OrganizerTopBar'
import { TopBarShowsPageProvider } from './PageTitleContext'
import { WorkspaceAccessProvider } from './WorkspaceAccessContext'

export function EventOrganizerShell({
  eventId,
  children,
}: {
  eventId: string
  children: React.ReactNode
}) {
  const router = useRouter()
  const pathname = usePathname()
  const [eventMeta, setEventMeta] = useState<{
    title: string
    slug: string
    membership: 'owner' | 'staff'
    /** Evento de un estacionamiento: su evento base. */
    parentEventId: string | null
    hasMpToken: boolean
    hasSipagoCredentials: boolean
    hasMobbexCredentials: boolean
    tools?: OrganizerStaffTools
    /** Módulos que ofrece el evento (los habilitados a su dueño). */
    modules?: string[]
    /** Evento de acreditación: suma el control de acceso por DNI / patente. */
    isAccreditation: boolean
  } | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [loading, setLoading] = useState(true)
  const [authNonce, setAuthNonce] = useState(0)

  const [brandNavEligible, setBrandNavEligible] = useState(false)

  const loadEvent = useCallback(async () => {
    setLoading(true)
    try {
      const res = await browserFetch(eventsPaths.detail(eventId), {
        headers: authHeadersJson(),
      })
      const body = (await res.json()) as { event?: OrganizerEventDetail; error?: string }
      if (!res.ok) {
        setNotFound(true)
        return
      }
      if (body.event?.name) {
        setEventMeta({
          title: body.event.name,
          slug: body.event.slug ?? '',
          membership: body.event.membership === 'staff' ? 'staff' : 'owner',
          parentEventId: body.event.parent_event_id ?? null,
          hasMpToken: body.event.has_mp_token ?? false,
          hasSipagoCredentials: body.event.has_sipago_credentials ?? false,
          hasMobbexCredentials: body.event.has_mobbex_credentials ?? false,
          tools: body.event.tools,
          modules: body.event.modules,
          isAccreditation: body.event.is_accreditation ?? false,
        })
      }
    } catch {
      setNotFound(true)
    } finally {
      setLoading(false)
    }
  }, [eventId])

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      void loadEvent()
    })
    return () => window.cancelAnimationFrame(id)
  }, [loadEvent])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const onAuth = () => setAuthNonce(n => n + 1)
    window.addEventListener('nubapay-auth-change', onAuth)
    return () => window.removeEventListener('nubapay-auth-change', onAuth)
  }, [])

  useEffect(() => {
    const onEventUpdated = (e: Event) => {
      const name = (e as CustomEvent<{ name: string }>).detail?.name
      if (name) setEventMeta(prev => prev ? { ...prev, title: name } : prev)
    }
    window.addEventListener('nubapay-event-updated', onEventUpdated)
    return () => window.removeEventListener('nubapay-event-updated', onEventUpdated)
  }, [])

  useEffect(() => {
    const onMpConnected = () => setEventMeta(prev => prev ? { ...prev, hasMpToken: true } : prev)
    const onMpDisconnected = () => setEventMeta(prev => prev ? { ...prev, hasMpToken: false } : prev)
    const onSipagoConnected = () => setEventMeta(prev => prev ? { ...prev, hasSipagoCredentials: true } : prev)
    const onSipagoDisconnected = () => setEventMeta(prev => prev ? { ...prev, hasSipagoCredentials: false } : prev)
    const onMobbexConnected = () => setEventMeta(prev => prev ? { ...prev, hasMobbexCredentials: true } : prev)
    const onMobbexDisconnected = () => setEventMeta(prev => prev ? { ...prev, hasMobbexCredentials: false } : prev)
    window.addEventListener('nubapay-mp-connected', onMpConnected)
    window.addEventListener('nubapay-mp-disconnected', onMpDisconnected)
    window.addEventListener('nubapay-sipago-connected', onSipagoConnected)
    window.addEventListener('nubapay-sipago-disconnected', onSipagoDisconnected)
    window.addEventListener('nubapay-mobbex-connected', onMobbexConnected)
    window.addEventListener('nubapay-mobbex-disconnected', onMobbexDisconnected)
    return () => {
      window.removeEventListener('nubapay-mp-connected', onMpConnected)
      window.removeEventListener('nubapay-mp-disconnected', onMpDisconnected)
      window.removeEventListener('nubapay-sipago-connected', onSipagoConnected)
      window.removeEventListener('nubapay-sipago-disconnected', onSipagoDisconnected)
      window.removeEventListener('nubapay-mobbex-connected', onMobbexConnected)
      window.removeEventListener('nubapay-mobbex-disconnected', onMobbexDisconnected)
    }
  }, [])

  useEffect(() => {
    const syncBrand = () =>
      queueMicrotask(() => {
        const u = getAuthUser()
        if (!u || u.role === 'ORGANIZER_STAFF') {
          setBrandNavEligible(false)
          return
        }
        setBrandNavEligible(Boolean(u.partner))
      })
    syncBrand()
    if (typeof window === 'undefined') return
    window.addEventListener('nubapay-auth-change', syncBrand)
    return () => window.removeEventListener('nubapay-auth-change', syncBrand)
  }, [])

  const tools = useMemo(() => {
    if (!eventMeta) {
      return workspaceToolsForEvent(undefined, eventId, getAuthUser()?.staff_memberships)
    }
    return workspaceToolsForEvent(
      eventMeta.membership,
      eventId,
      getAuthUser()?.staff_memberships,
      eventMeta.tools,
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps -- authNonce refleja `nubapay-auth-change` (staff memberships).
  }, [eventMeta, eventId, authNonce])

  /** Si el integrante abre una URL de herramienta que no le corresponde, mandarlo a la primera permitida. */
  useEffect(() => {
    if (loading || !eventMeta || notFound) return
    const base = `/eventos/${eventId}`
    if (!pathname.startsWith(`${base}/`)) return

    const toolsNow = workspaceToolsForEvent(
      eventMeta.membership,
      eventId,
      getAuthUser()?.staff_memberships,
      eventMeta.tools,
    )
    const segment = pathname.slice(base.length + 1).split('/')[0] ?? 'mis-eventos'
    if (segment === 'mis-eventos') return

    // El equipo de un evento de acreditación trabaja en su panel, con las secciones que tenga habilitadas.
    if (eventMeta.isAccreditation && eventMeta.membership === 'staff') {
      router.replace(`/acreditaciones/${eventId}`)
      return
    }

    if (segment === 'marca') {
      if (eventMeta.membership !== 'owner' || !brandNavEligible) {
        router.replace(`${base}/${firstAllowedWorkspaceSegment(toolsNow, eventMeta.modules)}`)
      }
      return
    }

    const segmentTool: Partial<Record<string, keyof OrganizerStaffTools>> = {
      resumen: 'dashboard',
      tienda: 'storefront',
      productos: 'products',
      bloques: 'products',
      tickets: 'products',
      parking: 'products',
      escaner: 'scanner',
      pedidos: 'orders',
      escaneos: 'orders',
      arrepentimientos: 'payments',
      cortesias: 'courtesies',
      clientes: 'payments',
      'puntos-de-retiro': 'pickup_points',
      pagos: 'payments',
    }

    const ownerOnlySegments = ['equipo', 'configuracion', 'metodos-pago', 'cuentas-cobro', 'comision']
    if (ownerOnlySegments.includes(segment) && eventMeta.membership === 'staff') {
      router.replace(`${base}/${firstAllowedWorkspaceSegment(toolsNow, eventMeta.modules)}`)
      return
    }

    if (
      segment === 'cobros' &&
      visibleSectionTabs('cobros', { membership: eventMeta.membership, tools: toolsNow, modules: eventMeta.modules })
        .length === 0
    ) {
      router.replace(`${base}/${firstAllowedWorkspaceSegment(toolsNow, eventMeta.modules)}`)
      return
    }

    // Módulo que el admin de plataforma no habilitó al dueño del evento.
    const segmentModule: Partial<Record<string, ModuleKey>> = {
      productos: 'catalogo',
      bloques: 'catalogo',
      tickets: 'tickets',
      parking: 'parking',
    }
    const requiredModule = segmentModule[segment]
    if (requiredModule && !hasModule(eventMeta.modules, requiredModule)) {
      router.replace(`${base}/${firstAllowedWorkspaceSegment(toolsNow, eventMeta.modules)}`)
      return
    }

    const required = segmentTool[segment]
    if (required && !toolsNow[required]) {
      router.replace(`${base}/${firstAllowedWorkspaceSegment(toolsNow, eventMeta.modules)}`)
    }
  }, [
    loading,
    eventMeta,
    notFound,
    eventId,
    pathname,
    authNonce,
    router,
    brandNavEligible,
  ])

  useEffect(() => {
    if (!notFound) return
    router.replace('/eventos')
  }, [notFound, router])

  if (notFound) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <p className="text-sm text-gray-500">Redirigiendo…</p>
      </div>
    )
  }

  if (loading || !eventMeta) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <NubapayLoader />
      </div>
    )
  }

  const base = `/eventos/${eventId}`

  return (
    <div className="flex h-[100dvh] max-h-[100dvh] min-h-0 w-full flex-row overflow-hidden bg-white">
      <EventOrganizerSidebar
        eventTitle={pathname === `${base}/mis-eventos` ? null : eventMeta.title}
        eventSlug={eventMeta.slug}
        basePath={base}
        pathname={pathname}
        workspaceMembership={eventMeta.membership}
        tools={tools}
        modules={eventMeta.modules}
        isAccreditation={eventMeta.isAccreditation}
        onLogout={() => {
          clearAuthSession()
          router.replace('/')
        }}
        hasMpToken={eventMeta.hasMpToken}
        hasSipagoCredentials={eventMeta.hasSipagoCredentials}
        hasMobbexCredentials={eventMeta.hasMobbexCredentials}
        showSearch={false}
        showStoreLink={false}
        backLink={
          // El dueño que entra a uno de sus eventos desde el panel del estacionamiento vuelve con esto.
          eventMeta.parentEventId && isParkingOwner(getAuthUser())
            ? { href: `${PARKING_OWNER_HOME}/eventos`, label: 'Volver' }
            : undefined
        }
      />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-white">
        <OrganizerTopBar basePath={base} eventSlug={eventMeta.slug} modules={eventMeta.modules} />
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-24 md:pb-0">
          <WorkspaceAccessProvider
            value={{
              basePath: base,
              membership: eventMeta.membership,
              tools,
              modules: eventMeta.modules,
              partnerBrand: brandNavEligible,
            }}
          >
            <TopBarShowsPageProvider value>{children}</TopBarShowsPageProvider>
          </WorkspaceAccessProvider>
        </div>
      </div>
      <CommandPalette
        eventId={eventId}
        basePath={base}
        pathname={pathname}
        tools={tools}
        membership={eventMeta.membership}
        modules={eventMeta.modules}
      />
      <KeyboardShortcutsDialog />
    </div>
  )
}
