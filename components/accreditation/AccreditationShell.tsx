'use client'

import { CalendarDays, ClipboardList, HardHat, Info, QrCode, ShieldCheck, Users, UsersRound } from 'lucide-react'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useMemo } from 'react'

import { EventOrganizerSidebar, type NavItem } from '@/components/organizer/EventOrganizerSidebar'
import { clearAuthSession, type OrganizerStaffTools } from '@/lib/authSession'
import { ACCREDITATION_HOME } from '@/lib/modules'
import { ORGANIZER_FULL_TOOLS } from '@/lib/organizerStaffTools'

const icon = (Icon: typeof CalendarDays, size = 16) => <Icon size={size} strokeWidth={1.75} aria-hidden />

const LIST_NAV: NavItem[] = [
  { href: ACCREDITATION_HOME, label: 'Eventos', icon: icon(CalendarDays), group: 'principal', showDesktop: true, mobileTabOrder: 0 },
]

type SectionTool = 'attendees' | 'scanner' | 'roster' | 'access_control' | 'accreditation_admin'

/** Secciones del evento con el permiso del equipo que las habilita (el dueño ve todas). */
const SECTIONS: { segment: string; tool: SectionTool; item: Omit<NavItem, 'href'> }[] = [
  { segment: 'asistentes', tool: 'attendees', item: { label: 'Asistentes', icon: icon(UsersRound), group: 'principal', showDesktop: true, mobileTabOrder: 0, shortcut: 'p' } },
  { segment: 'escaner', tool: 'scanner', item: { label: 'Escáner', icon: icon(QrCode, 20), group: 'principal', showDesktop: true, mobileFab: true, shortcut: 's' } },
  { segment: 'personal', tool: 'roster', item: { label: 'Personal y vehículos', icon: icon(HardHat), group: 'principal', showDesktop: true, mobileTabOrder: 1 } },
  { segment: 'control', tool: 'access_control', item: { label: 'Control de acceso', icon: icon(ShieldCheck), group: 'principal', showDesktop: true, mobileTabOrder: 2 } },
  { segment: 'formulario', tool: 'accreditation_admin', item: { label: 'Formulario', icon: icon(ClipboardList), group: 'ajustes', showDesktop: true } },
  { segment: 'evento', tool: 'accreditation_admin', item: { label: 'Evento', icon: icon(Info), group: 'ajustes', showDesktop: true, shortcut: 'a' } },
  { segment: 'equipo', tool: 'accreditation_admin', item: { label: 'Equipo', icon: icon(Users), group: 'ajustes', showDesktop: true, shortcut: 'e' } },
]

/** Permisos de quien mira: `null` = dueño (todo). */
export type AccreditationViewerTools = OrganizerStaffTools | null

function allowedSections(tools: AccreditationViewerTools) {
  return SECTIONS.filter(s => !tools || tools[s.tool])
}

/** Primera sección que puede ver (para la portada del evento y para sacarlo de una sin permiso). */
export function firstAccreditationSection(eventId: string, tools: AccreditationViewerTools): string | null {
  const first = allowedSections(tools)[0]
  return first ? `${ACCREDITATION_HOME}/${eventId}/${first.segment}` : null
}

function eventNav(eventId: string, tools: AccreditationViewerTools): NavItem[] {
  const base = `${ACCREDITATION_HOME}/${eventId}`
  return allowedSections(tools).map(s => ({ ...s.item, href: `${base}/${s.segment}` }) as NavItem)
}

/**
 * Marco del panel de acreditaciones: la misma barra lateral que un evento. Sin `eventId` es la lista de
 * eventos; con `eventId`, las secciones de ese evento y un "Volver" a la lista.
 */
export function AccreditationShell({
  eventId,
  eventName,
  viewer,
  children,
}: {
  eventId?: string
  eventName?: string | null
  /** Quién mira el evento: `undefined` mientras carga; el staff trae sus permisos. */
  viewer?: { membership: 'owner' | 'staff'; tools: AccreditationViewerTools }
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const router = useRouter()
  const isStaff = viewer?.membership === 'staff'
  const tools = isStaff ? (viewer?.tools ?? null) : null
  const nav = useMemo(
    () => (eventId ? (viewer ? eventNav(eventId, tools) : []) : LIST_NAV),
    [eventId, viewer, tools],
  )

  // El staff que entra a una sección que no tiene habilitada va a la primera que sí.
  useEffect(() => {
    if (!eventId || !isStaff) return
    const segment = pathname?.split('/')[3]
    const section = SECTIONS.find(s => s.segment === segment)
    if (section && tools && tools[section.tool]) return
    const first = firstAccreditationSection(eventId, tools)
    if (first && first !== pathname) router.replace(first)
  }, [eventId, isStaff, tools, pathname, router])

  return (
    <div className="flex h-[100dvh] max-h-[100dvh] min-h-0 w-full flex-row overflow-hidden bg-gray-100">
      <EventOrganizerSidebar
        eventTitle={eventId ? (eventName ?? 'Evento') : 'Acreditaciones'}
        basePath={eventId ? `${ACCREDITATION_HOME}/${eventId}` : ACCREDITATION_HOME}
        pathname={pathname}
        workspaceMembership="owner"
        tools={ORGANIZER_FULL_TOOLS}
        navItemsOverride={nav}
        switcher={isStaff ? { href: '/panel', caption: 'Acreditación', hint: 'Ver mis eventos' } : { href: ACCREDITATION_HOME, caption: 'Acreditaciones', hint: 'Ver todos los eventos' }}
        backLink={isStaff ? { href: '/panel', label: 'Mis eventos' } : eventId ? { href: ACCREDITATION_HOME, label: 'Todos los eventos' } : undefined}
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
