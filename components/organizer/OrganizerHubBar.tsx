'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

import { clearAuthSession, getAuthUser } from '@/lib/authSession'

export function OrganizerHubBar({ compact }: { compact?: boolean }) {
  const router = useRouter()
  const [emailLabel, setEmailLabel] = useState('')

  useEffect(() => {
    setEmailLabel(getAuthUser()?.email ?? '')
  }, [])

  const logout = () => {
    clearAuthSession()
    router.replace('/')
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- SVG estático del símbolo */}
        <img src="/simbolo-nubapay.svg" alt="" aria-hidden width={16} height={13} style={{ height: '13px', width: 'auto' }} />
        <span className="font-logo" style={{ fontSize: '16px', fontWeight: 500, color: '#0A0A0F', letterSpacing: '-0.03em' }}>nubapay</span>
        {/* En celular no entra junto al email y "Salir". */}
        <span className="hidden sm:inline" style={{ fontSize: '10px', fontWeight: 500, color: '#C8C8D0', letterSpacing: '0.12em', textTransform: 'uppercase' }}>organizer</span>
      </div>
      <div className="flex min-w-0 items-center gap-3 sm:gap-4">
        {emailLabel && (
          <span style={{ minWidth: 0, fontSize: '13px', color: '#9A9AA8', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {emailLabel}
          </span>
        )}
        <button
          type="button"
          onClick={logout}
          className="h-8 shrink-0 rounded-xl border border-gray-200 bg-white px-3 text-[13px] font-medium text-gray-600 transition-colors hover:bg-gray-50 hover:text-gray-900"
        >
          Salir
        </button>
      </div>
    </div>
  )
}
