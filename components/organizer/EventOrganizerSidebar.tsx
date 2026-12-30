'use client'

import { FaceAvatar } from '@/components/ui/FaceAvatar'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  ChevronsUpDown,
  CreditCard,
  Keyboard,
  Landmark,
  LayoutGrid,
  LifeBuoy,
  Link2,
  LogOut,
  MapPin,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  QrCode,
  ReceiptText,
  Search,
  Settings,
  Store,
  Ticket,
  User,
  UserRound,
  Users,
  ParkingSquare,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { OPEN_COMMAND_EVENT, OPEN_SHORTCUTS_EVENT } from '@/components/organizer/commandEvents'
import { isTypingTarget } from '@/components/organizer/KeyboardShortcutsDialog'
import { useOrganizerPublicTheme } from '@/components/organizer/OrganizerThemeBridge'
import type { OrganizerStaffTools } from '@/lib/authSession'
import { getAuthUser } from '@/lib/authSession'
import { hasModule, type ModuleKey } from '@/lib/modules'
import { PICKUP_POINTS_ENABLED } from '@/lib/features'
import { usePublicStoreLinks } from '@/lib/hooks/usePublicStoreLinks'
import { cn } from '@/lib/utils'
import { organizerAccentColorsFromTheme } from '@/lib/organizerAccentCss'
import type { WorkspaceSectionKey } from '@/lib/organizerWorkspaceSections'
import { visibleSectionTabs, WORKSPACE_SECTION_HUBS } from '@/lib/organizerWorkspaceSections'

type ToolKey = keyof OrganizerStaffTools

export type NavItem = {
  href: string
  label: string
  icon: React.ReactNode
  showDesktop: boolean
  mobileTabOrder?: number
  mobileFab?: boolean
  /** Módulo que el admin de plataforma habilitó al dueño del evento. Sin él, el ítem no se muestra. */
  module?: ModuleKey
  /** Permiso requerido. Sin `tool`, `ownerOnly` ni `section`, el ítem es visible para todos. */
  tool?: ToolKey
  /** Agrupa varias herramientas con pestañas; el href apunta a la primera permitida. */
  section?: WorkspaceSectionKey
  /** Rutas que marcan el ítem como activo (las pestañas de la sección). */
  matchHrefs?: string[]
  /** Subherramientas propias (paneles sin secciones, como acreditaciones). Con 2 o más, el ítem se despliega. */
  subItems?: { label: string; icon: LucideIcon; href: string }[]
  /** Solo visible para el dueño del evento (ej. equipo / staff). */
  ownerOnly?: boolean
  /** Solo en eventos de acreditación (ej. control de acceso por DNI / patente). */
  accreditationOnly?: boolean
  /** data-tour attribute for guided onboarding. */
  tourId?: string
  /** Sección de la sidebar de escritorio. */
  group: NavGroup
  /** Tecla que, después de "G", lleva a la herramienta (ej. G y D → Dashboard). */
  shortcut?: string
}

export type NavGroup = 'principal' | 'venta' | 'clientes' | 'ajustes'

/**
 * Secciones de la barra de escritorio. "Principal" (lo de todos los días) va siempre a la vista;
 * las demás son acordeones plegables para que la barra no se vea cargada.
 */
export const NAV_GROUPS: { key: NavGroup; label: string; collapsible: boolean }[] = [
  { key: 'principal', label: 'Principal', collapsible: false },
  { key: 'venta', label: 'Qué vendés', collapsible: true },
  { key: 'clientes', label: 'Clientes', collapsible: true },
  { key: 'ajustes', label: 'Ajustes', collapsible: true },
]

/** Secciones que arrancan plegadas la primera vez (se usan menos). */
const DEFAULT_CLOSED_GROUPS: NavGroup[] = ['clientes', 'ajustes']

function navItems(basePath: string): NavItem[] {
  const icon = (Icon: typeof LayoutGrid, size = 16) => (
    <Icon size={size} strokeWidth={1.75} className="shrink-0" aria-hidden />
  )
  const dashIcon = icon(LayoutGrid)
  const ordersIcon = icon(ReceiptText)
  const catalogIcon = icon(Package)
  const paymentsIcon = icon(CreditCard)
  const pickupIcon = icon(MapPin)
  const scannerIcon = icon(QrCode, 20)
  return [
    {
      href: `${basePath}/resumen`,
      shortcut: 'd',
      label: 'Dashboard',
      group: 'principal',
      icon: dashIcon,
      showDesktop: true,
      mobileTabOrder: 0,
      tool: 'dashboard',
    },
    {
      // Pedidos y arrepentimientos (cada arrepentimiento es un pedido que se devuelve).
      href: `${basePath}/pedidos`,
      shortcut: 'p',
      label: 'Pedidos',
      group: 'principal',
      icon: ordersIcon,
      showDesktop: true,
      mobileTabOrder: 2,
      section: 'pedidos',
      tourId: 'sidebar-orders',
    },
    {
      href: `${basePath}/escaner`,
      shortcut: 's',
      label: 'Escáner',
      group: 'principal',
      icon: scannerIcon,
      showDesktop: true,
      mobileFab: true,
      tool: 'scanner',
      tourId: 'sidebar-scanner',
    },
    {
      // Evento de acreditación: búsqueda por DNI / patente en la nómina de personal y vehículos.
      href: `${basePath}/control-acceso`,
      label: 'Control de acceso',
      group: 'principal',
      icon: icon(ShieldCheck),
      showDesktop: true,
      tool: 'scanner',
      accreditationOnly: true,
    },
    {
      // Junto al escáner: es lo que se opera en la entrada del estacionamiento.
      href: `${basePath}/parking`,
      label: 'Parking',
      group: 'principal',
      icon: icon(ParkingSquare),
      showDesktop: true,
      // Vehículos, reservas y configuración (link de venta y mapa).
      section: 'parking',
    },
    {
      // Todo lo que se vende: productos, bloques destacados y tickets (según los módulos del evento).
      href: `${basePath}/productos`,
      shortcut: 'c',
      label: 'Catálogo',
      group: 'principal',
      icon: catalogIcon,
      showDesktop: true,
      mobileTabOrder: 1,
      section: 'catalogo',
      tourId: 'sidebar-catalog',
    },
    {
      // Compradores, cortesías y avisos: las personas del evento.
      href: `${basePath}/clientes`,
      label: 'Clientes',
      group: 'principal',
      icon: icon(UserRound),
      showDesktop: true,
      section: 'clientes',
    },
    ...(PICKUP_POINTS_ENABLED
      ? [
          {
            href: `${basePath}/puntos-de-retiro`,
            shortcut: 'r',
            label: 'Puntos de retiro',
            group: 'principal' as const,
            icon: pickupIcon,
            showDesktop: true,
            tool: 'pickup_points' as const,
          },
        ]
      : []),
    {
      href: `${basePath}/pagos`,
      shortcut: 'b',
      label: 'Cobros',
      group: 'principal',
      icon: paymentsIcon,
      showDesktop: true,
      section: 'cobros',
    },
    {
      // Quién trabaja en el evento y con qué herramientas. Solo lo ve el dueño.
      href: `${basePath}/equipo`,
      shortcut: 'e',
      label: 'Equipo',
      group: 'principal',
      icon: icon(Users),
      showDesktop: true,
      ownerOnly: true,
    },
    {
      // General y tienda: se arma antes del evento, por eso va separado abajo.
      href: `${basePath}/configuracion`,
      shortcut: 'a',
      label: 'Configuración',
      group: 'ajustes',
      icon: icon(Settings),
      showDesktop: true,
      section: 'configuracion',
      tourId: 'sidebar-config',
    },
    {
      href: `${basePath}/cuenta`,
      label: 'Cuenta',
      group: 'ajustes',
      icon: icon(User),
      // En escritorio se entra desde la card del perfil ("Mi cuenta"); en mobile queda en "Ver más".
      showDesktop: false,
      // Marca y dominios se abre desde Cuenta.
      matchHrefs: [`${basePath}/cuenta`, `${basePath}/marca`],
    },
  ]
}

