import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { EventRecap } from '@/components/organizer/recap/EventRecap'
import {
  RECAP_DEMO,
  RECAP_DEMO_ACCREDITATION,
  RECAP_DEMO_FESTIVAL,
  RECAP_DEMO_FEW,
  RECAP_DEMO_FIRST,
  RECAP_DEMO_FULL,
  RECAP_DEMO_PARKING,
  RECAP_DEMO_PRESALE,
  RECAP_DEMO_TICKETS,
} from '@/components/organizer/recap/recapDemo'
import { ORGANIZER_ROBOTS, pageMeta } from '@/lib/seo'

export const metadata: Metadata = pageMeta({
  title: 'Cierre del evento',
  description: 'Resumen animado de la noche: recaudado, pedidos, hora pico y producto estrella.',
  robots: ORGANIZER_ROBOTS,
})

const CASES = {
  primero: RECAP_DEMO_FIRST,
  pocos: RECAP_DEMO_FEW,
  preventa: RECAP_DEMO_PRESALE,
  festival: RECAP_DEMO_FESTIVAL,
  entradas: RECAP_DEMO_TICKETS,
  parking: RECAP_DEMO_PARKING,
  acreditaciones: RECAP_DEMO_ACCREDITATION,
  completo: RECAP_DEMO_FULL,
}

/**
 * Vista previa del cierre con noches de prueba, sin login ni backend. Solo en desarrollo: en producción da 404.
 * `?caso=primero` (sin evento anterior ni entradas), `?caso=pocos` (sin cierre), `?caso=preventa` (preventa
 * desde dos días antes), `?caso=festival` (tres jornadas y una semana de preventa), `?caso=entradas`, `?caso=parking`,
 * `?caso=acreditaciones` (solo eso cada uno) o `?caso=completo` (consumiciones, entradas y parking);
 * `?color=ff5a1f` prueba el color de marca de un organizador.
 */
export default async function CierreDelEventoPage({
  searchParams,
}: {
  searchParams: Promise<{ caso?: string; color?: string }>
}) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { caso, color } = await searchParams
  const data = (caso && CASES[caso as keyof typeof CASES]) || RECAP_DEMO
  const accent = color && /^[0-9a-f]{6}$/i.test(color) ? `#${color}` : null
  return <EventRecap key={`${caso}-${accent}`} data={data} accent={accent} />
}
