'use client'

import { useCallback, useEffect, useState, type ReactNode } from 'react'

import type { DocumentReading } from '@/lib/accreditationRoster'
import type { LoadStatus } from '@/lib/platformAccreditation'
import { cn } from '@/lib/utils'

export const ADMIN_ACCREDITATION = '/admin/acreditaciones'

export const cardClass = 'overflow-hidden rounded-2xl border border-line bg-white shadow-card'

export const DOC_TYPE_LABEL: Record<DocumentReading['document_type'], string> = {
  art: 'ART',
  ap: 'Accidentes personales',
  life_insurance: 'Seguro de vida',
  vehicle_insurance: 'Seguro de vehículos',
  other: 'Otro documento',
}

type Loaded<T> = { ok: true; data: T } | { ok: false; error: string }

/** Carga al montar y cuando cambia `fetcher` (estable con useCallback); `reload` la repite. */
export function useLoaded<T>(fetcher: () => Promise<Loaded<T>>) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  useEffect(() => {
    let cancelled = false
    void fetcher().then(r => {
      if (cancelled) return
      if (r.ok) {
        setData(r.data)
        setError('')
      } else setError(r.error)
    })
    return () => {
      cancelled = true
    }
  }, [fetcher, version])
  const reload = useCallback(() => setVersion(v => v + 1), [])
  return { data, error, reload }
}

const STATUS: Record<LoadStatus, { label: string; tone: string }> = {
  pending: { label: 'Pendiente', tone: 'bg-amber-50 text-amber-700' },
  approved: { label: 'Aprobada', tone: 'bg-green-50 text-green-700' },
  rejected: { label: 'Rechazada', tone: 'bg-red-50 text-red-700' },
}

export function LoadStatusPill({ status }: { status: LoadStatus }) {
  return (
    <span className={cn('inline-flex shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium', STATUS[status].tone)}>
      {STATUS[status].label}
    </span>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className={cn(cardClass, 'px-5 py-12 text-center text-[13px] text-gray-500')}>{children}</p>
}

/** `2026-11-28` → `28/11/2026`. */
export const shortDate = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/')

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
