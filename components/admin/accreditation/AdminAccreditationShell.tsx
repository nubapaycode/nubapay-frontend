'use client'

import { CalendarDays, ListChecks } from 'lucide-react'
import { usePathname, useRouter } from 'next/navigation'
import type { ReactNode } from 'react'

import { EventOrganizerSidebar, type NavItem } from '@/components/organizer/EventOrganizerSidebar'
import { clearAuthSession } from '@/lib/authSession'
import { ORGANIZER_FULL_TOOLS } from '@/lib/organizerStaffTools'

import { ADMIN_ACCREDITATION } from './shared'

const NAV: NavItem[] = [
  {
    href: `${ADMIN_ACCREDITATION}/aprobaciones`,
    label: 'Aprobaciones',
    icon: <ListChecks size={16} strokeWidth={1.75} aria-hidden />,
    group: 'principal',
    showDesktop: true,
    mobileTabOrder: 0,
  },
  {
    href: `${ADMIN_ACCREDITATION}/eventos`,
    label: 'Eventos',
    icon: <CalendarDays size={16} strokeWidth={1.75} aria-hidden />,
    group: 'principal',
    showDesktop: true,
    mobileTabOrder: 1,
  },
]

/** Admin de acreditaciones con el mismo marco que el panel de acreditaciones del organizador. */
export function AdminAccreditationShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? ''
  const router = useRouter()
  return (
    <div className="flex h-[100dvh] max-h-[100dvh] min-h-0 w-full flex-row overflow-hidden bg-white font-sans text-gray-900">
      <EventOrganizerSidebar
        eventTitle="Acreditaciones"
        basePath={ADMIN_ACCREDITATION}
        pathname={pathname}
        workspaceMembership="owner"
        tools={ORGANIZER_FULL_TOOLS}
        navItemsOverride={NAV}
        switcher={{ href: ADMIN_ACCREDITATION, caption: 'Admin de Nubapay', hint: 'Ver aprobaciones' }}
        backLink={{ href: '/admin#events', label: 'Admin de plataforma' }}
        accountHref={null}
        accountRole="Admin de Nubapay"
        showSearch={false}
        showStoreLink={false}
        groupLabels={{ principal: 'Acreditaciones' }}
        showGroupTitles
        flatGroups={['principal']}
        hidePayments
        docsHref="/documentacion/acreditaciones"
        onLogout={() => {
          clearAuthSession()
          router.replace('/ingresar')
        }}
      />
      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain bg-white pb-24 md:pb-0">
        <main className="w-full min-w-0 p-4 pt-10 md:p-6 md:pl-[35px] md:pr-8 md:pt-12">{children}</main>
      </div>
    </div>
  )
}
