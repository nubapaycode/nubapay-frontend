import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { DocArticleView } from '@/components/organizer/docs/DocArticleView'
import { ACCREDITATION_DOCS, findSpaceArticle } from '@/lib/docs/spaces'
import { pageMeta } from '@/lib/seo'

type Props = {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ evento?: string | string[] }>
}

export function generateStaticParams() {
  return ACCREDITATION_DOCS.articles.map(a => ({ slug: a.slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const article = findSpaceArticle(ACCREDITATION_DOCS, slug)
  if (!article) return pageMeta({ title: 'Documentación de acreditaciones', description: 'Guías del panel de acreditaciones de Nubapay.' })
  return pageMeta({ title: `${article.title} · Acreditaciones`, description: article.summary })
}

export default async function AccreditationDocArticlePage({ params, searchParams }: Props) {
  const { slug } = await params
  const { evento } = await searchParams
  const eventId = typeof evento === 'string' && evento.trim() ? evento.trim() : undefined
  if (!findSpaceArticle(ACCREDITATION_DOCS, slug)) notFound()
  return <DocArticleView spaceKey="acreditaciones" eventId={eventId} slug={slug} />
}