/** Ítems de navegación que puede ver este integrante (permisos de staff y secciones con pestañas). */
export function visibleNavItems(
  basePath: string,
  tools: OrganizerStaffTools,
  workspaceMembership: 'owner' | 'staff',
  /** Módulos del dueño del evento (catalogo, tickets, parking). Ausente = los de por defecto. */
  modules?: readonly string[] | null,
  opts?: { isAccreditation?: boolean },
): NavItem[] {
  return navItems(basePath).flatMap((it): NavItem[] => {
    if (it.module && !hasModule(modules, it.module)) return []
    if (it.accreditationOnly && !opts?.isAccreditation) return []
    if (it.section) {
      const tabs = visibleSectionTabs(it.section, { membership: workspaceMembership, tools, modules })
      if (tabs.length === 0) return []
      const hrefs = tabs.map(t => `${basePath}/${t.segment}`)
      const hub = WORKSPACE_SECTION_HUBS[it.section]
      if (hub) {
        const hubHref = `${basePath}/${hub}`
        return [{ ...it, href: hubHref, matchHrefs: [hubHref, ...hrefs] }]
      }
      return [{ ...it, href: hrefs[0], matchHrefs: hrefs }]
    }
    if (it.ownerOnly) return workspaceMembership === 'owner' ? [it] : []
    if (it.tool) return tools[it.tool] ? [it] : []
    return [it]
  })
}

/** Clave estable de una herramienta para recordar si está desplegada. */
function sectionKey(item: NavItem) {
  return item.section ?? item.href
}

function isRouteActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`)
}

function isItemActive(pathname: string, item: NavItem) {
  return (item.matchHrefs ?? [item.href]).some(href => isRouteActive(pathname, href))
}

/**
 * Barra inferior: dos accesos, el escáner en el medio, un acceso y "Ver más". Si falta alguno de los habituales
 * (ej. un evento que solo vende estacionamiento no tiene Catálogo) ocupa su lugar la siguiente herramienta.
 */
export function splitMobileBar(items: NavItem[]): { left: NavItem[]; fab: NavItem | undefined; right: NavItem[] } {
  const fab = items.find(i => i.mobileFab)
  const tabs = items
    .filter(i => i.mobileTabOrder !== undefined && !i.mobileFab)
    .sort((a, b) => (a.mobileTabOrder ?? 0) - (b.mobileTabOrder ?? 0))
  if (!fab) return { left: tabs, fab, right: [] }
  const left = tabs.filter(t => (t.mobileTabOrder ?? 0) < 2)
  const right = tabs.filter(t => (t.mobileTabOrder ?? 0) >= 2)
  for (const extra of items) {
    if (extra.mobileFab || extra.mobileTabOrder !== undefined || !extra.showDesktop) continue
    if (left.length < 2) left.push(extra)
    else if (right.length < 1) right.push(extra)
  }
  // "Ver más" ya ocupa un lugar a la derecha.
  if (left.length === 0 && right.length > 0) left.push(right.shift()!)
  return { left, fab, right }
}

const COLLAPSE_KEY = 'nubapay_sidebar_collapsed'
const GROUPS_KEY = 'nubapay_sidebar_closed_groups'

type Props = {
  eventTitle: string | null
  /** Slug público del evento, para copiar los links de catálogo y tickets. */
  eventSlug?: string
  basePath: string
  pathname: string
  onLogout: () => void
  workspaceMembership: 'owner' | 'staff'
  tools: OrganizerStaffTools
  /** Módulos que ofrece el evento (los habilitados a su dueño). */
  modules?: string[]
  hasMpToken?: boolean
  hasSipagoCredentials?: boolean
  hasMobbexCredentials?: boolean
  /**
   * Para un panel que no es de un evento (dueño de estacionamiento): ítems propios en vez de las
   * herramientas del evento. Sin esto, la barra es la del evento.
   */
  navItemsOverride?: NavItem[]
  /** Texto bajo el email en la tarjeta de cuenta. Por defecto, el rol en el evento. */
  accountRole?: string
  /** Tarjeta de arriba (por defecto "Evento · Cambiar de evento" → `mis-eventos`). */
  switcher?: { href: string; caption: string; hint: string; /** Cómo se llama en el menú del celular (sin esto no va). */ mobileLabel?: string }
  /** Destino de "Conectar pagos" (por defecto, los métodos de pago del evento). */
  paymentsHref?: string
  /** Destino de "Mi cuenta"; `null` lo oculta. */
  accountHref?: string | null
  /** El buscador (⌘K) recorre las herramientas del evento; fuera de un evento no se muestra. */
  showSearch?: boolean
  /** Muestra "Ver tienda" al pie de la barra (el panel del evento lo lleva en la barra superior). */
  showStoreLink?: boolean
  /** Nombres propios para las secciones (ej. "Operación" en vez de "Principal"). */
  groupLabels?: Partial<Record<NavGroup, string>>
  /** Muestra el título de cada sección aunque no sea acordeón (por defecto solo lo tienen los acordeones). */
  showGroupTitles?: boolean
  /** Grupos sin título ni plegado: sus herramientas van sueltas, separadas del grupo de arriba. */
  flatGroups?: NavGroup[]
  /** Acceso para volver a un panel superior (ej. el del estacionamiento, desde uno de sus eventos). */
  backLink?: { href: string; label: string }
  /** Panel sin cobros (acreditaciones): no muestra el aviso "Conectar pagos". */
  hidePayments?: boolean
  /** Evento de acreditación: suma el control de acceso por DNI / patente. */
  isAccreditation?: boolean
  /** Guía que abre el botón de documentación (por defecto, la del panel con `?evento=`). */
  docsHref?: string
}

export function EventOrganizerSidebar({
  eventTitle,
  eventSlug = '',
  basePath,
  pathname,
  onLogout,
  workspaceMembership,
  tools,
  modules,
  hasMpToken = false,
  hasSipagoCredentials = false,
  hasMobbexCredentials = false,
  navItemsOverride,
  accountRole,
  switcher,
  paymentsHref,
  accountHref,
  showSearch = true,
  showStoreLink = true,
  groupLabels,
  showGroupTitles = false,
  flatGroups,
  backLink,
  hidePayments = false,
  docsHref,
  isAccreditation = false,
}: Props) {
  const pubTheme = useOrganizerPublicTheme()
  const { bg: ORG_ACC, fg: ORG_INK } = useMemo(() => organizerAccentColorsFromTheme(pubTheme), [pubTheme])
  const tintedShell = pubTheme != null && pubTheme.inherit === false
  const pubBranding = tintedShell ? pubTheme.branding : null
  const brandLogo =
    typeof pubBranding?.logoUrl === 'string' && pubBranding.logoUrl.trim() !== ''
      ? pubBranding.logoUrl.trim()
      : ''
  const brandName =
    typeof pubBranding?.displayName === 'string' && pubBranding.displayName.trim() !== ''
      ? pubBranding.displayName.trim()
      : ''

  const hasAnyPaymentMethod = hasMpToken || hasSipagoCredentials || hasMobbexCredentials
  const [mpState, setMpState] = useState<'normal' | 'connected' | 'hidden'>(
    hasAnyPaymentMethod ? 'hidden' : 'normal'
  )

  useEffect(() => {
    if (hasAnyPaymentMethod && mpState === 'normal') setMpState('connected')
    if (!hasAnyPaymentMethod) setMpState('normal')
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasAnyPaymentMethod])

  const items = useMemo(
    () => navItemsOverride ?? visibleNavItems(basePath, tools, workspaceMembership, modules, { isAccreditation }),
    [navItemsOverride, basePath, tools, workspaceMembership, modules, isAccreditation],
  )

  const desktopItems = useMemo(() => items.filter(item => item.showDesktop), [items])

  /** Pestañas de cada ítem de escritorio; solo las secciones con 2 o más tienen submenú. */
  const tabsOf = useCallback(
    (item: NavItem) =>
      item.subItems
        ? item.subItems
        : item.section && tools && workspaceMembership
        ? visibleSectionTabs(item.section, { membership: workspaceMembership, tools, modules }).map(t => ({
            label: t.label,
            icon: t.icon,
            href: `${basePath}/${t.segment}`,
          }))
        : [],
    [tools, workspaceMembership, modules, basePath],
  )
  const itemTabs = useMemo(() => desktopItems.map(tabsOf), [desktopItems, tabsOf])
  const mobileBar = useMemo(() => splitMobileBar(items), [items])

  const navRef = useRef<HTMLElement>(null)
  const itemRefs = useRef<(HTMLDivElement | null)[]>([])
  const [pill, setPill] = useState({ top: 0, left: 0, width: 0, height: 0, ready: false })
  const [emailLabel, setEmailLabel] = useState('')
  /** Semilla del avatar: el nombre, igual que en la app mobile, así la cara coincide. */
  const [avatarSeed, setAvatarSeed] = useState('')
  const [moreOpen, setMoreOpen] = useState(false)
  // La documentación vive fuera del panel (/documentacion) y se abre en otra pestaña; `evento` permite volver acá.
  const docsUrl = docsHref ?? `/documentacion?evento=${encodeURIComponent(basePath.split('/').filter(Boolean).pop() ?? '')}`
  const [sheetDragY, setSheetDragY] = useState(0)
  const [profileOpen, setProfileOpen] = useState(false)
  const [copiedKey, setCopiedKey] = useState<'catalog' | 'tickets' | 'parking' | 'error' | null>(null)
  /** Submenú "Links públicos" dentro del popover del perfil. */
  const [linksOpen, setLinksOpen] = useState(false)

  /** Herramientas con pestañas (Pedidos, Catálogo…) desplegadas como acordeón en la barra. */
  // La herramienta de la página actual ya arranca desplegada (sin animación al cargar).
  const [openSections, setOpenSections] = useState<Set<string>>(() => {
    const i = desktopItems.findIndex(item => isItemActive(pathname, item))
    return new Set(i >= 0 && itemTabs[i].length > 1 ? [sectionKey(desktopItems[i])] : [])
  })
  const toggleSection = (key: string) =>
    setOpenSections(prev => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  const profileRef = useRef<HTMLDivElement>(null)
  const { catalogUrl, ticketsUrl, parkingUrl, storeUrl: publicStoreUrl } = usePublicStoreLinks(eventSlug, modules)
  /** Con barra superior, "Ver tienda" vive ahí y no se repite en la barra lateral. */
  const storeUrl = showStoreLink ? publicStoreUrl : ''
  const sheetDragStart = useRef(0)
  const sheetDragging = useRef(false)
  const navSwipeStart = useRef<{ x: number; y: number } | null>(null)
  const router = useRouter()

  // Barra plegada (solo íconos). Se recuerda por navegador; si el storage falla, arranca expandida.
  const [collapsed, setCollapsed] = useState(false)
  useEffect(() => {
    try {
      if (localStorage.getItem(COLLAPSE_KEY) === '1') queueMicrotask(() => setCollapsed(true))
    } catch {
      /* sin storage: queda expandida */
    }
  }, [])
  const toggleCollapsed = useCallback(() => {
    setCollapsed(c => {
      try {
        localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1')
      } catch {
        /* sin storage: el cambio vale solo para esta visita */
      }
      return !c
    })
  }, [])

  // Secciones plegadas (acordeón). Se recuerdan por navegador.
  const [closedGroups, setClosedGroups] = useState<Set<NavGroup>>(() => new Set(DEFAULT_CLOSED_GROUPS))
  const persistClosedGroups = (next: Set<NavGroup>) => {
    try {
      localStorage.setItem(GROUPS_KEY, JSON.stringify([...next]))
    } catch {
      /* sin storage: el cambio vale solo para esta visita */
    }
  }
  useEffect(() => {
    try {
      const raw = localStorage.getItem(GROUPS_KEY)
      if (!raw) return
      const parsed: unknown = JSON.parse(raw)
      if (!Array.isArray(parsed)) return
      const valid = parsed.filter((g): g is NavGroup => NAV_GROUPS.some(ng => ng.key === g))
      queueMicrotask(() => setClosedGroups(new Set(valid)))
    } catch {
      /* sin storage o valor inválido: quedan las de por defecto */
    }
  }, [])
  const toggleGroup = useCallback((key: NavGroup) => {
    setClosedGroups(prev => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      persistClosedGroups(next)
      return next
    })
  }, [])

  // Ancho de la barra como variable CSS, para centrar lo flotante (barras de selección) sobre el contenido.
  // En celular la barra lateral no está, así que vale 0.
  useEffect(() => {
    const root = document.documentElement
    const mq = window.matchMedia('(min-width: 768px)')
    const sync = () => root.style.setProperty('--nb-sidebar-w', mq.matches ? (collapsed ? '68px' : '264px') : '0px')
    sync()
    mq.addEventListener('change', sync)
    return () => {
      mq.removeEventListener('change', sync)
      root.style.removeProperty('--nb-sidebar-w')
    }
  }, [collapsed])

  // Atajos: "G" y la letra del ítem para navegar; "[" pliega o expande la barra.
  useEffect(() => {
    let pendingUntil = 0
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return
      if (document.querySelector('[aria-modal="true"]')) return
      const key = e.key.toLowerCase()
      if (pendingUntil > Date.now()) {
        pendingUntil = 0
        const target = items.find(i => i.shortcut === key)
        if (target) {
          e.preventDefault()
          router.push(target.href)
        }
        return
      }
      if (key === 'g') pendingUntil = Date.now() + 1200
      else if (e.key === '[' && window.matchMedia('(min-width: 768px)').matches) {
        e.preventDefault()
        toggleCollapsed()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [items, router, toggleCollapsed])

  useEffect(() => {
    const syncEmail = () => queueMicrotask(() => {
      const u = getAuthUser()
      setEmailLabel(u?.email ?? '')
      setAvatarSeed(u?.name || u?.email || '')
    })
    syncEmail()
    if (typeof window === 'undefined') return
    window.addEventListener('nubapay-auth-change', syncEmail)
    return () => window.removeEventListener('nubapay-auth-change', syncEmail)
  }, [])

  /** Secciones con ítems visibles en la barra de escritorio. */
  const desktopGroups = useMemo(
    () =>
      NAV_GROUPS.map(group => ({
        group: { ...group, label: groupLabels?.[group.key] ?? group.label },
        groupItems: desktopItems
          .map((item, index) => ({ item, index }))
          .filter(({ item }) => item.group === group.key),
      })).filter(g => g.groupItems.length > 0),
    [desktopItems, groupLabels],
  )

  /**
   * Una sección es acordeón solo con la barra expandida y si tiene más de un ítem
   * (un encabezado para un solo ítem es ruido). Plegada, se ven todos los íconos.
   */
  const isAccordion = useCallback(
    (key: NavGroup, count: number) =>
      !collapsed && count > 1 && !flatGroups?.includes(key) && NAV_GROUPS.some(g => g.key === key && g.collapsible),
    [collapsed, flatGroups],
  )

  const activeItem = desktopItems.find(item => isItemActive(pathname, item))
  const activeGroup = activeItem?.group

  // Al entrar a una herramienta (por link, atajo o buscador) se abre su sección.
  useEffect(() => {
    if (!activeGroup) return
    queueMicrotask(() =>
      setClosedGroups(prev => {
        if (!prev.has(activeGroup)) return prev
        const next = new Set(prev)
        next.delete(activeGroup)
        persistClosedGroups(next)
        return next
      }),
    )
  }, [pathname, activeGroup])

  // Al entrar a una sub-herramienta (por link, atajo o buscador) se despliega su herramienta.
  const activeSectionKey = useMemo(() => {
    const i = desktopItems.findIndex(item => isItemActive(pathname, item))
    return i >= 0 && itemTabs[i].length > 1 ? sectionKey(desktopItems[i]) : null
  }, [desktopItems, itemTabs, pathname])
  useEffect(() => {
    if (!activeSectionKey) return
    queueMicrotask(() =>
      setOpenSections(prev => (prev.has(activeSectionKey) ? prev : new Set(prev).add(activeSectionKey))),
    )
  }, [activeSectionKey])

  const groupsRef = useRef<HTMLDivElement>(null)
  const measurePill = useCallback(() => {
    const activeIndex = desktopItems.findIndex(item => isItemActive(pathname, item))
    const item = desktopItems[activeIndex]
    const count = item ? desktopItems.filter(i => i.group === item.group).length : 0
    // Sin ítem activo, o con su sección plegada: no hay tarjeta.
    if (!item || (isAccordion(item.group, count) && closedGroups.has(item.group))) {
      setPill(p => (p.ready ? { ...p, ready: false } : p))
      return
    }
    const row = itemRefs.current[activeIndex]
    const nav = navRef.current
    if (!row || !nav) return
    // Con la herramienta desplegada, la tarjeta va sobre la sub-herramienta actual.
    const expanded = itemTabs[activeIndex].length > 1 && openSections.has(sectionKey(item))
    const el =
      (expanded ? row.querySelector<HTMLElement>('[data-sub-active="true"]') : null) ??
      row.querySelector<HTMLElement>('[data-nav-main]')
    if (!el) return
    const r = el.getBoundingClientRect()
    const n = nav.getBoundingClientRect()
    const next = {
      top: Math.round(r.top - n.top + nav.scrollTop),
      left: Math.round(r.left - n.left),
      width: Math.round(r.width),
      height: Math.round(r.height),
    }
    setPill(p =>
      p.ready && p.top === next.top && p.left === next.left && p.width === next.width && p.height === next.height
        ? p
        : { ...next, ready: true },
    )
  }, [pathname, desktopItems, isAccordion, closedGroups, itemTabs, openSections])

  useEffect(() => {
    queueMicrotask(measurePill)
  }, [measurePill])

  // Mientras un acordeón se abre o cierra, los ítems de abajo se mueven: la tarjeta los sigue.
  useEffect(() => {
    const el = groupsRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => measurePill())
    ro.observe(el)
    return () => ro.disconnect()
  }, [measurePill])

  useEffect(() => {
    if (!moreOpen) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false)
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [moreOpen])

  // Popover de la card del perfil: se cierra con Esc o clic afuera.
  useEffect(() => {
    if (!profileOpen) return
    // Esc cierra primero el submenú de links y después el popover.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (linksOpen) setLinksOpen(false)
      else setProfileOpen(false)
    }
    const onDown = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onDown)
    }
  }, [profileOpen, linksOpen])

  const copyLink = async (key: 'catalog' | 'tickets' | 'parking', url: string) => {
    try {
      await navigator.clipboard.writeText(url)
      setCopiedKey(key)
    } catch {
      setCopiedKey('error')
    }
    window.setTimeout(() => setCopiedKey(k => (k === key || k === 'error' ? null : k)), 1800)
  }

  const moreOverflowActive = items.some(
    i => i !== mobileBar.fab && !mobileBar.left.includes(i) && !mobileBar.right.includes(i) && isItemActive(pathname, i),
  )

  const renderMobileTab = (item: NavItem) => {
    const active = isItemActive(pathname, item)
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-label={item.label}
        aria-current={active ? 'page' : undefined}
        className="flex min-w-0 flex-1 flex-col items-center justify-center py-3 min-h-[64px]"
        onClick={() => { if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(8) }}
      >
        <span
          className="flex items-center justify-center rounded-full transition-all duration-150 [&_svg]:size-5"
          style={
            active
              ? { background: ORG_ACC, width: 48, height: 32, color: ORG_INK }
              : { width: 48, height: 32, color: '#9CA3AF' }
          }
        >
          {item.icon}
        </span>
      </Link>
    )
  }

  const title = eventTitle

  const moreIcon = (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <circle cx="8" cy="3.5" r="1.25" fill="currentColor" />
      <circle cx="8" cy="8" r="1.25" fill="currentColor" />
      <circle cx="8" cy="12.5" r="1.25" fill="currentColor" />
    </svg>
  )

  return (
    <>
      <aside
        aria-label="Barra lateral"
        className={`hidden h-full min-h-0 shrink-0 flex-col border-r border-line bg-white pb-3 pt-4 transition-[width,padding] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none md:flex ${
          collapsed ? 'w-[68px] px-2.5' : 'w-[264px] px-3'
        }`}
      >
        {/* Marca del organizador (o de nubapay) y botón para plegar. */}
        <div className={`mb-3 flex h-8 shrink-0 items-center ${collapsed ? 'justify-center' : 'justify-between gap-2 pl-2'}`}>
          {!collapsed && (
            brandLogo ? (
              // eslint-disable-next-line @next/next/no-img-element -- URL remota de marca configurada
              <img src={brandLogo} alt={brandName || ''} className="h-[22px] w-auto max-w-[170px] object-contain object-left" />
            ) : brandName ? (
              <span className="truncate text-[15px] font-medium tracking-tight text-gray-900">{brandName}</span>
            ) : (
              <span className="flex items-center gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element -- SVG estático del símbolo */}
                <img src="/simbolo-nubapay.svg" alt="" aria-hidden width={17} height={14} className="h-[14px] w-auto" />
                {/* eslint-disable-next-line @next/next/no-img-element -- SVG estático del logo */}
                <img src="/logo-nubapay.svg" alt="nubapay" width={66} height={22} className="h-[22px] w-auto" />
              </span>
            )
          )}
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={collapsed ? 'Expandir barra lateral' : 'Plegar barra lateral'}
            title={collapsed ? 'Expandir  [' : 'Plegar  ['}
            className="flex size-8 shrink-0 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-50 hover:text-gray-700 focus-visible:outline-2 focus-visible:outline-gray-900"
          >
            {collapsed ? <PanelLeftOpen size={16} strokeWidth={1.75} /> : <PanelLeftClose size={16} strokeWidth={1.75} />}
          </button>
        </div>

        {backLink && (
          <Link
            href={backLink.href}
            title={collapsed ? backLink.label : undefined}
            aria-label={collapsed ? backLink.label : undefined}
            className={`mb-2 flex h-9 shrink-0 items-center gap-2 rounded-[10px] text-[13px] font-medium text-gray-600 transition-colors hover:bg-gray-50 hover:text-gray-900 ${
              collapsed ? 'justify-center' : 'pl-[11px] pr-2'
            }`}
          >
            <ArrowLeft size={15} strokeWidth={2} aria-hidden />
            {!collapsed && <span className="truncate">{backLink.label}</span>}
          </Link>
        )}

        {/* Selector de evento: muestra el evento activo y lleva a la lista para cambiarlo. */}
        {(() => {
          const myEventsHref = switcher?.href ?? `${basePath}/mis-eventos`
          const myEventsActive = isRouteActive(pathname, myEventsHref)
          const hint = switcher?.hint ?? 'Cambiar de evento'
          return (
            <Link
              href={myEventsHref}
              title={collapsed ? `${title ?? 'Mis eventos'} · ${hint}` : hint}
              aria-label={collapsed ? `${title ?? 'Mis eventos'}, ${hint.toLowerCase()}` : undefined}
              className={`group mb-2 flex shrink-0 items-center gap-2.5 rounded-xl border bg-white shadow-card transition-[border-color,box-shadow] hover:shadow-[0_2px_8px_-2px_rgba(16,24,40,0.12)] ${
                collapsed ? 'justify-center p-1.5' : 'p-2 pr-2.5'
              } ${myEventsActive ? 'border-gray-300' : 'border-line hover:border-gray-300'}`}
            >
              <span
                className="flex size-8 shrink-0 items-center justify-center rounded-lg text-[13px] font-medium"
                style={{ background: ORG_ACC, color: ORG_INK }}
                aria-hidden
              >
                {title ? title.trim().charAt(0).toUpperCase() : <LayoutGrid size={14} strokeWidth={2} />}
              </span>
              {!collapsed && (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[11px] font-medium text-gray-400">{switcher?.caption ?? (title ? 'Evento' : 'Organizer')}</span>
                    <span className="block truncate text-[13px] font-medium text-gray-900">{title ?? 'Mis eventos'}</span>
                  </span>
                  <ChevronsUpDown
                    size={15}
                    strokeWidth={1.75}
                    className="shrink-0 text-gray-400 transition-colors group-hover:text-gray-700"
                    aria-hidden
                  />
                </>
              )}
            </Link>
          )
        })()}

        {showSearch && (
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event(OPEN_COMMAND_EVENT))}
          aria-label={collapsed ? 'Buscar y comandos' : undefined}
          title={collapsed ? 'Buscar  ⌘K' : undefined}
          className={`group mb-4 flex h-9 shrink-0 items-center gap-2.5 rounded-[10px] text-[13px] text-gray-500 transition-colors hover:bg-gray-50 hover:text-gray-900 ${
            collapsed ? 'justify-center' : 'pl-[13px] pr-2'
          }`}
        >
          <Search size={15} strokeWidth={1.75} aria-hidden />
          {!collapsed && (
            <>
              <span className="flex-1 text-left">Buscar…</span>
              <Kbd>⌘K</Kbd>
            </>
          )}
        </button>
        )}

        <nav
          ref={navRef}
          aria-label="Herramientas del evento"
          className="relative flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {/* Indicador del ítem activo: tarjeta blanca que se desliza entre ítems. */}
          <div
            className="pointer-events-none absolute rounded-[10px] bg-surface-active"
            style={{
              top: pill.top,
              left: pill.left,
              width: pill.width,
              height: pill.height,
              opacity: pill.ready ? 1 : 0,
              transition: pill.ready
                ? ['top', 'left', 'width', 'height'].map(p => `${p} 240ms cubic-bezier(0.22,1,0.36,1)`).join(', ') + ', opacity 150ms'
                : 'none',
            }}
            aria-hidden
          />

          <div ref={groupsRef}>
            {desktopGroups.map(({ group, groupItems }, groupIndex) => {
              const accordion = isAccordion(group.key, groupItems.length)
              const open = !accordion || !closedGroups.has(group.key)
              const panelId = `nav-group-${group.key}`
              const links = groupItems.map(({ item, index }) => {
                const active = isItemActive(pathname, item)
                const tabs = itemTabs[index]
                // También con la barra plegada: las sub-herramientas se ven como íconos.
                const accordion = tabs.length > 1
                const key = sectionKey(item)
                const open = accordion && openSections.has(key)
                const subId = `nav-sub-${key}`
                return (
                  <div
                    key={item.href}
                    ref={el => { itemRefs.current[index] = el }}
                    // 4px entre herramientas de la misma sección.
                    className="not-first:mt-1"
                  >
                    {(() => {
                      const rowClass = `group/item relative z-10 flex h-9 w-full items-center gap-2.5 rounded-[10px] text-left text-[13px] transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gray-900 ${
                        collapsed ? 'justify-center' : 'pl-[7px] pr-2'
                      } ${active ? 'font-medium text-gray-900' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'}`
                      const content = (
                        <>
                          {/* El ícono activo va sobre el color de marca: funciona con cualquier acento. */}
                          <span
                            className={`flex size-[22px] shrink-0 items-center justify-center rounded-md transition-colors [&_svg]:size-[15px] ${
                              active ? '' : 'text-gray-400 group-hover/item:text-gray-600'
                            }`}
                            style={active ? { background: ORG_ACC, color: ORG_INK } : undefined}
                          >
                            {item.icon}
                          </span>
                          {!collapsed && <span className="min-w-0 flex-1 truncate">{item.label}</span>}
                          {!collapsed && item.shortcut && (
                            <span
                              className="flex gap-0.5 opacity-0 transition-opacity group-hover/item:opacity-100 group-focus-visible/item:opacity-100"
                              aria-hidden
                            >
                              <Kbd>G</Kbd>
                              <Kbd>{item.shortcut.toUpperCase()}</Kbd>
                            </span>
                          )}
                          {accordion && !collapsed && (
                            <ChevronRight
                              size={14}
                              strokeWidth={1.75}
                              className={`shrink-0 transition-[transform,color] duration-200 motion-reduce:transition-none ${
                                open ? 'rotate-90 text-gray-500' : 'text-gray-300 group-hover/item:text-gray-500'
                              }`}
                              aria-hidden
                            />
                          )}
                        </>
                      )
                      // Con sub-herramientas, la fila entera despliega la lista: se elige antes de entrar.
                      return accordion ? (
                        <button
                          type="button"
                          data-nav-main
                          data-tour={item.tourId}
                          onClick={() => toggleSection(key)}
                          aria-expanded={open}
                          aria-controls={subId}
                          aria-label={collapsed ? item.label : undefined}
                          title={collapsed ? item.label : undefined}
                          className={rowClass}
                        >
                          {content}
                        </button>
                      ) : (
                        <Link
                          href={item.href}
                          data-nav-main
                          data-tour={item.tourId}
                          aria-current={active ? 'page' : undefined}
                          aria-label={collapsed ? item.label : undefined}
                          title={collapsed ? item.label : undefined}
                          className={rowClass}
                        >
                          {content}
                        </Link>
                      )
                    })()}
                    {accordion && (
                      <div
                        id={subId}
                        inert={!open}
                        className={`grid transition-[grid-template-rows] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                          open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                        }`}
                      >
                        <ul aria-label={item.label} className={`min-h-0 space-y-1 overflow-hidden ${collapsed ? '' : 'pl-[37px]'}`}>
                          {tabs.map((tab, ti) => {
                            const current = isRouteActive(pathname, tab.href)
                            return (
                              <li
                                key={tab.href}
                                className={collapsed ? (ti === 0 ? 'pt-1' : undefined) : cn(
                                  // Conector en árbol: baja desde el ícono de la herramienta (x = 18px) y dobla con una
                                  // curva hacia cada sub-herramienta. La lista tiene pl-[37px], así que x = 18 queda en -19px.
                                  "relative before:pointer-events-none before:absolute before:left-[-19px] before:w-[18px] before:rounded-bl-[8px] before:border-b before:border-l before:border-[#dcdcd6] before:content-['']",
                                  ti === 0 ? 'pt-1 before:top-[-7px] before:h-[27px]' : 'before:top-[-4px] before:h-[20px]',
                                  // Mientras sigan sub-herramientas abajo, la línea vertical continúa.
                                  ti < tabs.length - 1 &&
                                    "after:pointer-events-none after:absolute after:bottom-0 after:left-[-19px] after:top-[10px] after:border-l after:border-[#dcdcd6] after:content-['']",
                                )}
                              >
                                {/* Punto al final de la curva: marca la sub-herramienta activa. */}
                                {current && !collapsed && (
                                  <span
                                    aria-hidden
                                    className={`pointer-events-none absolute left-[-5px] z-20 size-[7px] rounded-full ${
                                      ti === 0 ? 'top-[16.5px]' : 'top-[12.5px]'
                                    }`}
                                    style={{ background: ORG_ACC }}
                                  />
                                )}
                                <Link
                                  href={tab.href}
                                  data-sub-active={current ? 'true' : undefined}
                                  aria-current={current ? 'page' : undefined}
                                  aria-label={collapsed ? tab.label : undefined}
                                  title={collapsed ? tab.label : undefined}
                                  className={`group/sub relative z-10 flex h-8 items-center gap-2 rounded-[8px] text-[13px] ${collapsed ? 'justify-center' : 'pl-3 pr-2'} transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gray-900 ${
                                    current ? 'font-medium text-gray-900' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'
                                  }`}
                                >
                                  <tab.icon
                                    size={14}
                                    strokeWidth={1.75}
                                    className={`shrink-0 ${current ? 'text-gray-700' : 'text-gray-400 group-hover/sub:text-gray-600'}`}
                                    aria-hidden
                                  />
                                  {!collapsed && <span className="min-w-0 flex-1 truncate">{tab.label}</span>}
                                </Link>
                              </li>
                            )
                          })}
                        </ul>
                      </div>
                    )}
                  </div>
                )
              })

              // Barra plegada o sección de un solo ítem: sin encabezado, separada por una línea.
              if (!accordion) {
                return (
                  <div
                    key={group.key}
                    role="group"
                    aria-label={group.label}
                    // Sin títulos, los grupos van seguidos: la misma separación (4px) que entre herramientas.
                    className={groupIndex > 0 ? (showGroupTitles && !collapsed && !flatGroups?.includes(group.key) ? 'mt-3' : 'mt-1') : ''}
                  >
                    {showGroupTitles && !collapsed && !flatGroups?.includes(group.key) && (
                      <p className="flex h-7 items-center pl-[10px] text-[11px] font-medium text-gray-400">{group.label}</p>
                    )}
                    {links}
                  </div>
                )
              }

              const hidesActive = !open && activeGroup === group.key
              return (
                <div key={group.key} className={groupIndex > 0 ? 'mt-3' : ''}>
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.key)}
                    aria-expanded={open}
                    aria-controls={panelId}
                    className="group/head flex h-7 w-full items-center gap-1.5 rounded-lg pl-[10px] pr-2 text-[11px] font-medium text-gray-400 transition-colors hover:text-gray-700 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gray-900"
                  >
                    <span className="flex-1 text-left">{group.label}</span>
                    {/* Plegada con la herramienta actual adentro: un punto lo recuerda. */}
                    {hidesActive && (
                      <span className="size-1.5 rounded-full" style={{ background: ORG_ACC }} aria-hidden />
                    )}
                    {!open && <span className="tabular-nums text-gray-300" aria-hidden>{groupItems.length}</span>}
                    <ChevronDown
                      size={14}
                      strokeWidth={1.75}
                      className={`shrink-0 transition-transform duration-200 motion-reduce:transition-none ${open ? '' : '-rotate-90'}`}
                      aria-hidden
                    />
                  </button>
                  <div
                    className="grid transition-[grid-template-rows] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
                    style={{ gridTemplateRows: open ? '1fr' : '0fr' }}
                  >
                    <div id={panelId} role="group" aria-label={group.label} inert={!open} className="min-h-0 overflow-hidden">
                      {links}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </nav>

        <div className="mt-2 flex shrink-0 flex-col gap-1">
          {/* Aviso para conectar un medio de pago: desaparece solo una vez conectado. */}
          {!hidePayments && <div
            className="overflow-hidden"
            style={{
              maxHeight: mpState === 'hidden' ? 0 : 80,
              opacity: mpState === 'hidden' ? 0 : 1,
              paddingBottom: mpState === 'hidden' ? 0 : 4,
              transition: mpState === 'hidden'
                ? 'max-height 0.6s ease, opacity 0.5s ease, padding-bottom 0.6s ease'
                : 'none',
            }}
          >
            <Link
              href={paymentsHref ?? `${basePath}/metodos-pago`}
              aria-label={collapsed ? (mpState === 'connected' ? 'Pagos conectados' : 'Conectar pagos') : undefined}
              title={collapsed ? (mpState === 'connected' ? 'Pagos conectados' : 'Conectar pagos') : undefined}
              className={`group flex w-full items-center gap-2.5 rounded-xl border text-[13px] font-medium transition-colors ${
                collapsed ? 'h-9 justify-center' : 'px-3 py-2'
              } ${
                mpState === 'connected'
                  ? 'border-green-200 bg-green-50 text-green-700 hover:bg-green-100'
                  : 'border-[#009EE3]/20 bg-[#009EE3]/5 text-[#007DBE] hover:bg-[#009EE3]/10'
              }`}
              style={mpState === 'connected' ? { animation: 'mp-connected-pop 0.4s cubic-bezier(0.34,1.56,0.64,1) both' } : undefined}
              onAnimationEnd={() => { if (mpState === 'connected') setMpState('hidden') }}
            >
              <style>{`
                @keyframes mp-connected-pop {
                  0%   { transform: scale(0.95); opacity: 0.7; }
                  60%  { transform: scale(1.03); }
                  100% { transform: scale(1);    opacity: 1; }
                }
              `}</style>
              {mpState === 'connected' ? (
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="shrink-0" aria-hidden>
                  <circle cx="7" cy="7" r="6.5" fill="#22c55e" />
                  <path d="M4 7l2 2 4-4" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              ) : (
                <Landmark size={16} strokeWidth={1.75} className="shrink-0" aria-hidden />
              )}
              {!collapsed && (
                <>
                  <span className="flex-1">{mpState === 'connected' ? 'Pagos conectados' : 'Conectar pagos'}</span>
                  {mpState !== 'connected' && (
                    <ArrowRight
                      size={14}
                      strokeWidth={2}
                      className="shrink-0 opacity-60 transition-transform group-hover:translate-x-0.5"
                      aria-hidden
                    />
                  )}
                </>
              )}
            </Link>
          </div>}

          {storeUrl && (
            <a
              href={storeUrl}
              target="_blank"
              rel="noopener"
              aria-label={collapsed ? 'Ver la tienda pública (pestaña nueva)' : undefined}
              title={collapsed ? 'Ver la tienda pública' : storeUrl}
              className={`group flex h-9 items-center gap-2.5 rounded-[10px] text-[13px] text-gray-600 transition-colors hover:bg-gray-50 hover:text-gray-900 ${
                collapsed ? 'justify-center' : 'pl-[7px] pr-2'
              }`}
            >
              <span className="flex size-[22px] shrink-0 items-center justify-center text-gray-400 group-hover:text-gray-600">
                <Store size={15} strokeWidth={1.75} aria-hidden />
              </span>
              {!collapsed && (
                <>
                  <span className="flex-1 truncate">Ver tienda</span>
                  <ArrowUpRight size={13} className="text-gray-300 transition-colors group-hover:text-gray-500" aria-hidden />
                </>
              )}
            </a>
          )}
        </div>

        <div ref={profileRef} className="relative mt-2 shrink-0">
          {profileOpen && (
            <div
              role="menu"
              aria-label="Menú de la cuenta"
              className={`absolute z-30 rounded-xl border border-gray-200/80 bg-white p-1 shadow-[0_12px_32px_-8px_rgba(16,24,40,0.22),0_2px_6px_rgba(16,24,40,0.06)] ${
                collapsed ? 'bottom-0 left-full ml-2 w-64 origin-bottom-left' : 'bottom-full left-0 right-0 mb-1.5 origin-bottom'
              }`}
              style={{ animation: 'profile-pop 140ms cubic-bezier(0.22,1,0.36,1) backwards' }}
            >
              <style>{`
                @keyframes profile-pop {
                  from { opacity: 0; transform: translateY(4px) scale(0.98); }
                  to   { opacity: 1; transform: translateY(0) scale(1); }
                }
                @media (prefers-reduced-motion: reduce) {
                  [role="menu"] { animation: none !important; }
                }
              `}</style>
              {collapsed && emailLabel && (
                <p className="truncate px-2.5 pb-1.5 pt-1 text-[11px] text-gray-400" title={emailLabel}>{emailLabel}</p>
              )}
              {accountHref !== null && (
                <ProfileMenuLink href={accountHref ?? `${basePath}/cuenta`} onClick={() => setProfileOpen(false)} icon={<User size={15} strokeWidth={1.75} />}>
                  Mi cuenta
                </ProfileMenuLink>
              )}
              <ProfileMenuButton
                icon={<BookOpen size={15} strokeWidth={1.75} />}
                trailing={<ArrowUpRight size={13} className="text-gray-300" aria-hidden />}
                onClick={() => { setProfileOpen(false); window.open(docsUrl, '_blank', 'noopener') }}
              >
                Documentación
              </ProfileMenuButton>
              <ProfileMenuButton
                icon={<Keyboard size={15} strokeWidth={1.75} />}
                trailing={<Kbd>?</Kbd>}
                onClick={() => { setProfileOpen(false); window.dispatchEvent(new Event(OPEN_SHORTCUTS_EVENT)) }}
              >
                Atajos de teclado
              </ProfileMenuButton>
              <ProfileMenuButton
                icon={<LifeBuoy size={15} strokeWidth={1.75} />}
                trailing={<ArrowUpRight size={13} className="text-gray-300" aria-hidden />}
                onClick={() => {
                  setProfileOpen(false)
                  // Centro de ayuda público, en otra pestaña (igual que la documentación) para no perder el panel.
                  window.open('/ayuda', '_blank', 'noopener')
                }}
              >
                Ayuda y soporte
              </ProfileMenuButton>

              {(catalogUrl || ticketsUrl || parkingUrl) && (
                <>
                  <div className="my-1 h-px bg-gray-100" aria-hidden />
                  {/* Links públicos: un solo ítem que abre un segundo popover para copiarlos. */}
                  <div className="relative">
                    <button
                      type="button"
                      role="menuitem"
                      aria-haspopup="menu"
                      aria-expanded={linksOpen}
                      onClick={() => setLinksOpen(o => !o)}
                      className={`${profileItemClass} ${linksOpen ? 'bg-gray-100 text-gray-900' : ''}`}
                    >
                      <span className="shrink-0 text-gray-400" aria-hidden><Link2 size={15} strokeWidth={1.75} /></span>
                      <span className="flex-1 truncate">Links públicos</span>
                      <ChevronRight
                        size={14}
                        strokeWidth={1.75}
                        className={`shrink-0 transition-colors ${linksOpen ? 'text-gray-700' : 'text-gray-300'}`}
                        aria-hidden
                      />
                    </button>
                    {linksOpen && (
                      <div
                        role="menu"
                        aria-label="Links públicos"
                        className="absolute bottom-0 left-full z-40 ml-2 w-72 origin-bottom-left rounded-xl border border-gray-200/80 bg-white p-1 shadow-[0_12px_32px_-8px_rgba(16,24,40,0.22),0_2px_6px_rgba(16,24,40,0.06)]"
                        style={{ animation: 'profile-pop 140ms cubic-bezier(0.22,1,0.36,1) backwards' }}
                      >
                        <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-medium text-gray-400">Tocá un link para copiarlo</p>
                        {([
                          { key: 'catalog', label: 'Catálogo', url: catalogUrl, icon: <Package size={15} strokeWidth={1.75} /> },
                          { key: 'tickets', label: 'Tickets', url: ticketsUrl, icon: <Ticket size={15} strokeWidth={1.75} /> },
                          { key: 'parking', label: 'Parking', url: parkingUrl, icon: <ParkingSquare size={15} strokeWidth={1.75} /> },
                        ] as const)
                          .filter(l => l.url)
                          .map(l => {
                            const copied = copiedKey === l.key
                            return (
                              <button
                                key={l.key}
                                type="button"
                                role="menuitem"
                                onClick={() => void copyLink(l.key, l.url)}
                                title={l.url}
                                className="group/link flex w-full items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-left transition-colors hover:bg-gray-100 focus-visible:bg-gray-100 focus-visible:outline-none"
                              >
                                <span className="shrink-0 text-gray-400" aria-hidden>{l.icon}</span>
                                <span className="min-w-0 flex-1">
                                  <span className="block text-[13px] text-gray-700 group-hover/link:text-gray-900">
                                    {copied ? 'Link copiado' : l.label}
                                  </span>
                                  <span className="block truncate text-[11px] text-gray-400">
                                    {l.url.replace(/^https?:\/\//, '')}
                                  </span>
                                </span>
                                {copied ? (
                                  <Check size={14} strokeWidth={2} className="shrink-0 text-green-600" aria-hidden />
                                ) : (
                                  <Copy size={14} strokeWidth={1.75} className="shrink-0 text-gray-300 transition-colors group-hover/link:text-gray-500" aria-hidden />
                                )}
                              </button>
                            )
                          })}
                        {copiedKey === 'error' && (
                          <p className="px-2.5 pb-1 text-[11px] text-red-600">No se pudo copiar el link.</p>
                        )}
                      </div>
                    )}
                  </div>
                </>
              )}

              <div className="my-1 h-px bg-gray-100" aria-hidden />
              <ProfileMenuButton
                icon={<LogOut size={15} strokeWidth={1.75} />}
                onClick={() => { setProfileOpen(false); onLogout() }}
              >
                Cerrar sesión
              </ProfileMenuButton>
            </div>
          )}

          <button
            type="button"
            onClick={() => { setLinksOpen(false); setProfileOpen(o => !o) }}
            aria-haspopup="menu"
            aria-expanded={profileOpen}
            aria-label={collapsed ? `Cuenta: ${emailLabel}` : undefined}
            title={collapsed ? emailLabel : undefined}
            // Mismo borde y sombra que la tarjeta del evento de arriba.
            className={`group flex w-full items-center gap-2.5 rounded-xl border bg-white text-left shadow-card transition-[border-color,box-shadow] hover:shadow-[0_2px_8px_-2px_rgba(16,24,40,0.12)] ${
              collapsed ? 'justify-center p-1.5' : 'p-1.5 pr-2'
            } ${profileOpen ? 'border-gray-300' : 'border-line hover:border-gray-300'}`}
          >
            <FaceAvatar seed={avatarSeed} size={28} />
            {!collapsed && (
              <>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12px] font-medium text-gray-700 group-hover:text-gray-900" title={emailLabel}>
                    {emailLabel || '…'}
                  </span>
                  <span className="block text-[11px] text-gray-400">
                    {accountRole ?? (workspaceMembership === 'owner' ? 'Dueño del evento' : 'Equipo')}
                  </span>
                </span>
                <ChevronsUpDown
                  size={15}
                  strokeWidth={1.75}
                  className={`shrink-0 transition-colors ${profileOpen ? 'text-gray-700' : 'text-gray-400 group-hover:text-gray-700'}`}
                  aria-hidden
                />
              </>
            )}
          </button>
        </div>
      </aside>

      {/* mejora 1: swipe-up sobre la barra abre "Ver más" */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-50 overflow-visible bg-white border-t border-gray-100"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        aria-label="Navegación principal"
        onTouchStart={e => {
          navSwipeStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }
        }}
        onTouchEnd={e => {
          if (!navSwipeStart.current) return
          const dx = Math.abs(e.changedTouches[0].clientX - navSwipeStart.current.x)
          const dy = navSwipeStart.current.y - e.changedTouches[0].clientY
          navSwipeStart.current = null
          if (dy > 50 && dx < 40 && !moreOpen) {
            if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(8)
            setMoreOpen(true)
          }
        }}
      >
        {/* Dos mitades iguales: el escáner queda siempre en el centro, tenga cada lado los accesos que tenga. */}
        <div className="mx-auto flex min-h-[68px] w-full max-w-[30rem] items-end overflow-visible px-1 pt-1">
          <div className={mobileBar.fab ? 'flex min-w-0 flex-1' : 'contents'}>{mobileBar.left.map(renderMobileTab)}</div>
          {mobileBar.fab && (
            <div
              className="relative z-10 flex w-[4.75rem] shrink-0 flex-col items-center justify-end overflow-visible pb-1"
              style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) * 0.5 + 4px)' }}
            >
              <Link
                href={mobileBar.fab.href}
                data-tour={mobileBar.fab.tourId}
                className="flex flex-col items-center gap-1 -mt-7 transition-colors"
                style={{ color: ORG_INK }}
                aria-label={mobileBar.fab.label}
                onClick={() => { if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(8) }}
              >
                <span className="relative">
                  <span
                    className="relative flex size-[60px] shrink-0 items-center justify-center rounded-full [&_svg]:size-6 border-4 shadow-lg transition-transform active:scale-95"
                    style={{
                      backgroundColor: ORG_ACC,
                      color: ORG_INK,
                      borderColor: '#fff',
                      boxShadow: isItemActive(pathname, mobileBar.fab)
                        ? `0 0 0 3px color-mix(in srgb, ${ORG_ACC} 40%, transparent), 0 4px 12px rgba(0,0,0,0.18)`
                        : undefined,
                    }}
                  >
                    {mobileBar.fab.icon}
                  </span>
                </span>
              </Link>
            </div>
          )}
          <div className={mobileBar.fab ? 'flex min-w-0 flex-1' : 'contents'}>
            {mobileBar.right.map(renderMobileTab)}
            <button
              type="button"
              onClick={() => {
                if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(8)
                setMoreOpen(true)
              }}
              className="flex min-w-0 flex-1 flex-col items-center justify-center py-3 min-h-[64px]"
              aria-expanded={moreOpen}
              aria-haspopup="dialog"
              aria-label="Ver más herramientas"
            >
              <span className="relative flex items-center justify-center">
                <span
                  className="flex items-center justify-center rounded-full transition-all duration-150 [&_svg]:size-5"
                  style={
                    moreOverflowActive
                      ? { background: ORG_ACC, width: 48, height: 32, color: ORG_INK }
                      : { width: 48, height: 32, color: '#9CA3AF' }
                  }
                >
                  {moreIcon}
                </span>
                {moreOverflowActive && (
                  <span
                    className="absolute top-0 right-0 size-[7px] rounded-full border border-white"
                    style={{ backgroundColor: ORG_INK }}
                    aria-hidden
                  />
                )}
              </span>
            </button>
          </div>
        </div>
      </nav>

      {moreOpen && (
        <>
          <button
            type="button"
            className="md:hidden fixed inset-0 z-[60] bg-black/45"
            aria-label="Cerrar menú"
            onClick={() => { setMoreOpen(false); setSheetDragY(0) }}
          />
          {/* mejora 4: swipe-to-dismiss en el bottom sheet */}
          <div
            className="md:hidden fixed bottom-0 left-0 right-0 z-[61] max-h-[min(78vh,520px)] flex flex-col rounded-t-2xl bg-white shadow-[0_-8px_40px_rgba(0,0,0,0.12)] pt-2"
            style={{
              paddingBottom: 'max(env(safe-area-inset-bottom, 12px), 12px)',
              transform: `translateY(${sheetDragY}px)`,
              transition: sheetDragging.current ? 'none' : 'transform 300ms cubic-bezier(0.32,0.72,0,1)',
            }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="organizer-more-menu-title"
            onTouchStart={e => {
              sheetDragStart.current = e.touches[0].clientY
              sheetDragging.current = true
            }}
            onTouchMove={e => {
              const dy = Math.max(0, e.touches[0].clientY - sheetDragStart.current)
              setSheetDragY(dy)
            }}
            onTouchEnd={() => {
              sheetDragging.current = false
              if (sheetDragY > 80) {
                setMoreOpen(false)
                setSheetDragY(0)
              } else {
                setSheetDragY(0)
              }
            }}
          >
            <div className="mx-auto mb-3 h-1 w-10 shrink-0 rounded-full bg-gray-200 cursor-grab" aria-hidden />
            <div className="px-4 pb-2 flex items-center justify-between shrink-0 border-b border-gray-100">
              <h2 id="organizer-more-menu-title" className="text-sm font-medium text-gray-900">
                Herramientas
              </h2>
              <button
                type="button"
                onClick={() => { setMoreOpen(false); setSheetDragY(0) }}
                className="rounded-full px-3 py-1.5 text-xs font-medium text-gray-500 hover:bg-gray-100 hover:text-gray-900"
              >
                Cerrar
              </button>
            </div>
            <nav className="overflow-y-auto px-2 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <ul className="flex flex-col gap-0.5">
                {backLink && (
                  <li className="mb-1 border-b border-gray-100 pb-1">
                    <Link
                      href={backLink.href}
                      onClick={() => { setMoreOpen(false); setSheetDragY(0) }}
                      className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
                    >
                      <span className="text-gray-400"><ArrowLeft size={16} strokeWidth={2} aria-hidden /></span>
                      {backLink.label}
                    </Link>
                  </li>
                )}
                {/* La tarjeta para cambiar de evento solo está en la barra de escritorio. */}
                {(!switcher || switcher.mobileLabel) && (
                  <li className="mb-1 border-b border-gray-100 pb-1">
                    <Link
                      href={switcher?.href ?? `${basePath}/mis-eventos`}
                      onClick={() => { setMoreOpen(false); setSheetDragY(0) }}
                      className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
                    >
                      <span className="text-gray-400"><LayoutGrid size={16} strokeWidth={1.75} aria-hidden /></span>
                      {switcher?.mobileLabel ?? 'Mis eventos'}
                    </Link>
                  </li>
                )}
                {items.map(item => {
                  const active = isItemActive(pathname, item)
                  const subTabs = tabsOf(item)
                  // Sin pestañas en las páginas, las sub-herramientas se eligen desde acá.
                  if (subTabs.length > 1) {
                    return (
                      <li key={`more-${item.href}`} className="mt-1">
                        <p className="flex items-center gap-3 px-3 pb-1 pt-2 text-[12px] font-medium text-gray-400">
                          {item.label}
                        </p>
                        <ul className="flex flex-col gap-0.5">
                          {subTabs.map(tab => {
                            const current = isRouteActive(pathname, tab.href)
                            return (
                              <li key={`more-${tab.href}`}>
                                <Link
                                  href={tab.href}
                                  aria-current={current ? 'page' : undefined}
                                  onClick={() => { setMoreOpen(false); setSheetDragY(0) }}
                                  className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition-colors ${
                                    current ? 'bg-gray-100 font-medium text-gray-900' : 'text-gray-700 hover:bg-gray-50'
                                  }`}
                                >
                                  <tab.icon
                                    size={16}
                                    strokeWidth={1.75}
                                    className={current ? 'text-gray-900' : 'text-gray-400'}
                                    aria-hidden
                                  />
                                  {tab.label}
                                </Link>
                              </li>
                            )
                          })}
                        </ul>
                      </li>
                    )
                  }
                  return (
                    <li key={`more-${item.href}`}>
                      <Link
                        href={item.href}
                        onClick={() => { setMoreOpen(false); setSheetDragY(0) }}
                        className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition-colors ${
                          active ? 'bg-gray-100 font-medium text-gray-900' : 'text-gray-700 hover:bg-gray-50'
                        }`}
                      >
                        <span className={active ? 'text-gray-900' : 'text-gray-400'}>{item.icon}</span>
                        {item.label}
                      </Link>
                    </li>
                  )
                })}
                <li className="mt-1 border-t border-gray-100 pt-1">
                  <a
                    href={docsUrl}
                    target="_blank"
                    rel="noopener"
                    onClick={() => { setMoreOpen(false); setSheetDragY(0) }}
                    className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-gray-700 transition-colors hover:bg-gray-50"
                  >
                    <span className="text-gray-400">
                      <BookOpen size={16} strokeWidth={1.75} aria-hidden />
                    </span>
                    Documentación
                    <ArrowUpRight size={14} className="ml-auto text-gray-300" aria-hidden />
                  </a>
                </li>
              </ul>
            </nav>
          </div>
        </>
      )}
    </>
  )
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="rounded-md border border-gray-200 bg-gray-50 px-1.5 font-sans text-[10px] font-medium text-gray-400">
      {children}
    </kbd>
  )
}

const profileItemClass =
  'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-left text-[13px] text-gray-700 transition-colors hover:bg-gray-100 hover:text-gray-900 focus-visible:bg-gray-100 focus-visible:outline-none'

function ProfileMenuButton({
  icon,
  trailing,
  onClick,
  title,
  children,
}: {
  icon: React.ReactNode
  trailing?: React.ReactNode
  onClick: () => void
  title?: string
  children: React.ReactNode
}) {
  return (
    <button type="button" role="menuitem" onClick={onClick} title={title} className={profileItemClass}>
      <span className="shrink-0 text-gray-400" aria-hidden>{icon}</span>
      <span className="flex-1 truncate">{children}</span>
      {trailing}
    </button>
  )
}

function ProfileMenuLink({
  href,
  icon,
  onClick,
  children,
}: {
  href: string
  icon: React.ReactNode
  onClick?: () => void
  children: React.ReactNode
}) {
  return (
    <Link href={href} role="menuitem" onClick={onClick} className={profileItemClass}>
      <span className="shrink-0 text-gray-400" aria-hidden>{icon}</span>
      <span className="flex-1 truncate">{children}</span>
    </Link>
  )
}
