'use client'

import { ChevronRight, Palette, UserRound } from 'lucide-react'
import Link from 'next/link'
import { useSyncExternalStore } from 'react'

import { ORGANIZER_MOTION_CSS } from '@/components/organizer/motionStyles'
import { usePageTitleClass } from '@/components/organizer/PageTitleContext'
import { SettingsSection } from '@/components/organizer/settings/SettingsParts'
import { useWorkspaceAccess } from '@/components/organizer/WorkspaceAccessContext'
import { FaceAvatar } from '@/components/ui'
import { getAuthUser } from '@/lib/authSession'
import { cn } from '@/lib/utils'

function subscribe(onChange: () => void): () => void {
  window.addEventListener('storage', onChange)
  window.addEventListener('nubapay-auth-change', onChange)
  return () => {
    window.removeEventListener('storage', onChange)
    window.removeEventListener('nubapay-auth-change', onChange)
  }
}

// Texto (no objeto) para que el snapshot sea estable entre lecturas.
const getUserSnapshot = () => {
  const u = getAuthUser()
  return u ? JSON.stringify([u.email ?? '', u.name ?? '']) : ''
}
const getServerSnapshot = () => ''

export function CuentaView() {
  const pageTitleClass = usePageTitleClass()
  const userSnapshot = useSyncExternalStore(subscribe, getUserSnapshot, getServerSnapshot)
  const [email, name] = userSnapshot ? (JSON.parse(userSnapshot) as [string, string]) : ['', '']
  // Misma semilla que la sidebar y la app (nombre, o email si no hay): la misma cara en todos lados.
  const avatarSeed = name || email
  const access = useWorkspaceAccess()
  /** Marca y dominios es de la cuenta partner: solo la ve el dueño (misma regla que el guard del shell). */
  const brandHref =
    access?.membership === 'owner' && access.partnerBrand ? `${access.basePath}/marca` : null

  return (
    <div className="mx-auto w-full max-w-[920px] pb-20">
      <style>{ORGANIZER_MOTION_CSS}</style>
      <h1 className={cn('mb-6 text-[26px] font-medium tracking-tight text-gray-900', pageTitleClass)}>Cuenta</h1>

      <div>
        <SettingsSection
          icon={<UserRound size={15} strokeWidth={1.8} />}
          title="Sesión"
          description="La cuenta con la que entraste al panel."
        >
          <div className="flex items-center gap-3">
            <FaceAvatar seed={avatarSeed} size={40} />
            <div className="min-w-0">
              <p className="text-[13.5px] font-medium text-gray-900">Sesión activa</p>
              <p className="mt-0.5 truncate text-[12.5px] text-gray-500">{email || '…'}</p>
            </div>
            {name && email && name !== email ? (
              <span className="ml-auto hidden truncate text-[12.5px] text-gray-500 sm:block">{name}</span>
            ) : null}
          </div>
          <p className="mt-4 border-t border-gray-100 pt-4 text-[12.5px] leading-relaxed text-gray-500">
            Para cambiar tu contraseña o tus datos, contactá al administrador de la plataforma.
          </p>
        </SettingsSection>

        {brandHref && (
          <SettingsSection
            icon={<Palette size={15} strokeWidth={1.8} />}
            title="Marca y dominios"
            description="Cómo ven tu organización los compradores en el catálogo."
          >
            <Link
              href={brandHref}
              className="group -m-2 flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-gray-50"
            >
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-medium text-gray-900">Marca y dominios</p>
                <p className="mt-0.5 text-[12.5px] text-gray-500">Logo, colores y dominio propio de tu organización.</p>
              </div>
              <ChevronRight
                size={16}
                className="shrink-0 text-gray-300 transition-colors group-hover:text-gray-600"
                aria-hidden
              />
            </Link>
          </SettingsSection>
        )}
      </div>
    </div>
  )
}
