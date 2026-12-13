'use client'

import Link from 'next/link'
import { ArrowLeft, ArrowRight, ArrowUpRight, Lightbulb, MapPin, ShieldCheck } from 'lucide-react'

import { DocText } from '@/components/organizer/docs/DocText'
import { DocThumb } from '@/components/organizer/docs/DocThumb'
import { DocStepList } from '@/components/organizer/docs/DocStepList'
import { DocWalkthrough } from '@/components/organizer/docs/DocWalkthrough'
import { DocsShell } from '@/components/organizer/docs/DocsShell'
import { isIllustrated, type DocArticle } from '@/lib/docs/organizerDocs'
import { DOC_SPACES, type DocSpace, type DocSpaceKey, adjacentSpaceArticles, findSpaceArticle, spaceHref } from '@/lib/docs/spaces'

function groupLabel(space: DocSpace, a: DocArticle<string>) {
  return space.groups.find(g => g.key === a.group)?.label ?? ''
}

function SectionTitle({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="mb-4 scroll-mt-24 text-[17px] font-medium tracking-[-0.02em] text-gray-900">
      {children}
    </h2>
  )
}

function RelatedCard({ space, eventId, slug }: { space: DocSpace; eventId?: string; slug: string }) {
  const a = findSpaceArticle(space, slug)
  if (!a) return null
  const cover = a.steps[0]?.image
  return (
    <Link
      href={spaceHref(space, a.slug, eventId)}
      className="group flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-2.5 pr-3 transition-colors hover:border-gray-300"
    >
      {cover ? (
        <span className="relative h-12 w-[72px] shrink-0 overflow-hidden rounded-lg border border-gray-100 bg-gray-50">
          <DocThumb image={cover} sizes="96px" />
        </span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-medium text-gray-900">{a.title}</span>
        <span className="block truncate text-[12px] text-gray-500">{a.summary}</span>
      </span>
      <ArrowRight size={14} className="shrink-0 text-gray-300 transition-transform group-hover:translate-x-0.5 group-hover:text-gray-500" aria-hidden />
    </Link>
  )
}

export function DocArticleView({ spaceKey = 'panel', eventId, slug }: { spaceKey?: DocSpaceKey; eventId?: string; slug: string }) {
  const space = DOC_SPACES[spaceKey]
  const article = findSpaceArticle(space, slug)
  if (!article) return null
  const { prev, next } = adjacentSpaceArticles(space, slug)
  const toc = [
    { id: 'como-funciona', label: 'Cómo funciona' },
    article.notes?.length ? { id: 'a-tener-en-cuenta', label: 'A tener en cuenta' } : null,
    article.tips?.length ? { id: 'consejos', label: 'Consejos' } : null,
    article.related?.length ? { id: 'relacionadas', label: 'Guías relacionadas' } : null,
  ].filter((x): x is { id: string; label: string } => x !== null)

  return (
    <DocsShell spaceKey={spaceKey} eventId={eventId} activeSlug={slug} crumbs={[groupLabel(space, article), article.title].filter((c, i, all) => c && c !== all[i - 1])}>
      <div className="grid grid-cols-1 gap-10 xl:grid-cols-[minmax(0,1fr)_180px]">
        <article className="min-w-0">
          <header className="mb-8">
            <h1 className="text-[30px] font-medium leading-tight tracking-[-0.035em] text-gray-900">{article.title}</h1>
            <p className="mt-2 max-w-[62ch] text-[15px] leading-relaxed text-gray-500">{article.summary}</p>

            {article.location || article.access || (article.toolPath && eventId) ? (
              <div className="mt-5 flex flex-wrap items-stretch gap-2">
                {article.location ? (
                  <div className="flex items-center gap-2.5 rounded-xl border border-gray-200 px-3 py-2">
                    <MapPin size={14} strokeWidth={1.75} className="shrink-0 text-gray-400" aria-hidden />
                    <span className="leading-tight">
                      <span className="block text-[11.5px] text-gray-400">Dónde está</span>
                      <span className="block text-[13px] text-gray-800"><DocText text={article.location} /></span>
                    </span>
                  </div>
                ) : null}
                {article.access ? (
                  <div className="flex items-center gap-2.5 rounded-xl border border-gray-200 px-3 py-2">
                    <ShieldCheck size={14} strokeWidth={1.75} className="shrink-0 text-gray-400" aria-hidden />
                    <span className="leading-tight">
                      <span className="block text-[11.5px] text-gray-400">Quién la usa</span>
                      <span className="block text-[13px] text-gray-800">{article.access}</span>
                    </span>
                  </div>
                ) : null}
                {article.toolPath && eventId ? (
                  <Link
                    href={space.toolHref(eventId, article.toolPath)}
                    className="inline-flex items-center gap-1.5 self-center rounded-[10px] px-3.5 py-2 text-[13px] font-medium text-gray-900 transition-[filter] hover:brightness-95"
                    style={{ backgroundColor: 'var(--organizer-accent, #C6FF00)' }}
                  >
                    Abrir en el panel
                    <ArrowUpRight size={14} aria-hidden />
                  </Link>
                ) : null}
              </div>
            ) : null}
          </header>

          <section className="mb-10">
            <SectionTitle id="como-funciona">Cómo funciona</SectionTitle>
            {isIllustrated(article.steps) ? (
              <>
                <DocWalkthrough key={article.slug} steps={article.steps} />
                <p className="mt-2 text-[12px] text-gray-400">
                  Tocá un paso o usá las flechas <ArrowLeft size={12} className="inline-block align-[-1px]" aria-label="izquierda" /> <ArrowRight size={12} className="inline-block align-[-1px]" aria-label="derecha" /> para avanzar. Las capturas usan datos de ejemplo.
                </p>
              </>
            ) : (
              <DocStepList steps={article.steps} />
            )}
          </section>

          {article.notes?.length ? (
            <section className="mb-10">
              <SectionTitle id="a-tener-en-cuenta">A tener en cuenta</SectionTitle>
              <ul className="space-y-2.5">
                {article.notes.map(n => (
                  <li key={n} className="flex gap-3 text-[14px] leading-relaxed text-gray-600">
                    <span className="mt-[9px] size-1.5 shrink-0 rounded-full bg-gray-300" aria-hidden />
                    <span className="max-w-[68ch]"><DocText text={n} /></span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {article.tips?.length ? (
            <section className="mb-10">
              <SectionTitle id="consejos">Consejos</SectionTitle>
              <div className="space-y-2">
                {article.tips.map(t => (
                  <div key={t} className="flex gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 text-[14px] leading-relaxed text-gray-700">
                    <Lightbulb size={16} strokeWidth={1.75} className="mt-0.5 shrink-0 text-amber-500" aria-hidden />
                    <span><DocText text={t} /></span>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {article.related?.length ? (
            <section className="mb-10">
              <SectionTitle id="relacionadas">Guías relacionadas</SectionTitle>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {article.related.map(s => (
                  <RelatedCard key={s} space={space} eventId={eventId} slug={s} />
                ))}
              </div>
            </section>
          ) : null}

          <nav className="grid grid-cols-1 gap-2 border-t border-gray-200 pt-6 sm:grid-cols-2" aria-label="Otras guías">
            {prev ? (
              <Link href={spaceHref(space, prev.slug, eventId)} className="group rounded-xl border border-gray-200 bg-white px-4 py-3 transition-colors hover:border-gray-300">
                <span className="flex items-center gap-1 text-[12px] text-gray-400">
                  <ArrowLeft size={12} aria-hidden /> Anterior
                </span>
                <span className="mt-0.5 block truncate text-[14px] font-medium text-gray-900">{prev.title}</span>
              </Link>
            ) : <span className="hidden sm:block" />}
            {next ? (
              <Link href={spaceHref(space, next.slug, eventId)} className="group rounded-xl border border-gray-200 bg-white px-4 py-3 text-right transition-colors hover:border-gray-300">
                <span className="flex items-center justify-end gap-1 text-[12px] text-gray-400">
                  Siguiente <ArrowRight size={12} aria-hidden />
                </span>
                <span className="mt-0.5 block truncate text-[14px] font-medium text-gray-900">{next.title}</span>
              </Link>
            ) : null}
          </nav>
        </article>

        <aside className="hidden xl:block" aria-label="En esta guía">
          <div className="sticky top-[92px]">
            <p className="mb-2 text-[12px] text-gray-400">En esta guía</p>
            <ul className="space-y-1 border-l border-gray-200">
              {toc.map(t => (
                <li key={t.id}>
                  <a href={`#${t.id}`} className="-ml-px block border-l border-transparent py-1 pl-3 text-[13px] text-gray-500 transition-colors hover:border-gray-900 hover:text-gray-900">
                    {t.label}
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-[12px] text-gray-400">{article.steps.length} {article.steps.length === 1 ? 'paso' : 'pasos'}</p>
          </div>
        </aside>
      </div>
    </DocsShell>
  )
}
