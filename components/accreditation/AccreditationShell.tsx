'use client'

import { ArrowUpRight, Building2, CalendarDays, ClipboardCheck, ClipboardList, HardHat, ListChecks, Info, LayoutDashboard, QrCode, ShieldCheck, Users, UsersRound } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Fragment, useEffect, useMemo } from 'react'

import { publicUrl } from '@/components/accreditation/ui'
import { TopBarShowsPageProvider } from '@/components/organizer/PageTitleContext'

import { EventOrganizerSidebar, type NavItem } from '@/components/organizer/EventOrganizerSidebar'
import { clearAuthSession, getAuthUser, type OrganizerStaffTools } from '@/lib/authSession'
import { ACCREDITATION_HOME, hasEventsOutsidePanel } from '@/lib/modules'
import { ORGANIZER_FULL_TOOLS } from '@/lib/organizerStaffTools'

const icon = (Icon: typeof CalendarDays, size = 16) => <Icon size={size} strokeWidth={1.75} aria-hidden />

const LIST_NAV: NavItem[] = [
  { href: ACCREDITATION_HOME, label: 'Eventos', icon: icon(CalendarDays), group: 'principal', showDesktop: true, mobileTabOrder: 0 },
]

type SectionTool = 'attendees' | 'scanner' | 'roster' | 'access_control' | 'accreditation_admin'

/**
 * Secciones del evento con el permiso del equipo que las habilita (el dueño ve todas). `parent`: es una
 * subherramienta de otra sección (se muestra adentro de ella en la barra, no como ítem propio).
 */
const SECTIONS: { segment: string; tool: SectionTool; parent?: string; item: Omit<NavItem, 'href'> }[] = [
  { segment: 'resumen', tool: 'attendees', item: { label: 'Resumen', icon: icon(LayoutDashboard), group: 'principal', showDesktop: true, mobileTabOrder: 0, shortcut: 'd' } },
  { segment: 'asistentes', tool: 'attendees', item: { label: 'Asistentes', icon: icon(UsersRound), group: 'principal', showDesktop: true, mobileTabOrder: 1, shortcut: 'p' } },
  { segment: 'escaner', tool: 'scanner', item: { label: 'Escáner', icon: icon(QrCode, 20), group: 'principal', showDesktop: true, mobileFab: true, shortcut: 's' } },
  { segment: 'personal', tool: 'roster', item: { label: 'Personal y vehículos', icon: icon(HardHat), group: 'principal', showDesktop: true } },
  { segment: 'asistencia-personal', tool: 'roster', parent: 'personal', item: { label: 'Asistencia', icon: icon(ClipboardCheck), group: 'principal', showDesktop: false } },
  { segment: 'control', tool: 'access_control', item: { label: 'Control de acceso', icon: icon(ShieldCheck), group: 'principal', showDesktop: true, mobileTabOrder: 2 } },
  { segment: 'formulario', tool: 'accreditation_admin', item: { label: 'Formulario', icon: icon(ClipboardList), group: 'ajustes', showDesktop: true } },
  { segment: 'evento', tool: 'accreditation_admin', item: { label: 'Evento', icon: icon(Info), group: 'ajustes', showDesktop: true, shortcut: 'a' } },
  { segment: 'equipo', tool: 'accreditation_admin', item: { label: 'Equipo', icon: icon(Users), group: 'ajustes', showDesktop: true, shortcut: 'e' } },
]

const GROUP_LABEL: Record<string, string> = { principal: 'Operación', ajustes: 'Configuración' }

type Crumb = { label: string; href?: string }

/** Dónde estás: "Operación / Asistentes", "Personal y vehículos / Empresa"; en la lista, "Acreditaciones". */
function accreditationBreadcrumb(pathname: string, eventId?: string, noQr?: boolean): Crumb[] {
  if (!eventId) return [{ label: 'Acreditaciones' }]
  const base = `${ACCREDITATION_HOME}/${eventId}`
  const [segment, child] = pathname.slice(base.length + 1).split('/')
  const section = SECTIONS.find(s => s.segment === segment)
  if (!section) return [{ label: 'Evento' }]
  const parent = section.parent ? SECTIONS.find(s => s.segment === section.parent) : section
  const subs = parent ? SUB_ITEMS[parent.segment] : undefined
  if (parent && subs) {
    const sub = subs.find(t => t.segment === segment)
    if (child) return [{ label: parent.item.label }, { label: sub?.label ?? '', href: `${base}/${segment}` }, { label: 'Empresa' }]
    return [{ label: parent.item.label }, { label: sub?.label ?? section.item.label }]
  }
  const group = GROUP_LABEL[section.item.group ?? ''] ?? ''
  if (child) return [{ label: section.item.label, href: `${base}/${section.segment}` }, { label: 'Detalle' }]
  return [{ label: group }, { label: sectionItem(section, noQr).label }]
}

/** Barra superior (solo escritorio): la ubicación y, dentro de un evento, el formulario público. */
function AccreditationTopBar({ eventId, eventSlug, noQr }: { eventId?: string; eventSlug?: string | null; noQr?: boolean }) {
  const pathname = usePathname() ?? ''
  const crumbs = accreditationBreadcrumb(pathname, eventId, noQr)
  return (
    <header className="hidden h-[60px] shrink-0 items-center justify-between gap-4 border-b border-line bg-white pl-[35px] pr-8 md:flex">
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
                <li className={last ? 'min-w-0 truncate' : 'shrink-0'}>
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
      {eventSlug && (
        <a
          href={publicUrl(eventSlug)}
          target="_blank"
          rel="noopener"
          className="flex h-9 shrink-0 items-center gap-1.5 rounded-[10px] px-3 text-[13px] font-medium text-gray-700 transition-colors hover:bg-gray-50 hover:text-gray-900"
        >
          Ver formulario
          <ArrowUpRight size={14} strokeWidth={1.75} className="text-gray-400" aria-hidden />
        </a>
      )}
    </header>
  )
}

