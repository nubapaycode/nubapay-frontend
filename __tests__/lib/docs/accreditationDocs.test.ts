import { existsSync } from 'node:fs'
import { join } from 'node:path'

import { ACC_DOC_ARTICLES, ACC_DOC_GROUPS } from '@/lib/docs/accreditationDocs'
import { isIllustrated } from '@/lib/docs/organizerDocs'
import { ACCREDITATION_DOCS, PANEL_DOCS, adjacentSpaceArticles, findSpaceArticle, spaceHref } from '@/lib/docs/spaces'

describe('documentación de acreditaciones', () => {
  it('es un espacio aparte: la documentación del panel no la incluye', () => {
    expect(PANEL_DOCS.groups.map(g => g.key)).not.toContain('acreditaciones')
    expect(PANEL_DOCS.articles.some(a => a.slug.startsWith('acreditaciones'))).toBe(false)
    expect(ACCREDITATION_DOCS.basePath).toBe('/documentacion/acreditaciones')
  })

  it('los slugs son únicos, cada guía tiene grupo y las relacionadas existen en el mismo espacio', () => {
    const slugs = ACC_DOC_ARTICLES.map(a => a.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    const groups = ACC_DOC_GROUPS.map(g => g.key)
    for (const a of ACC_DOC_ARTICLES) {
      expect(groups).toContain(a.group)
      for (const r of a.related ?? []) {
        expect(r).not.toBe(a.slug)
        expect(findSpaceArticle(ACCREDITATION_DOCS, r)).toBeDefined()
      }
    }
  })

  it('las guías siguen el orden de los grupos (para anterior y siguiente)', () => {
    const order = ACC_DOC_ARTICLES.map(a => groupsIndex(a.group))
    expect([...order].sort((x, y) => x - y)).toEqual(order)
    expect(adjacentSpaceArticles(ACCREDITATION_DOCS, 'primeros-pasos').prev).toBeUndefined()
  })

  it('todas las guías son ilustradas, con capturas que existen y puntos dentro de la imagen', () => {
    for (const a of ACC_DOC_ARTICLES) {
      expect(isIllustrated(a.steps)).toBe(true)
      for (const st of a.steps) {
        expect(existsSync(join(process.cwd(), 'public', st.image!.src))).toBe(true)
        if (!st.spot) continue
        expect(st.spot.x).toBeGreaterThanOrEqual(0)
        expect(st.spot.x).toBeLessThanOrEqual(100)
        expect(st.spot.y).toBeGreaterThanOrEqual(0)
        expect(st.spot.y).toBeLessThanOrEqual(100)
      }
    }
  })

  it('arma los links de la guía y del panel de acreditaciones', () => {
    expect(spaceHref(ACCREDITATION_DOCS)).toBe('/documentacion/acreditaciones')
    expect(spaceHref(ACCREDITATION_DOCS, 'control', 'ev-1')).toBe('/documentacion/acreditaciones/control?evento=ev-1')
    expect(ACCREDITATION_DOCS.panelHref('ev-1')).toBe('/acreditaciones/ev-1/resumen')
    expect(ACCREDITATION_DOCS.toolHref('ev-1', 'asistencia-personal')).toBe('/acreditaciones/ev-1/asistencia-personal')
    expect(PANEL_DOCS.panelHref()).toBe('/eventos')
  })
})

function groupsIndex(key: string) {
  return ACC_DOC_GROUPS.findIndex(g => g.key === key)
}
