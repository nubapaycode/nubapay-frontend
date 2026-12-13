'use client'

import Link from 'next/link'
import { ArrowRight, Command } from 'lucide-react'

import { DocThumb } from '@/components/organizer/docs/DocThumb'
import { DOC_GROUP_ICONS, DocsShell } from '@/components/organizer/docs/DocsShell'
import type { DocArticle } from '@/lib/docs/organizerDocs'
import { DOC_SPACES, type DocSpace, type DocSpaceKey, findSpaceArticle, spaceHref } from '@/lib/docs/spaces'

const ACCENT = 'var(--organizer-accent, #C6FF00)'

/** Fila de una guía: miniatura de la primera captura, título, resumen y cantidad de pasos. */
function ArticleRow({ space, eventId, article }: { space: DocSpace; eventId?: string; article: DocArticle<string> }) {
  const cover = article.steps.find(s => s.image)?.image
  return (
    <Link
      href={spaceHref(space, article.slug, eventId)}
      className="group flex items-center gap-4 px-4 py-3 transition-colors hover:bg-gray-50"
    >
      <span className="relative hidden h-[54px] w-[96px] shrink-0 overflow-hidden rounded-lg border border-gray-200 bg-gray-50 sm:block">
        {cover ? <DocThumb image={cover} sizes="96px" /> : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-medium text-gray-900">{article.title}</span>
        <span className="mt-0.5 line-clamp-1 block text-[13px] text-gray-500">{article.summary}</span>
      </span>
      <span className="hidden shrink-0 text-[12px] tabular-nums text-gray-400 md:block">
        {article.steps.length} {article.steps.length === 1 ? 'paso' : 'pasos'}
      </span>
      <ArrowRight size={15} className="shrink-0 text-gray-300 transition-transform group-hover:translate-x-0.5 group-hover:text-gray-600" aria-hidden />
    </Link>
  )
}

export function DocsIndexView({ spaceKey = 'panel', eventId }: { spaceKey?: DocSpaceKey; eventId?: string }) {
  const space = DOC_SPACES[spaceKey]
  const start = findSpaceArticle(space, space.startSlug)
  const startCover = start?.steps[0]?.image

  return (
    <DocsShell spaceKey={spaceKey} eventId={eventId}>
      <header className="mb-8">
        <h1 className="text-[30px] font-medium leading-tight tracking-[-0.035em] text-gray-900">{space.title}</h1>
        <p className="mt-2 max-w-[62ch] text-[15px] leading-relaxed text-gray-500">
          {space.intro}
        </p>
      </header>

      {start ? (
        <Link
          href={spaceHref(space, start.slug, eventId)}
          className="group mb-12 grid grid-cols-1 overflow-hidden rounded-2xl border border-gray-200 bg-white transition-colors hover:border-gray-300 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]"
        >
          <span className="flex flex-col justify-center p-6 sm:p-8">
            <span className="mb-4 inline-flex w-fit items-center rounded-md px-2 py-0.5 text-[11.5px] text-gray-900" style={{ backgroundColor: ACCENT }}>
              Empezá por acá
            </span>
            <span className="text-[22px] font-medium tracking-[-0.03em] text-gray-900">{start.title}</span>
            <span className="mt-2 text-[14px] leading-relaxed text-gray-500">{start.summary}</span>
            <ol className="mt-5 space-y-2">
              {start.steps.map((s, i) => (
                <li key={s.title} className="flex items-center gap-2.5 text-[13.5px] text-gray-700">
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-md bg-gray-100 text-[11px] tabular-nums text-gray-500">{i + 1}</span>
                  {s.title}
                </li>
              ))}
            </ol>
            <span className="mt-6 inline-flex items-center gap-1.5 text-[13.5px] font-medium text-gray-900">
              Ver la guía
              <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" aria-hidden />
            </span>
          </span>
          {startCover ? (
            <span className="relative hidden min-h-[300px] overflow-hidden border-l border-gray-100 bg-gray-50 md:block">
              <span className="absolute inset-y-8 left-8 right-0 overflow-hidden rounded-l-xl border border-r-0 border-gray-200 bg-white shadow-[0_12px_32px_-16px_rgba(15,23,42,0.3)]">
                <DocThumb image={startCover} sizes="600px" />
              </span>
            </span>
          ) : null}
        </Link>
      ) : null}

      <div className="space-y-10">
        {space.groups.map(g => {
          const items = space.articles.filter(a => a.group === g.key && a.slug !== space.startSlug)
          if (items.length === 0) return null
          const Icon = DOC_GROUP_ICONS[g.key] ?? ArrowRight
          return (
            <section key={g.key} aria-labelledby={`docs-group-${g.key}`}>
              <h2 id={`docs-group-${g.key}`} className="mb-3 flex items-center gap-2 text-[15px] font-medium text-gray-900">
                <span className="flex size-6 items-center justify-center rounded-md bg-gray-100 text-gray-600">
                  <Icon size={13} strokeWidth={1.75} aria-hidden />
                </span>
                {g.label}
                <span className="text-[12.5px] font-normal text-gray-400">{items.length}</span>
              </h2>
              <div className="divide-y divide-gray-100 overflow-hidden rounded-2xl border border-gray-200 bg-white">
                {items.map(a => (
                  <ArticleRow key={a.slug} space={space} eventId={eventId} article={a} />
                ))}
              </div>
            </section>
          )
        })}
      </div>

      {space.key === 'panel' ? (
        <Link
          href={spaceHref(space, 'buscador', eventId)}
          className="mt-12 flex items-center gap-3 rounded-2xl border border-dashed border-gray-300 px-5 py-4 text-[13.5px] text-gray-600 transition-colors hover:border-gray-400 hover:text-gray-900"
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-700">
            <Command size={15} aria-hidden />
          </span>
          <span>
            <span className="font-medium text-gray-900">Atajo:</span> apretá ⌘K (o Ctrl+K) en cualquier pantalla del panel para buscar pedidos o saltar a una herramienta.
          </span>
        </Link>
      ) : null}
    </DocsShell>
  )
}
