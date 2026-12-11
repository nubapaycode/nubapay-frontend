import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'

import { DocArticleView } from '@/components/organizer/docs/DocArticleView'
import { DOC_ARTICLES, DOC_SLUG_ALIASES, getDocArticle } from '@/lib/docs/organizerDocs'
import { pageMeta } from '@/lib/seo'

type Props = {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ evento?: string | string[] }>
}

export function generateStaticParams() {
  return DOC_ARTICLES.map(a => ({ slug: a.slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const article = getDocArticle(slug)
  if (!article) return pageMeta({ title: 'Documentación', description: 'Guías del panel de Nubapay.' })
  return pageMeta({ title: `${article.title} · Documentación`, description: article.summary })
}

export default async function DocArticlePage({ params, searchParams }: Props) {
  const { slug } = await params
  const { evento } = await searchParams
  const eventId = typeof evento === 'string' && evento.trim() ? evento.trim() : undefined
  const alias = DOC_SLUG_ALIASES[slug]
  if (alias) redirect(eventId ? `/documentacion/${alias}?evento=${encodeURIComponent(eventId)}` : `/documentacion/${alias}`)
  if (!getDocArticle(slug)) notFound()
  return <DocArticleView eventId={eventId} slug={slug} />
}
