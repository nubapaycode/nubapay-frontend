import { ACC_DOC_ARTICLES, ACC_DOC_GROUPS } from '@/lib/docs/accreditationDocs'
import { DOC_ARTICLES, DOC_GROUPS, type DocArticle } from '@/lib/docs/organizerDocs'
import { ACCREDITATION_HOME } from '@/lib/modules'

/**
 * Cada documentación es un espacio aparte, con su inicio, sus guías y su barra lateral: la del panel de
 * venta (`/documentacion`) y la de acreditaciones (`/documentacion/acreditaciones`). No se mezclan.
 */
export type DocSpaceKey = 'panel' | 'acreditaciones'

export type DocSpace = {
  key: DocSpaceKey
  /** Ruta del inicio; las guías cuelgan de acá (`<basePath>/<slug>`). */
  basePath: string
  /** Título del inicio y primer tramo de la ruta en la barra superior. */
  title: string
  /** Etiqueta junto al logo. */
  badge: string
  intro: string
  /** Guía destacada del inicio ("Empezá por acá"). */
  startSlug: string
  articles: DocArticle<string>[]
  groups: { key: string; label: string }[]
  /** Adónde vuelve "Volver al panel" (con `?evento=`) o "Ir al panel". */
  panelHref: (eventId?: string) => string
  /** Link "Abrir en el panel" de una guía con `toolPath`. */
  toolHref: (eventId: string, toolPath: string) => string
}

const e = encodeURIComponent

export const PANEL_DOCS: DocSpace = {
  key: 'panel',
  basePath: '/documentacion',
  title: 'Documentación',
  badge: 'Docs',
  intro: 'Cómo se usa cada herramienta del panel, paso a paso y con capturas.',
  startSlug: 'primeros-pasos',
  articles: DOC_ARTICLES,
  groups: DOC_GROUPS,
  panelHref: eventId => (eventId ? `/eventos/${e(eventId)}/resumen` : '/eventos'),
  toolHref: (eventId, toolPath) => `/eventos/${e(eventId)}/${toolPath}`,
}

export const ACCREDITATION_DOCS: DocSpace = {
  key: 'acreditaciones',
  basePath: '/documentacion/acreditaciones',
  title: 'Acreditaciones',
  badge: 'Acreditaciones',
  intro: 'Cómo se usa el panel de acreditaciones: formulario y QR para los asistentes, y control de acceso para el personal y los vehículos.',
  startSlug: 'primeros-pasos',
  articles: ACC_DOC_ARTICLES,
  groups: ACC_DOC_GROUPS,
  panelHref: eventId => (eventId ? `${ACCREDITATION_HOME}/${e(eventId)}/resumen` : ACCREDITATION_HOME),
  toolHref: (eventId, toolPath) => `${ACCREDITATION_HOME}/${e(eventId)}/${toolPath}`,
}

export const DOC_SPACES: Record<DocSpaceKey, DocSpace> = { panel: PANEL_DOCS, acreditaciones: ACCREDITATION_DOCS }

/** Ruta de una guía (o del inicio, sin `slug`). Con `eventId`, la conserva como `?evento=` para volver al panel. */
export function spaceHref(space: DocSpace, slug?: string, eventId?: string): string {
  const path = slug ? `${space.basePath}/${slug}` : space.basePath
  return eventId ? `${path}?evento=${e(eventId)}` : path
}

export function findSpaceArticle(space: DocSpace, slug: string): DocArticle<string> | undefined {
  return space.articles.find(a => a.slug === slug)
}

/** Guía anterior y siguiente en el orden de la navegación del espacio. */
export function adjacentSpaceArticles(space: DocSpace, slug: string): { prev?: DocArticle<string>; next?: DocArticle<string> } {
  const i = space.articles.findIndex(a => a.slug === slug)
  if (i === -1) return {}
  return { prev: space.articles[i - 1], next: space.articles[i + 1] }
}
