import { WORKSPACE_SECTION_HUBS, WORKSPACE_SECTIONS, type WorkspaceSectionKey } from '@/lib/organizerWorkspaceSections'

/** Un paso de la ubicación ("Cobros / Métodos de pago"). Sin `href`, es texto (la página actual o una sección sin página propia). */
export type Crumb = { label: string; href?: string }

const SECTION_LABELS: Record<WorkspaceSectionKey, string> = {
  pedidos: 'Pedidos',
  parking: 'Parking',
  catalogo: 'Catálogo',
  clientes: 'Clientes',
  cobros: 'Cobros',
  configuracion: 'Configuración',
}

/** Herramientas sueltas (sin sección). */
const STANDALONE: Record<string, string> = {
  resumen: 'Dashboard',
  escaner: 'Escáner',
  equipo: 'Equipo',
  cuenta: 'Cuenta',
  'puntos-de-retiro': 'Puntos de retiro',
  'mis-eventos': 'Mis eventos',
}

/** Páginas que cuelgan de una herramienta (los proveedores de pago, el detalle de un arrepentimiento). */
const CHILD_LABELS: Record<string, Record<string, string>> = {
  'metodos-pago': { mercadopago: 'Mercado Pago', mobbex: 'Mobbex', sipago: 'Sipago' },
}

function sectionOf(segment: string): { section: WorkspaceSectionKey; label: string } | null {
  for (const [section, tabs] of Object.entries(WORKSPACE_SECTIONS) as [WorkspaceSectionKey, typeof WORKSPACE_SECTIONS[WorkspaceSectionKey]][]) {
    const tab = tabs.find(t => t.segment === segment)
    if (tab) return { section, label: tab.label }
  }
  return null
}

/**
 * En qué página del panel del evento estás, como pasos: la sección, la herramienta y, si hay, la página
 * de adentro. Los pasos con página propia son links (para volver); el último es la página actual.
 * Devuelve [] fuera del panel de un evento.
 */
export function organizerBreadcrumb(pathname: string, basePath: string): Crumb[] {
  if (!pathname.startsWith(`${basePath}/`)) return []
  const [first, second] = pathname.slice(basePath.length + 1).split('/').filter(Boolean)
  if (!first) return []

  // La página de entrada de una sección (Cobros).
  const hubSection = (Object.keys(WORKSPACE_SECTION_HUBS) as WorkspaceSectionKey[]).find(
    k => WORKSPACE_SECTION_HUBS[k] === first,
  )
  if (hubSection) return [{ label: SECTION_LABELS[hubSection] }]

  if (first === 'marca') return [{ label: 'Cuenta', href: `${basePath}/cuenta` }, { label: 'Marca y dominios' }]
  if (STANDALONE[first]) return [{ label: STANDALONE[first] }]

  const found = sectionOf(first)
  if (!found) return []
  const hub = WORKSPACE_SECTION_HUBS[found.section]
  const sectionCrumb: Crumb = { label: SECTION_LABELS[found.section], href: hub ? `${basePath}/${hub}` : undefined }
  // Sección y herramienta con el mismo nombre (Pedidos → Pedidos): un solo paso.
  const trail: Crumb[] = found.label === sectionCrumb.label ? [] : [sectionCrumb]

  if (!second) return [...trail, { label: found.label }]
  const child = CHILD_LABELS[first]?.[second] ?? (first === 'arrepentimientos' ? 'Solicitud' : null)
  return [...trail, { label: found.label, href: `${basePath}/${first}` }, ...(child ? [{ label: child }] : [])]
}
