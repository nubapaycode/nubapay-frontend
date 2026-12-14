import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { AccreditationPublicView } from '@/components/buyer/AccreditationPublicView'
import { fetchTenantThemeForRequest } from '@/lib/fetchTenantTheme'
import { fetchPublicAccreditation } from '@/lib/publicAccreditation'
import { BUYER_PRIVATE_ROBOTS, pageMeta, withCoverImage } from '@/lib/seo'
import { augmentMetadataWithTenant } from '@/lib/tenantMeta'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const [theme, info] = await Promise.all([fetchTenantThemeForRequest(), fetchPublicAccreditation(slug)])
  const title = info ? `Acreditación · ${info.event.name}` : 'Acreditación'
  const meta = augmentMetadataWithTenant(
    pageMeta({
      title,
      description: info?.event.description?.slice(0, 160) || (info?.no_qr ? 'Completá el formulario para registrarte.' : 'Completá el formulario y recibí tu QR para entrar.'),
      robots: BUYER_PRIVATE_ROBOTS,
    }),
    theme,
    title,
  )
  return withCoverImage(meta, info?.event.cover_image_url)
}

/** Página pública de una acreditación: info del evento + formulario. Al registrarse llega el QR. */
export default async function AccreditationPublicPage({ params }: Props) {
  const { slug } = await params
  const info = await fetchPublicAccreditation(slug)
  if (!info) notFound()
  return <AccreditationPublicView slug={slug} info={info} />
}
