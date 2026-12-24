'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

import { useOrganizerPublicTheme } from '@/components/organizer/OrganizerThemeBridge'
import { fetchEventRecap } from '@/lib/eventRecap'

import { EventRecap } from './EventRecap'
import type { EventRecapData } from './types'

/** Cierre de un evento real: lo pide al backend y usa el color de marca del panel. */
export function EventRecapScreen({ eventId, backHref }: { eventId: string; backHref: string }) {
  const theme = useOrganizerPublicTheme()
  const [state, setState] = useState<{ data: EventRecapData } | { error: string } | null>(null)

  useEffect(() => {
    let alive = true
    void fetchEventRecap(eventId).then(r => {
      if (alive) setState(r.ok ? { data: r.data } : { error: r.error })
    })
    return () => { alive = false }
  }, [eventId])

  /* Con marca propia (white label) el cierre toma su color; si no, el de Nubapay */
  const brand = theme && !theme.inherit && typeof theme.branding.primaryColor === 'string' ? theme.branding.primaryColor : null

  if (state && 'data' in state) return <EventRecap data={state.data} accent={brand} backHref={backHref} />
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[#0a0a0f] px-6 text-center text-white">
      {state && 'error' in state ? (
        <div className="max-w-sm">
          <p className="text-base text-white/70">{state.error}</p>
          <Link href={backHref} className="mt-5 inline-flex h-10 items-center rounded-full bg-white/10 px-4 text-sm text-white/85 transition hover:bg-white/15">
            Volver al resumen
          </Link>
        </div>
      ) : (
        <span className="animate-pulse text-sm text-white/45">Armando el cierre</span>
      )}
    </div>
  )
}
