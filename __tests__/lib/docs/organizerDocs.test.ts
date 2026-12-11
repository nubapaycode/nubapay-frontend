import { DOC_ARTICLES, DOC_GROUPS, getDocArticle, isIllustrated } from '@/lib/docs/organizerDocs'

describe('organizerDocs', () => {
  it('los slugs son únicos y cada artículo pertenece a un grupo existente', () => {
    const slugs = DOC_ARTICLES.map(a => a.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    const groups = DOC_GROUPS.map(g => g.key)
    for (const a of DOC_ARTICLES) expect(groups).toContain(a.group)
  })

  it('todas las guías relacionadas existen', () => {
    for (const a of DOC_ARTICLES) {
      for (const slug of a.related ?? []) expect(getDocArticle(slug)).toBeDefined()
    }
  })

  it('dominio propio queda como lista de pasos, sin capturas', () => {
    const a = getDocArticle('dominio-propio')
    expect(a?.steps.length).toBeGreaterThan(0)
    expect(isIllustrated(a!.steps)).toBe(false)
  })

  it('el resto de las guías sigue siendo ilustrada', () => {
    for (const a of DOC_ARTICLES.filter(x => x.slug !== 'dominio-propio')) expect(isIllustrated(a.steps)).toBe(true)
  })

  it('cada guía del panel tiene su herramienta y los grupos siguen la barra lateral', () => {
    expect(getDocArticle('arrepentimientos')?.toolPath).toBe('arrepentimientos')
    expect(getDocArticle('parking-reservas')?.toolPath).toBe('reservas-parking')
    expect(getDocArticle('comision')?.group).toBe('cobros')
    expect(getDocArticle('link-catalogo')).toBeUndefined()
  })

  it('los puntos marcados caen dentro de la captura', () => {
    for (const a of DOC_ARTICLES) {
      for (const st of a.steps) {
        if (!st.spot) continue
        expect(st.spot.x).toBeGreaterThanOrEqual(0)
        expect(st.spot.x).toBeLessThanOrEqual(100)
        expect(st.spot.y).toBeGreaterThanOrEqual(0)
        expect(st.spot.y).toBeLessThanOrEqual(100)
      }
    }
  })
})