/** Permisos de quien mira: `null` = dueño (todo). */
export type AccreditationViewerTools = OrganizerStaffTools | null

/** Subherramientas de cada sección (Personal y vehículos → Empresas / Asistencia). */
const SUB_ITEMS: Record<string, { segment: string; label: string; icon: NonNullable<NavItem['subItems']>[number]['icon'] }[]> = {
  personal: [
    { segment: 'personal', label: 'Empresas', icon: Building2 },
    { segment: 'asistencia-personal', label: 'Asistencia', icon: ClipboardCheck },
  ],
}

/** Sin QR, la sección del escáner es la lista de asistencia (mismo permiso y misma ruta). */
const DOOR_LIST_ITEM = { label: 'Lista de asistencia', icon: icon(ListChecks, 20) }

function sectionItem(s: (typeof SECTIONS)[number], noQr?: boolean) {
  return s.segment === 'escaner' && noQr ? { ...s.item, ...DOOR_LIST_ITEM } : s.item
}

function allowedSections(tools: AccreditationViewerTools) {
  return SECTIONS.filter(s => !tools || tools[s.tool])
}

/** Primera sección que puede ver (para la portada del evento y para sacarlo de una sin permiso). */
export function firstAccreditationSection(eventId: string, tools: AccreditationViewerTools): string | null {
  const first = allowedSections(tools).filter(s => !s.parent)[0]
  return first ? `${ACCREDITATION_HOME}/${eventId}/${first.segment}` : null
}

function eventNav(eventId: string, tools: AccreditationViewerTools, noQr?: boolean): NavItem[] {
  const base = `${ACCREDITATION_HOME}/${eventId}`
  return allowedSections(tools)
    .filter(s => !s.parent)
    .map(s => {
      const subs = SUB_ITEMS[s.segment]?.map(t => ({ label: t.label, icon: t.icon, href: `${base}/${t.segment}` }))
      return {
        ...sectionItem(s, noQr),
        href: `${base}/${s.segment}`,
        ...(subs ? { subItems: subs, matchHrefs: subs.map(t => t.href) } : {}),
      } as NavItem
    })
}

/**
 * Marco del panel de acreditaciones: la misma barra lateral que un evento. Sin `eventId` es la lista de
 * eventos; con `eventId`, las secciones de ese evento y un "Volver" a la lista.
 */
export function AccreditationShell({
  eventId,
  eventName,
  eventSlug,
  viewer,
  noQr,
  children,
}: {
  eventId?: string
  eventName?: string | null
  /** Slug del formulario público (link "Ver formulario" de la barra superior). */
  eventSlug?: string | null
  /** Quién mira el evento: `undefined` mientras carga; el staff trae sus permisos. */
  viewer?: { membership: 'owner' | 'staff'; tools: AccreditationViewerTools }
  /** Evento sin QR: lista de asistencia en lugar del escáner. */
  noQr?: boolean
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const router = useRouter()
  const isStaff = viewer?.membership === 'staff'
  const tools = isStaff ? (viewer?.tools ?? null) : null
  const nav = useMemo(
    () => (eventId ? (viewer ? eventNav(eventId, tools, noQr) : []) : LIST_NAV),
    [eventId, viewer, tools, noQr],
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
    <div className="flex h-[100dvh] max-h-[100dvh] min-h-0 w-full flex-row overflow-hidden bg-white">
      <EventOrganizerSidebar
        eventTitle={eventId ? (eventName ?? 'Evento') : 'Acreditaciones'}
        basePath={eventId ? `${ACCREDITATION_HOME}/${eventId}` : ACCREDITATION_HOME}
        pathname={pathname}
        workspaceMembership="owner"
        tools={ORGANIZER_FULL_TOOLS}
        navItemsOverride={nav}
        // La tarjeta del evento es la forma de volver: a la lista y no a `/panel` (ese abre el primer evento, que puede ser este mismo).
        // Si tiene eventos fuera de acreditaciones, a `/eventos`, que los muestra todos; si no, a la lista de acreditaciones.
        switcher={
          isStaff
            ? { href: '/eventos', caption: 'Acreditación', hint: 'Ver mis eventos', mobileLabel: 'Mis eventos' }
            : hasEventsOutsidePanel(getAuthUser(), 'accreditation')
              ? { href: '/eventos', caption: 'Acreditaciones', hint: 'Ver todos los eventos', mobileLabel: 'Todos los eventos' }
              : { href: ACCREDITATION_HOME, caption: 'Acreditaciones', hint: 'Ver todos los eventos', mobileLabel: eventId ? 'Acreditaciones' : undefined }
        }
        accountHref={null}
        showSearch={false}
        groupLabels={{ principal: 'Operación', ajustes: 'Configuración' }}
        showGroupTitles
        flatGroups={['principal', 'ajustes']}
        hidePayments
        docsHref={eventId ? `/documentacion/acreditaciones?evento=${encodeURIComponent(eventId)}` : '/documentacion/acreditaciones'}
        onLogout={() => {
          clearAuthSession()
          router.replace('/')
        }}
      />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-white">
        <AccreditationTopBar eventId={eventId} eventSlug={eventSlug} noQr={noQr} />
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-24 md:pb-0">
          <main className="w-full min-w-0 max-w-none p-4 pt-10 md:p-6 md:pl-[35px] md:pr-8 md:pt-10">
            <TopBarShowsPageProvider value>{children}</TopBarShowsPageProvider>
          </main>
        </div>
      </div>
    </div>
  )
}
