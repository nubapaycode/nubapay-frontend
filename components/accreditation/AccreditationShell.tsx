'use client'

import { CalendarDays, ClipboardList, HardHat, Info, QrCode, ShieldCheck, Users, UsersRound } from 'lucide-react'
import { usePathname, useRouter } from 'next/navigation'
import { useMemo } from 'react'

import { EventOrganizerSidebar, type NavItem } from '@/components/organizer/EventOrganizerSidebar'
import { clearAuthSession } from '@/lib/authSession'
import { ACCREDITATION_HOME } from '@/lib/modules'
import { ORGANIZER_FULL_TOOLS } from '@/lib/organizerStaffTools'

const icon = (Icon: typeof CalendarDays, size = 16) => <Icon size={size} strokeWidth={1.75} aria-hidden />

const LIST_NAV: NavItem[] = [
  { href: ACCREDITATION_HOME, label: 'Eventos', icon: icon(CalendarDays), group: 'principal', showDesktop: true, mobileTabOrder: 0 },
]

function eventNav(eventId: string): NavItem[] {
  const base = `${ACCREDITATION_HOME}/${eventId}`
  return [
    { href: `${base}/asistentes`, label: 'Asistentes', icon: icon(UsersRound), group: 'principal', showDesktop: true, mobileTabOrder: 0, shortcut: 'p' },
    { href: `${base}/escaner`, label: 'Escáner', icon: icon(QrCode, 20), group: 'principal', showDesktop: true, mobileFab: true, shortcut: 's' },
    { href: `${base}/personal`, label: 'Personal y vehículos', icon: icon(HardHat), group: 'principal', showDesktop: true, mobileTabOrder: 1 },
    { href: `${base}/control`, label: 'Control de acceso', icon: icon(ShieldCheck), group: 'principal', showDesktop: true, mobileTabOrder: 2 },
    { href: `${base}/formulario`, label: 'Formulario', icon: icon(ClipboardList), group: 'ajustes', showDesktop: true },
    { href: `${base}/evento`, label: 'Evento', icon: icon(Info), group: 'ajustes', showDesktop: true, shortcut: 'a' },
    { href: `${base}/equipo`, label: 'Equipo', icon: icon(Users), group: 'ajustes', showDesktop: true, shortcut: 'e' },
  ]
}

/**
 * Marco del panel de acreditaciones: la misma barra lateral que un evento. Sin `eventId` es la lista de
 * eventos; con `eventId`, las secciones de ese evento y un "Volver" a la lista.
 */
export function AccreditationShell({
  eventId,
  eventName,
  children,
}: {
  eventId?: string
  eventName?: string | null
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const router = useRouter()
  const nav = useMemo(() => (eventId ? eventNav(eventId) : LIST_NAV), [eventId])

  return (
    <div className="flex h-[100dvh] max-h-[100dvh] min-h-0 w-full flex-row overflow-hidden bg-gray-100">
      <EventOrganizerSidebar
        eventTitle={eventId ? (eventName ?? 'Evento') : 'Acreditaciones'}
        basePath={eventId ? `${ACCREDITATION_HOME}/${eventId}` : ACCREDITATION_HOME}
        pathname={pathname}
        workspaceMembership="owner"
        tools={ORGANIZER_FULL_TOOLS}
        navItemsOverride={nav}
        switcher={{ href: ACCREDITATION_HOME, caption: 'Acreditaciones', hint: 'Ver todos los eventos' }}
        backLink={eventId ? { href: ACCREDITATION_HOME, label: 'Todos los eventos' } : undefined}
        accountHref={null}
        showSearch={false}
        groupLabels={{ principal: 'Operación', ajustes: 'Configuración' }}
        showGroupTitles
        hidePayments
        onLogout={() => {
          clearAuthSession()
          router.replace('/')
        }}
      />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-white md:rounded-tl-3xl md:rounded-bl-3xl">
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-24 md:pb-0">
          <main className="w-full min-w-0 max-w-none p-4 pt-10 md:p-6 md:pl-[35px] md:pr-8 md:pt-[64px]">{children}</main>
        </div>
      </div>
    </div>
  )
}
