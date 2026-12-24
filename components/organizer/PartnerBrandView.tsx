'use client'

import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import {
  Check,
  CheckCheck,
  ChevronDown,
  CircleAlert,
  CircleHelp,
  Copy,
  Globe,
  ImageIcon,
  Link2,
  Lock,
  Palette,
  Pencil,
  ShoppingCart,
  Sparkles,
  Trash2,
  Type,
  X,
} from 'lucide-react'
import { useParams, useRouter } from 'next/navigation'
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

import { DrawerField, fieldClass } from '@/components/organizer/catalog/CatalogDrawerParts'
import { ORGANIZER_MOTION_CSS } from '@/components/organizer/motionStyles'
import { usePageTitleClass } from '@/components/organizer/PageTitleContext'
import { SaveBar, SettingsSection } from '@/components/organizer/settings/SettingsParts'
import { Spinner } from '@/components/ui/Spinner'
import { Skeleton } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import { authPaths, partnerTenantPaths } from '@/lib/api'
import type { AuthUser } from '@/lib/authSession'
import { authHeadersJson, getAuthToken, setAuthSession } from '@/lib/authSession'
import { browserFetch } from '@/lib/browserFetch'
import {
  approximateAccentBackgroundHex,
  coerceBrandHex,
  resolvedAccentContrastTextLive,
  suggestedContrastOnAccentHex,
  wcagContrastBetweenHex,
} from '@/lib/accentContrastText'
import { organizerAccentFilledButtonStyle } from '@/lib/organizerAccentCss'
import { cn } from '@/lib/utils'
import { FormCardSkeleton, SkeletonRegion } from '@/components/organizer/skeletons'


type TenantDomainRow = {
  id: string
  hostname: string
  verified: boolean
}

type PartnerTenantPayload = {
  id: string
  subdomain: string
  partner_whitelabel_enabled: boolean
  branding: Record<string, unknown>
  domains: TenantDomainRow[]
}

type TenantApiBody = {
  needs_provision?: boolean
  tenant?: PartnerTenantPayload
  error?: string
}

function isApex(hostname: string): boolean {
  return hostname.split('.').length === 2
}

function dnsNameLabel(hostname: string): string {
  if (isApex(hostname)) return '@'
  return hostname.split('.')[0]
}

function DnsRow({ type, name, value }: { type: string; name: string; value: string }) {
  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 text-[12px]">
      {([['Tipo', type], ['Nombre', name], ['Valor', value]] as [string, string][]).map(([label, val], i) => (
        <div key={label} className={`flex items-center ${i < 2 ? 'border-b border-gray-100' : ''}`}>
          <div className="flex w-20 shrink-0 items-center self-stretch border-r border-gray-100 bg-gray-50 px-3 py-2 text-gray-500">
            {label}
          </div>
          <div className="flex-1 px-3 py-2 flex items-center justify-between gap-2 bg-white min-w-0">
            <code className="font-mono text-gray-800 break-all">{val}</code>
            <CopyButton text={val} />
          </div>
        </div>
      ))}
    </div>
  )
}

function strField(v: unknown): string {
  return typeof v === 'string' ? v : ''
}

function ImagePreview({ url, label }: { url: string; label: string }) {
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(null)
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const canon = coerceBrandHex(url)
  const trimmed = url.trim()

  useEffect(() => {
    if (!trimmed || canon) return
    let cancelled = false
    const img = new Image()
    img.onload = () => { if (!cancelled) setResolvedUrl(trimmed) }
    img.onerror = () => { if (!cancelled) setFailedUrl(trimmed) }
    img.src = trimmed
    return () => { cancelled = true }
  }, [trimmed, canon])

  if (!trimmed || canon) return null

  const isPending = resolvedUrl !== trimmed && failedUrl !== trimmed
  const isOk = resolvedUrl === trimmed
  const isError = failedUrl === trimmed

  return (
    <div className="mt-2 flex items-center gap-3">
      {isPending && <Spinner size="sm" className="text-gray-400" />}
      {isOk && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={trimmed} alt={label} className="h-10 w-auto rounded-lg border border-gray-200 object-contain bg-gray-50" />
      )}
      {isError && (
        <p className="text-[11px] text-red-600">No se pudo cargar la imagen</p>
      )}
    </div>
  )
}

function hexToHsv(hex: string): [number, number, number] {
  const r = parseInt(hex.slice(1, 3), 16) / 255
  const g = parseInt(hex.slice(3, 5), 16) / 255
  const b = parseInt(hex.slice(5, 7), 16) / 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min
  let h = 0
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h = Math.round(h * 60)
    if (h < 0) h += 360
  }
  return [h, max === 0 ? 0 : d / max, max]
}

function hsvToHex(h: number, s: number, v: number): string {
  const f = (n: number) => {
    const k = (n + h / 60) % 6
    return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255)
  }
  return `#${f(5).toString(16).padStart(2, '0')}${f(3).toString(16).padStart(2, '0')}${f(1).toString(16).padStart(2, '0')}`
}

function ColorInput({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (v: string) => void
}) {
  const [open, setOpen] = useState(false)
  const inputId = useId()
  const [popoverPos, setPopoverPos] = useState<{ top: number; left: number } | null>(null)
  const swatchRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const gradientRef = useRef<HTMLDivElement>(null)
  const hueRef = useRef<HTMLDivElement>(null)
  const canon = coerceBrandHex(value)
  const [h, s, v] = canon ? hexToHsv(canon) : [0, 0, 0.9]
  const hueHex = hsvToHex(h, 1, 1)

  const openPicker = () => {
    if (!swatchRef.current) return
    const rect = swatchRef.current.getBoundingClientRect()
    setPopoverPos({ top: rect.bottom + 8, left: rect.left })
    setOpen(true)
  }

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (
        swatchRef.current && !swatchRef.current.contains(e.target as Node) &&
        popoverRef.current && !popoverRef.current.contains(e.target as Node)
      ) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  const applyGradientPos = (clientX: number, clientY: number) => {
    if (!gradientRef.current) return
    const rect = gradientRef.current.getBoundingClientRect()
    const newS = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
    const newV = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height))
    onChange(hsvToHex(h, newS, newV))
  }

  const applyHuePos = (clientX: number) => {
    if (!hueRef.current) return
    const rect = hueRef.current.getBoundingClientRect()
    const newH = Math.max(0, Math.min(359, ((clientX - rect.left) / rect.width) * 360))
    onChange(hsvToHex(newH, s || 1, v || 1))
  }

  const startDrag = (onMove: (e: MouseEvent) => void) => {
    const up = () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', up) }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', up)
  }

  const popover = open && popoverPos ? (
    <div
      ref={popoverRef}
      className="fixed z-[9999] w-64 rounded-2xl border border-gray-200 bg-white shadow-xl p-3 flex flex-col gap-3"
      style={{ top: popoverPos.top, left: popoverPos.left }}
    >
      {/* Gradient area */}
      <div
        ref={gradientRef}
        className="relative w-full h-36 rounded-xl cursor-crosshair select-none overflow-hidden"
        style={{ backgroundColor: hueHex }}
        onMouseDown={e => { applyGradientPos(e.clientX, e.clientY); startDrag(e => applyGradientPos(e.clientX, e.clientY)) }}
      >
        <div className="absolute inset-0 rounded-xl" style={{ background: 'linear-gradient(to right, #fff, transparent)' }} />
        <div className="absolute inset-0 rounded-xl" style={{ background: 'linear-gradient(to bottom, transparent, #000)' }} />
        {canon && (
          <div
            className="absolute w-[14px] h-[14px] rounded-full border-2 border-white shadow pointer-events-none -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${s * 100}%`, top: `${(1 - v) * 100}%`, backgroundColor: canon }}
          />
        )}
      </div>

      {/* Hue slider */}
      <div
        ref={hueRef}
        className="relative w-full h-3.5 rounded-full cursor-pointer select-none"
        style={{ background: 'linear-gradient(to right,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)' }}
        onMouseDown={e => { applyHuePos(e.clientX); startDrag(e => applyHuePos(e.clientX)) }}
      >
        <div
          className="absolute top-1/2 w-[18px] h-[18px] rounded-full border-2 border-white shadow -translate-x-1/2 -translate-y-1/2 pointer-events-none"
          style={{ left: `${(h / 360) * 100}%`, backgroundColor: hueHex }}
        />
      </div>

      {/* Hex input */}
      <div className="flex items-center gap-2">
        <div className="shrink-0 h-8 w-8 rounded-lg border border-gray-200" style={{ backgroundColor: canon ?? '#e5e7eb' }} />
        <input
          type="text"
          className={cn(fieldClass(), 'h-8 font-mono text-[12px]')}
          value={value}
          onChange={e => { onChange(e.target.value) }}
          placeholder="#000000"
        />
      </div>
    </div>
  ) : null

  return (
    <div className="min-w-0">
      <label htmlFor={inputId} className="mb-1.5 block text-[12px] font-medium text-gray-700">{label}</label>
      <div className="flex items-center gap-2">
        <button
          ref={swatchRef}
          type="button"
          aria-label={`Elegir ${label.toLowerCase()}`}
          onClick={openPicker}
          className="size-10 shrink-0 rounded-xl border border-gray-200 transition hover:scale-105 focus:outline-none focus-visible:ring-4 focus-visible:ring-gray-900/10"
          style={{ backgroundColor: canon ?? '#e5e7eb' }}
        />
        <input
          type="text"
          id={inputId}
          className={cn(fieldClass(), 'font-mono')}
          value={value}
          onChange={e => { onChange(e.target.value) }}
          placeholder="#000000"
        />
      </div>
      {typeof document !== 'undefined' && createPortal(popover, document.body)}
    </div>
  )
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => { setCopied(false) }, 2500)
    } catch {
      /* ignore */
    }
  }
  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-medium text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900"
    >
      {copied ? <Check size={12} className="text-emerald-600" aria-hidden /> : <Copy size={12} aria-hidden />}
      {copied ? 'Copiado' : 'Copiar'}
    </button>
  )
}

const FAQS = [
  {
    q: '¿Puedo cambiar el nombre después?',
    a: 'Sí, podés cambiarlo cuando quieras desde esta misma pantalla, con el botón “Cambiar” junto a tu dirección.',
  },
  {
    q: '¿Qué ven mis compradores con mi marca?',
    a: 'Van a ver tu logo, tus colores y el nombre de tu organización en el catálogo y en todas las pantallas del proceso de compra.',
  },
  {
    q: '¿Necesito tener mi propio dominio?',
    a: 'No. Tu catálogo funciona desde el primer momento en tu dirección de Nubapay. El dominio propio es opcional para quienes quieren una experiencia completamente personalizada.',
  },
  {
    q: '¿Cuándo se activa mi marca?',
    a: 'Una vez que completás la configuración y el equipo de Nubapay habilita tu cuenta. Mientras tanto podés dejar todo listo de antemano.',
  },
]

const BRAND_FEATURES = [
  {
    icon: <Palette size={15} strokeWidth={1.8} />,
    title: 'Colores y logo propios',
    body: 'Los botones, el encabezado y la pestaña del navegador toman tu identidad.',
  },
  {
    icon: <ShoppingCart size={15} strokeWidth={1.8} />,
    title: 'Catálogo con tu nombre',
    body: 'Tus compradores ven tu organización en cada paso de la compra.',
  },
  {
    icon: <Globe size={15} strokeWidth={1.8} />,
    title: 'Tu propio dominio',
    body: 'Opcional: conectá una dirección como pedidos.tumarca.com.',
  },
]

const DNS_STEPS: ReactNode[] = [
  <>Escribí tu dominio en “Dirección web” y tocá <span className="font-medium text-gray-900">Agregar</span>. Te mostramos los registros DNS que tenés que cargar.</>,
  'Cargalos en el panel de tu proveedor de dominio (GoDaddy, Namecheap, Cloudflare, etc.).',
  <>Volvé acá y tocá <span className="font-medium text-gray-900">Verificar</span>. La propagación puede tardar hasta 48 h.</>,
  'Guardá el código TXT antes de cerrar la página: por seguridad no lo volvemos a mostrar.',
]

/** Despliega o pliega el contenido con una transición de alto. */
function Reveal({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div
      className="grid transition-[grid-template-rows,opacity] duration-300 ease-out"
      style={{ gridTemplateRows: open ? '1fr' : '0fr', opacity: open ? 1 : 0 }}
      aria-hidden={!open}
    >
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  )
}

/** Cómo se ve el título en una pestaña del navegador. */
function BrowserTabPreview({ title, host }: { title: string; host: string }) {
  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-gray-100" aria-hidden>
      <div className="flex items-end gap-0.5 px-2 pt-2">
        <div className="flex min-w-0 max-w-[240px] items-center gap-1.5 rounded-t-lg border border-b-0 border-gray-200 bg-white px-3 py-1.5">
          <div className="size-3.5 shrink-0 rounded-sm bg-gray-200" />
          <span className="truncate text-[11px] leading-none text-gray-800">{title}</span>
          <X size={9} className="ml-1 shrink-0 text-gray-400" />
        </div>
        <div className="flex min-w-0 max-w-[160px] items-center gap-1.5 rounded-t-lg px-3 py-1.5 opacity-60">
          <div className="size-3.5 shrink-0 rounded-sm bg-gray-300" />
          <span className="truncate text-[11px] leading-none text-gray-500">Nueva pestaña</span>
        </div>
      </div>
      <div className="flex items-center gap-2 border-t border-gray-200 bg-white px-3 py-1.5">
        <div className="flex gap-1">
          <div className="size-4 rounded-full bg-gray-100" />
          <div className="size-4 rounded-full bg-gray-100" />
          <div className="size-4 rounded-full bg-gray-100" />
        </div>
        <div className="flex flex-1 items-center gap-1 rounded-full bg-gray-100 px-2.5 py-1">
          <Lock size={9} className="shrink-0 text-gray-400" />
          <span className="truncate font-mono text-[10px] text-gray-500">{host}</span>
        </div>
      </div>
    </div>
  )
}

/** Cómo se ve el link compartido en un chat de WhatsApp. */
function WhatsAppPreview({ title, description, host }: { title: string; description: string; host: string }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-[#0B141A] px-4 py-3" aria-hidden>
      <p className="mb-2 text-[11px] text-[#8696A0]">Vista previa en WhatsApp</p>
      <div className="flex justify-end">
        <div className="w-full max-w-[290px] overflow-hidden rounded-[10px] bg-[#005C4B] px-1 pb-1 pt-1">
          <div className="mb-1 rounded-lg bg-[#025144] px-3 py-2.5">
            <p className="mb-1 line-clamp-2 text-[12px] font-medium leading-snug text-white">{title}</p>
            <p className="mb-2 line-clamp-3 text-[11px] leading-relaxed text-[#A8C2BB]">{description}</p>
            <div className="flex items-center gap-1.5 text-[11px] text-[#A8C2BB]">
              <Link2 size={11} className="shrink-0" />
              <span className="truncate">{host}</span>
            </div>
          </div>
          <div className="flex items-center justify-between px-2">
            <span className="truncate text-[11px] text-[#53BDEB]">https://{host}</span>
            <span className="ml-2 flex shrink-0 items-center gap-0.5 text-[10px] text-[#A8C2BB]">
              12:34
              <CheckCheck size={13} className="text-[#53BDEB]" />
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false)

  return (
    <div className="border-b border-gray-100 last:border-0">
      <button
        type="button"
        onClick={() => { setOpen(v => !v) }}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 py-3 text-left text-[13.5px] font-medium text-gray-900 transition-colors hover:text-gray-600"
      >
        <span>{q}</span>
        <ChevronDown
          size={15}
          className={cn('shrink-0 text-gray-400 transition-transform duration-300', open && 'rotate-180')}
          aria-hidden
        />
      </button>
      <Reveal open={open}>
        <p className="pb-3 text-[12.5px] leading-relaxed text-gray-500">{a}</p>
      </Reveal>
    </div>
  )
}

export function PartnerBrandView() {
  const router = useRouter()
  const routeEventId = useParams<{ eventId?: string }>()?.eventId
  const { show: toast, ToastPortal } = useToast()
  const [loading, setLoading] = useState(true)
  const [needsProvision, setNeedsProvision] = useState(false)
  const [tenant, setTenant] = useState<PartnerTenantPayload | null>(null)
  const [blocked, setBlocked] = useState<string | null>(null)

  const [provisionSubdomain, setProvisionSubdomain] = useState('')
  const [provisioning, setProvisioning] = useState(false)
  const [isEditingSubdomain, setIsEditingSubdomain] = useState(false)

  const [displayName, setDisplayName] = useState('')
  const [seoTitleSuffix, setSeoTitleSuffix] = useState('')
  const [seoDescription, setSeoDescription] = useState('')
  const [primaryColor, setPrimaryColor] = useState('')
  const [secondaryColor, setSecondaryColor] = useState('')
  const [logoUrl, setLogoUrl] = useState('')
  const [faviconUrl, setFaviconUrl] = useState('')
  const [accentContrastText, setAccentContrastText] = useState('')
  const [showAdvancedAccent, setShowAdvancedAccent] = useState(false)

  const [savingBrand, setSavingBrand] = useState(false)

  const [hostnameDraft, setHostnameDraft] = useState('')
  const [creatingDomain, setCreatingDomain] = useState(false)
  const [verifyingId, setVerifyingId] = useState<string | null>(null)
  const [challengeByHostname, setChallengeByHostname] = useState<Record<string, string>>({})

  const [deleteTarget, setDeleteTarget] = useState<TenantDomainRow | null>(null)
  const [leaveOpen, setLeaveOpen] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [showDnsGuide, setShowDnsGuide] = useState(false)
  /** Se intentó guardar: desde ahí se marcan los campos obligatorios vacíos. */
  const [tried, setTried] = useState(false)
  const pageTitleClass = usePageTitleClass()


  const refreshAuthProfile = useCallback(async () => {
    const token = getAuthToken()
    if (!token) return
    try {
      const res = await browserFetch(authPaths.me(), { headers: authHeadersJson() })
      if (!res.ok) return
      const body = (await res.json()) as {
        user?: AuthUser
        staff_memberships?: AuthUser['staff_memberships']
      }
      if (!body.user) return
      setAuthSession(token, {
        ...body.user,
        staff_memberships: body.staff_memberships ?? body.user.staff_memberships,
      })
    } catch {
      /* ignore */
    }
  }, [])

  const applyTenant = useCallback((t: PartnerTenantPayload) => {
    setTenant(t)
    const b = t.branding ?? {}
    setDisplayName(strField(b.displayName))
    setSeoTitleSuffix(strField(b.seoTitleSuffix))
    setSeoDescription(strField(b.seoDescription))
    setPrimaryColor(strField(b.primaryColor))
    setSecondaryColor(strField(b.secondaryColor))
    setLogoUrl(strField(b.logoUrl))
    setFaviconUrl(strField(b.faviconUrl))
    setAccentContrastText(strField(b.accentContrastText))
  }, [])

  const primaryBackdropLive = useMemo(
    () => coerceBrandHex(primaryColor) ?? approximateAccentBackgroundHex(primaryColor) ?? '',
    [primaryColor],
  )

  const accentAutoHex = useMemo(() => {
    if (!primaryBackdropLive) return null
    return suggestedContrastOnAccentHex(primaryBackdropLive)
  }, [primaryBackdropLive])

  const accentEffectiveHex = useMemo(() => {
    return resolvedAccentContrastTextLive(primaryColor, accentContrastText)
  }, [primaryColor, accentContrastText])

  const accentManualLowContrast = useMemo(() => {
    if (!primaryBackdropLive) return false
    const manualCanon = coerceBrandHex(accentContrastText.trim())
    if (!manualCanon) return false
    const ratio = wcagContrastBetweenHex(manualCanon, primaryBackdropLive)
    return ratio !== null && ratio < 3
  }, [primaryBackdropLive, accentContrastText])

  /** Hay cambios respecto de lo guardado: muestra la barra de guardado. */
  const brandDirty = useMemo(() => {
    if (!tenant) return false
    const b = tenant.branding ?? {}
    return (
      displayName !== strField(b.displayName) ||
      seoTitleSuffix !== strField(b.seoTitleSuffix) ||
      seoDescription !== strField(b.seoDescription) ||
      primaryColor !== strField(b.primaryColor) ||
      secondaryColor !== strField(b.secondaryColor) ||
      logoUrl !== strField(b.logoUrl) ||
      faviconUrl !== strField(b.faviconUrl) ||
      accentContrastText !== strField(b.accentContrastText)
    )
  }, [tenant, displayName, seoTitleSuffix, seoDescription, primaryColor, secondaryColor, logoUrl, faviconUrl, accentContrastText])

  const load = useCallback(async () => {
    setLoading(true)
    setBlocked(null)
    try {
      const res = await browserFetch(partnerTenantPaths.tenant(), { headers: authHeadersJson() })
      const body = (await res.json()) as TenantApiBody

      if (res.ok) {
        if (body.needs_provision) {
          setNeedsProvision(true)
          setTenant(null)
          setBlocked(null)
          return
        }
        if (body.tenant) {
          setNeedsProvision(false)
          applyTenant(body.tenant)
          setBlocked(null)
          return
        }
        setNeedsProvision(false)
        setTenant(null)
        setBlocked(body.error ?? 'Respuesta inválida del servidor.')
        return
      }

      setNeedsProvision(false)
      setTenant(null)
      setBlocked(body.error ?? `No se pudo cargar (${res.status}).`)
    } catch {
      setNeedsProvision(false)
      setTenant(null)
      setBlocked('No se pudo contactar al servidor.')
    } finally {
      setLoading(false)
    }
  }, [applyTenant])

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      void load()
    })
    return () => window.cancelAnimationFrame(id)
  }, [load])

  const handleProvision = async () => {
    const raw = provisionSubdomain.trim().toLowerCase()
    if (raw.length < 2) {
      toast('El subdominio debe tener al menos 2 caracteres.', 'error')
      return
    }
    setProvisioning(true)
    try {
      const res = isEditingSubdomain
        ? await browserFetch(partnerTenantPaths.tenant(), {
            method: 'PATCH',
            headers: authHeadersJson(),
            body: JSON.stringify({ subdomain: raw }),
          })
        : await browserFetch(partnerTenantPaths.provision(), {
            method: 'POST',
            headers: authHeadersJson(),
            body: JSON.stringify({ subdomain: raw }),
          })
      const body = (await res.json()) as TenantApiBody & { code?: string }
      if (!res.ok) {
        toast(body.error ?? (isEditingSubdomain ? 'No se pudo actualizar el subdominio' : 'No se pudo crear el espacio'), 'error')
        return
      }
      if (body.tenant) {
        applyTenant(body.tenant)
        setNeedsProvision(false)
        setIsEditingSubdomain(false)
        setProvisionSubdomain('')
        await refreshAuthProfile()
        toast(isEditingSubdomain ? 'Subdominio actualizado' : 'Listo: ya tenés un espacio dedicado para tu marca y catálogo.', 'success')
        router.refresh()
        return
      }
      toast('No se recibieron datos del servidor', 'error')
    } catch {
      toast('No se pudo contactar al servidor', 'error')
    } finally {
      setProvisioning(false)
    }
  }

  /** Deja de usar el subdominio propio y vuelve a nubapay.app (el servidor mueve la cuenta, sus eventos y su equipo). */
  const handleLeaveSubdomain = async () => {
    setLeaving(true)
    try {
      const res = await browserFetch(partnerTenantPaths.deprovision(), { method: 'POST', headers: authHeadersJson() })
      const body = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        // El servidor explica qué falta (dominios propios, enlaces repetidos…).
        toast(body.error ?? 'No se pudo volver a nubapay.app', 'error')
        return
      }
      setLeaveOpen(false)
      await refreshAuthProfile()
      toast('Listo: ahora usás solo nubapay.app.', 'success')
      if (routeEventId) {
        router.push(`/eventos/${routeEventId}/cuenta`)
      } else {
        setTenant(null)
        setNeedsProvision(true)
      }
      router.refresh()
    } catch {
      toast('No se pudo contactar al servidor', 'error')
    } finally {
      setLeaving(false)
    }
  }

  const handleSaveBranding = async () => {
    if (!tenant) return
    if (!seoTitleSuffix.trim()) {
      toast('El título en el navegador es requerido.', 'error')
      return
    }
    if (!seoDescription.trim()) {
      toast('La descripción es requerida.', 'error')
      return
    }
    const trimmedAccent = accentContrastText.trim()
    setSavingBrand(true)
    try {
      const res = await browserFetch(partnerTenantPaths.tenant(), {
        method: 'PATCH',
        headers: authHeadersJson(),
        body: JSON.stringify({
          branding: {
            displayName: displayName.trim() || null,
            seoTitleSuffix: seoTitleSuffix.trim() || null,
            seoDescription: seoDescription.trim() || null,
            primaryColor:
              coerceBrandHex(primaryColor) ?? (primaryColor.trim().length ? primaryColor.trim() : null),
            secondaryColor:
              coerceBrandHex(secondaryColor) ??
              (secondaryColor.trim().length ? secondaryColor.trim() : null),
            logoUrl: logoUrl.trim() || null,
            faviconUrl: faviconUrl.trim() || null,
            accentContrastText:
              trimmedAccent.length === 0 ? null : coerceBrandHex(trimmedAccent) ?? trimmedAccent,
          },
        }),
      })
      const body = (await res.json()) as { tenant?: PartnerTenantPayload; error?: string }
      if (!res.ok || !body.tenant) {
        toast(body.error ?? 'No se pudo guardar', 'error')
        return
      }
      applyTenant(body.tenant)
      router.refresh()
      toast('Marca actualizada', 'success')
    } catch {
      toast('No se pudo contactar al servidor', 'error')
    } finally {
      setSavingBrand(false)
    }
  }

  const handleAddDomain = async () => {
    const host = hostnameDraft.trim().toLowerCase()
    if (host.length < 3) {
      toast('Ingresá un hostname válido', 'error')
      return
    }
    setCreatingDomain(true)
    try {
      const res = await browserFetch(partnerTenantPaths.domains(), {
        method: 'POST',
        headers: authHeadersJson(),
        body: JSON.stringify({ hostname: host }),
      })
      const body = (await res.json()) as {
        domain?: TenantDomainRow & { dns_txt_challenge?: string; vercel_warning?: string }
        error?: string
      }
      if (!res.ok || !body.domain) {
        toast(body.error ?? 'No se pudo registrar el dominio', 'error')
        return
      }
      if (body.domain.dns_txt_challenge) {
        setChallengeByHostname(prev => ({ ...prev, [body.domain!.hostname]: body.domain!.dns_txt_challenge! }))
      }
      setHostnameDraft('')
      if (body.domain.vercel_warning) {
        toast(body.domain.vercel_warning, 'error')
      } else {
        toast('Dominio registrado y agregado a Vercel. Ahora agregá los DNS y verificá.', 'success')
      }
      await load()
    } catch {
      toast('No se pudo contactar al servidor', 'error')
    } finally {
      setCreatingDomain(false)
    }
  }

  const handleVerifyDomain = async (domainId: string) => {
    setVerifyingId(domainId)
    try {
      const res = await browserFetch(partnerTenantPaths.domainVerify(domainId), {
        method: 'POST',
        headers: authHeadersJson(),
      })
      const body = (await res.json()) as { domain?: TenantDomainRow; error?: string; already_verified?: boolean }
      if (!res.ok) {
        toast(body.error ?? 'No se pudo verificar', 'error')
        return
      }
      toast(body.already_verified ? 'Ya estaba verificado' : 'Dominio verificado', 'success')
      await load()
    } catch {
      toast('No se pudo contactar al servidor', 'error')
    } finally {
      setVerifyingId(null)
    }
  }

  const handleDeleteDomain = async () => {
    if (!deleteTarget) return
    const { id, hostname } = deleteTarget
    setDeleteTarget(null)
    try {
      const res = await browserFetch(partnerTenantPaths.domain(id), {
        method: 'DELETE',
        headers: authHeadersJson(),
      })
      if (!res.ok) {
        const body = (await res.json()) as { error?: string }
        toast(body.error ?? 'No se pudo eliminar', 'error')
        return
      }
      setChallengeByHostname(prev => {
        const next = { ...prev }
        delete next[hostname]
        return next
      })
      toast('Dominio eliminado', 'success')
      await load()
    } catch {
      toast('No se pudo contactar al servidor', 'error')
    }
  }

  const pageHeading = (title: string, description?: string) => (
    <header className="mb-6">
      <h1 className={cn('text-[26px] font-medium tracking-tight text-gray-900', pageTitleClass)}>{title}</h1>
      {description ? <p className="mt-1 text-[13px] text-gray-500">{description}</p> : null}
    </header>
  )

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-[920px] pb-20">
        <SkeletonRegion label="Cargando marca" className="space-y-8">
          <Skeleton className="h-8 w-56" />
          {[0, 1, 2].map(i => (
            <div key={i} className="grid gap-4 md:grid-cols-[240px_minmax(0,1fr)] md:gap-10">
              <div className="space-y-2">
                <Skeleton className="size-8 rounded-lg" />
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-full max-w-[200px]" />
              </div>
              <FormCardSkeleton header={false} fields={i === 0 ? 1 : 2} />
            </div>
          ))}
        </SkeletonRegion>
        <ToastPortal />
      </div>
    )
  }

  if (needsProvision) {
    const previewSubdomain = provisionSubdomain.trim().toLowerCase()
    const nearLimit = previewSubdomain.length >= 18
    const atLimit = previewSubdomain.length === 25

    return (
      <div className="mx-auto w-full max-w-[920px] pb-20">
        <style>{ORGANIZER_MOTION_CSS}</style>
        {pageHeading(
          isEditingSubdomain ? 'Cambiar subdominio' : 'Marca y dominios',
          isEditingSubdomain
            ? 'Elegí el nuevo nombre corto para tu espacio en Nubapay.'
            : 'Agregá el logo, los colores y el nombre de tu organización. Tus compradores los van a ver en el catálogo.',
        )}

        <div>
          <SettingsSection
            icon={<Globe size={15} strokeWidth={1.8} />}
            title="Tu dirección"
            description={
              isEditingSubdomain
                ? 'Los links que ya compartiste con el nombre anterior pueden dejar de funcionar.'
                : 'Primero, un nombre corto para tu organización. Es la dirección de tu catálogo en Nubapay.'
            }
          >
            <form
              noValidate
              onSubmit={e => {
                e.preventDefault()
                void handleProvision()
              }}
            >
              <DrawerField
                label={isEditingSubdomain ? 'Nuevo nombre' : 'Nombre de tu organización'}
                htmlFor="brand-subdomain"
                hint={
                  <span className="flex justify-between gap-3">
                    <span>Letras minúsculas, números y guiones. Mínimo 2 caracteres.</span>
                    <span
                      className={cn(
                        'tabular-nums transition-colors',
                        atLimit ? 'text-red-500' : nearLimit ? 'text-amber-600' : '',
                      )}
                    >
                      {previewSubdomain.length}/25
                    </span>
                  </span>
                }
              >
                <div className="flex items-center gap-2">
                  <input
                    id="brand-subdomain"
                    className={cn(fieldClass(), 'font-mono')}
                    value={provisionSubdomain}
                    onChange={e => { setProvisionSubdomain(e.target.value.toLowerCase().replace(/\s/g, '-').slice(0, 25)) }}
                    placeholder="ej. festival-costa"
                    autoComplete="off"
                  />
                  {isEditingSubdomain && (
                    <button
                      type="button"
                      onClick={() => { setNeedsProvision(false); setIsEditingSubdomain(false) }}
                      disabled={provisioning}
                      className="h-10 shrink-0 rounded-xl border border-gray-200 px-4 text-[13px] font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-40"
                    >
                      Cancelar
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={provisioning || previewSubdomain.length < 2}
                    style={organizerAccentFilledButtonStyle()}
                    className="h-10 shrink-0 rounded-xl px-4 text-[13px] font-medium shadow-[0_1px_2px_rgba(16,24,40,0.08)] transition-[filter,opacity] hover:brightness-95 disabled:opacity-40"
                  >
                    {provisioning ? (isEditingSubdomain ? 'Guardando…' : 'Configurando…') : 'Confirmar'}
                  </button>
                </div>
              </DrawerField>
            </form>

            <Reveal open={previewSubdomain.length >= 2}>
              <div className="mt-4 overflow-hidden rounded-xl border border-gray-200 bg-white">
                <div className="flex items-center gap-2 border-b border-gray-100 bg-gray-50 px-3 py-2">
                  <div className="flex shrink-0 gap-1.5" aria-hidden>
                    <span className="size-2.5 rounded-full bg-gray-200" />
                    <span className="size-2.5 rounded-full bg-gray-200" />
                    <span className="size-2.5 rounded-full bg-gray-200" />
                  </div>
                  <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md border border-gray-200 bg-white px-2.5 py-1">
                    <Lock size={10} className="shrink-0 text-gray-400" aria-hidden />
                    <span className="truncate font-mono text-[11px] text-gray-500">
                      <span className="text-gray-400">https://</span>
                      <span className="font-medium text-gray-900">{previewSubdomain}</span>
                      .nubapay.app
                    </span>
                  </div>
                </div>
                <div className="flex flex-col gap-2 px-4 py-3" aria-hidden>
                  <div className="flex items-center gap-2">
                    <div className="size-6 shrink-0 rounded-md bg-gray-100" />
                    <div className="h-3 w-28 rounded-full bg-gray-100" />
                  </div>
                  <div className="mt-1 h-2.5 w-3/4 rounded-full bg-gray-100" />
                  <div className="h-2.5 w-1/2 rounded-full bg-gray-100" />
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    <div className="h-14 rounded-lg bg-gray-100" />
                    <div className="h-14 rounded-lg bg-gray-100" />
                    <div className="h-14 rounded-lg bg-gray-100" />
                  </div>
                </div>
              </div>
            </Reveal>
          </SettingsSection>

          {!isEditingSubdomain && (
            <>
              <SettingsSection
                icon={<Sparkles size={15} strokeWidth={1.8} />}
                title="Qué incluye"
                description="Todo se configura después de elegir el nombre."
              >
                <ul className="divide-y divide-gray-100">
                  {BRAND_FEATURES.map(({ icon, title, body }) => (
                    <li key={title} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                      <span className="mt-0.5 shrink-0 text-gray-400" aria-hidden>{icon}</span>
                      <div>
                        <p className="text-[13.5px] font-medium text-gray-900">{title}</p>
                        <p className="mt-0.5 text-[12.5px] leading-relaxed text-gray-500">{body}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </SettingsSection>

              <SettingsSection
                icon={<CircleHelp size={15} strokeWidth={1.8} />}
                title="Preguntas frecuentes"
                description="Lo que más nos consultan antes de empezar."
              >
                <div className="-my-2">
                  {FAQS.map(f => <FaqItem key={f.q} q={f.q} a={f.a} />)}
                </div>
              </SettingsSection>
            </>
          )}
        </div>
        <ToastPortal />
      </div>
    )
  }

  if (blocked || !tenant) {
    return (
      <div className="mx-auto w-full max-w-[920px] pb-20">
        {pageHeading('Marca y dominios')}
        <div className="flex items-start gap-3 rounded-2xl border border-line bg-white p-5 shadow-card">
          <CircleAlert size={16} className="mt-0.5 shrink-0 text-gray-400" aria-hidden />
          <p className="text-[13px] text-gray-600">{blocked ?? 'No disponible.'}</p>
        </div>
        <ToastPortal />
      </div>
    )
  }

  const whitelabelOff = !tenant.partner_whitelabel_enabled
  const titleErr = !seoTitleSuffix.trim() ? 'Escribí el título que va a mostrar la pestaña.' : ''
  const descErr = !seoDescription.trim() ? 'Escribí una descripción corta.' : ''
  const brandInvalid = !!titleErr || !!descErr

  return (
    <div className="mx-auto w-full max-w-[920px] pb-20">
      <style>{ORGANIZER_MOTION_CSS}</style>
      {pageHeading('Marca y dominios', 'Cómo ven tu organización los compradores: nombre, colores, logo y dirección.')}

      {whitelabelOff && (
        <div className="nb-rise mb-8 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-950">
          <CircleAlert size={15} className="mt-0.5 shrink-0 text-amber-600" aria-hidden />
          <p>Tu marca todavía no está visible al público. Podés configurarla ahora y se activa cuando el equipo de Nubapay habilite tu cuenta.</p>
        </div>
      )}

      <div>
        <SettingsSection
          icon={<Globe size={15} strokeWidth={1.8} />}
          title="Tu dirección"
          description="Donde vive tu catálogo en Nubapay. Funciona desde el primer momento."
        >
          <div className="flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 font-mono text-[13px] text-gray-900">
              {tenant.subdomain}.nubapay.app
            </code>
            <CopyButton text={`https://${tenant.subdomain}.nubapay.app`} />
            <button
              type="button"
              aria-label="Cambiar nombre"
              onClick={() => { setProvisionSubdomain(tenant.subdomain); setIsEditingSubdomain(true); setNeedsProvision(true) }}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-[12.5px] font-medium text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900"
            >
              <Pencil size={13} aria-hidden />
              Cambiar
            </button>
          </div>
          <div className="mt-4 flex items-center justify-between gap-4 border-t border-gray-100 pt-4">
            <p className="text-[12.5px] leading-relaxed text-gray-500">¿Preferís no tener subdominio propio?</p>
            <button
              type="button"
              onClick={() => { setLeaveOpen(true) }}
              className="shrink-0 rounded-lg px-2 py-1.5 text-[12.5px] font-medium text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900"
            >
              Usar solo nubapay.app
            </button>
          </div>
        </SettingsSection>

          <SettingsSection
            icon={<Type size={15} strokeWidth={1.8} />}
            title="Nombre y descripción"
            description="Se ven en el catálogo, en la pestaña del navegador y cuando alguien comparte el link."
          >
            <div className="space-y-4">
              <DrawerField label="Nombre visible" htmlFor="brand-name" optional>
                <input
                  id="brand-name"
                  className={fieldClass()}
                  value={displayName}
                  onChange={e => { setDisplayName(e.target.value) }}
                  placeholder="Festival Costa"
                />
              </DrawerField>

              <DrawerField label="Título en el navegador" htmlFor="brand-title" error={tried && titleErr}>
                <input
                  id="brand-title"
                  className={fieldClass(tried && !!titleErr)}
                  value={seoTitleSuffix}
                  onChange={e => { setSeoTitleSuffix(e.target.value) }}
                  placeholder="ej. · Festival Costa"
                />
              </DrawerField>
              <Reveal open={!!seoTitleSuffix.trim()}>
                <BrowserTabPreview title={seoTitleSuffix.trim()} host={`${tenant.subdomain}.nubapay.app`} />
              </Reveal>

              <DrawerField label="Descripción" htmlFor="brand-desc" error={tried && descErr}>
                <textarea
                  id="brand-desc"
                  rows={3}
                  className={cn(fieldClass(tried && !!descErr), 'h-auto resize-none py-2.5 leading-relaxed')}
                  value={seoDescription}
                  onChange={e => { setSeoDescription(e.target.value) }}
                  placeholder="Describí brevemente tu organización o evento."
                />
              </DrawerField>
              <Reveal open={!!seoDescription.trim()}>
                <WhatsAppPreview
                  title={seoTitleSuffix.trim() || displayName.trim() || tenant.subdomain}
                  description={seoDescription.trim()}
                  host={`${tenant.subdomain}.nubapay.app`}
                />
              </Reveal>
            </div>
          </SettingsSection>

          <SettingsSection
            icon={<Palette size={15} strokeWidth={1.8} />}
            title="Colores"
            description="El principal pinta botones y detalles del catálogo. El texto encima se elige solo para que se lea bien."
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <ColorInput label="Color principal" value={primaryColor} onChange={setPrimaryColor} />
              <ColorInput label="Color secundario" value={secondaryColor} onChange={setSecondaryColor} />
            </div>

            <div className="mt-4 overflow-hidden rounded-xl border border-gray-200">
              <div className="flex items-center justify-between gap-3 px-3 py-2.5">
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className="flex h-9 shrink-0 items-center justify-center rounded-xl px-4 ring-1 ring-black/5"
                    style={{ backgroundColor: primaryBackdropLive || '#e5e7eb' }}
                  >
                    <span className="whitespace-nowrap text-[13px] font-medium" style={{ color: accentEffectiveHex }}>
                      Texto de ejemplo
                    </span>
                  </div>
                  <code className="shrink-0 font-mono text-[11px] text-gray-400">{accentEffectiveHex}</code>
                </div>
                <button
                  type="button"
                  onClick={() => { setShowAdvancedAccent(v => !v) }}
                  aria-expanded={showAdvancedAccent}
                  className="flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-medium text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900"
                >
                  Ajustar
                  <ChevronDown
                    size={13}
                    className={cn('transition-transform duration-200', showAdvancedAccent && 'rotate-180')}
                    aria-hidden
                  />
                </button>
              </div>

              <Reveal open={showAdvancedAccent}>
                <div className="flex flex-col gap-3 border-t border-gray-100 px-3 pb-3 pt-3">
                  <p className="text-[12px] leading-relaxed text-gray-500">
                    El color del texto se elige automáticamente para que se lea bien
                    {accentAutoHex && (
                      <>
                        {' '}(sugerido{' '}
                        <code className="rounded bg-gray-100 px-1 py-0.5 font-mono text-[11px]">{accentAutoHex}</code>)
                      </>
                    )}
                    . Podés reemplazarlo por cualquier hex.
                  </p>
                  <DrawerField label="Color manual" htmlFor="brand-accent-text" optional>
                    <input
                      id="brand-accent-text"
                      className={cn(fieldClass(), 'font-mono')}
                      value={accentContrastText}
                      onChange={e => { setAccentContrastText(e.target.value) }}
                      placeholder="Vacío = automático"
                      autoComplete="off"
                    />
                  </DrawerField>
                  {accentManualLowContrast && (
                    <p className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-[12px] leading-relaxed text-amber-900">
                      <CircleAlert size={13} className="mt-0.5 shrink-0 text-amber-600" aria-hidden />
                      El contraste con el fondo es bajo (menos de 3:1 según WCAG). Si es parte de tu marca, está bien, pero revisá cómo se ve en pantalla.
                    </p>
                  )}
                </div>
              </Reveal>
            </div>
          </SettingsSection>

          <SettingsSection
            icon={<ImageIcon size={15} strokeWidth={1.8} />}
            title="Imágenes"
            description="Pegá la dirección de cada imagen. PNG o SVG con fondo transparente se ven mejor."
          >
            <div className="space-y-4">
              <DrawerField label="Logo" htmlFor="brand-logo" optional>
                <input
                  id="brand-logo"
                  className={fieldClass()}
                  value={logoUrl}
                  onChange={e => { setLogoUrl(e.target.value) }}
                  placeholder="https://..."
                />
                <ImagePreview url={logoUrl} label="Logo" />
              </DrawerField>
              <DrawerField
                label="Ícono de la pestaña"
                htmlFor="brand-favicon"
                optional
                hint="La imagen chica que aparece en la pestaña del navegador (favicon)."
              >
                <input
                  id="brand-favicon"
                  className={fieldClass()}
                  value={faviconUrl}
                  onChange={e => { setFaviconUrl(e.target.value) }}
                  placeholder="https://..."
                />
                <ImagePreview url={faviconUrl} label="Favicon" />
              </DrawerField>
            </div>
          </SettingsSection>


        <SettingsSection
          icon={<Link2 size={15} strokeWidth={1.8} />}
          title="Tu propio dominio"
          description="Opcional. Conectá una dirección como pedidos.tumarca.com para que tu catálogo salga bajo tu dominio."
        >
          <form
            noValidate
            className="flex flex-col gap-2 sm:flex-row sm:items-end"
            onSubmit={e => {
              e.preventDefault()
              void handleAddDomain()
            }}
          >
            <div className="flex-1">
              <DrawerField label="Dirección web" htmlFor="brand-hostname">
                <input
                  id="brand-hostname"
                  className={fieldClass()}
                  value={hostnameDraft}
                  onChange={e => { setHostnameDraft(e.target.value) }}
                  placeholder="pedidos.tumarca.com"
                  autoComplete="off"
                />
              </DrawerField>
            </div>
            <button
              type="submit"
              disabled={creatingDomain}
              style={organizerAccentFilledButtonStyle()}
              className="h-10 shrink-0 rounded-xl px-4 text-[13px] font-medium shadow-[0_1px_2px_rgba(16,24,40,0.08)] transition-[filter,opacity] hover:brightness-95 disabled:opacity-50"
            >
              {creatingDomain ? 'Agregando…' : 'Agregar'}
            </button>
          </form>

          {tenant.domains.length > 0 && (
            <ul className="mt-4 flex flex-col gap-3">
              {tenant.domains.map(d => (
                <li key={d.id} className="overflow-hidden rounded-xl border border-gray-200">
                  <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={cn('size-1.5 shrink-0 rounded-full', d.verified ? 'bg-emerald-500' : 'bg-amber-400')}
                        aria-hidden
                      />
                      <span className="truncate text-[13px] font-medium text-gray-900">{d.hostname}</span>
                      <span
                        className={cn(
                          'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium',
                          d.verified ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800',
                        )}
                      >
                        {d.verified ? 'Activo' : 'Pendiente'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => { setDeleteTarget(d) }}
                      aria-label={`Eliminar ${d.hostname}`}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1.5 text-[12px] font-medium text-gray-500 transition-colors hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 size={13} aria-hidden />
                      Eliminar
                    </button>
                  </div>

                  {!d.verified && (
                    <>
                      <div className="flex flex-col gap-2 border-t border-gray-100 px-3 py-3">
                        <p className="text-[12px] font-medium text-gray-700">Registros DNS a configurar</p>
                        <DnsRow
                          type={isApex(d.hostname) ? 'A' : 'CNAME'}
                          name={dnsNameLabel(d.hostname)}
                          value={isApex(d.hostname) ? '216.198.79.1' : 'cname.vercel-dns.com'}
                        />
                        {isApex(d.hostname) && <DnsRow type="CNAME" name="www" value="cname.vercel-dns.com" />}
                        {challengeByHostname[d.hostname] ? (
                          <DnsRow type="TXT" name={dnsNameLabel(d.hostname)} value={challengeByHostname[d.hostname]} />
                        ) : (
                          <p className="text-[12px] text-gray-400">
                            El valor TXT se muestra una sola vez, al agregar el dominio. Si lo perdiste, eliminalo y agregalo de nuevo.
                          </p>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-3 border-t border-gray-100 bg-gray-50/60 px-3 py-2.5">
                        <p className="text-[12px] leading-relaxed text-gray-500">Cuando cargues los registros, verificá. Puede tardar hasta 48 h.</p>
                        <button
                          type="button"
                          onClick={() => void handleVerifyDomain(d.id)}
                          disabled={verifyingId === d.id}
                          style={organizerAccentFilledButtonStyle()}
                          className="h-8 shrink-0 rounded-xl px-3.5 text-[12.5px] font-medium transition-[filter,opacity] hover:brightness-95 disabled:opacity-50"
                        >
                          {verifyingId === d.id ? 'Verificando…' : 'Verificar'}
                        </button>
                      </div>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}

          <div className="mt-4 border-t border-gray-100 pt-3">
            <button
              type="button"
              onClick={() => { setShowDnsGuide(v => !v) }}
              aria-expanded={showDnsGuide}
              className="flex w-full items-center justify-between gap-3 py-1 text-left text-[13px] font-medium text-gray-700 transition-colors hover:text-gray-900"
            >
              ¿Cómo conecto mi dominio?
              <ChevronDown
                size={14}
                className={cn('shrink-0 text-gray-400 transition-transform duration-200', showDnsGuide && 'rotate-180')}
                aria-hidden
              />
            </button>
            <Reveal open={showDnsGuide}>
              <ol className="flex flex-col gap-3 pb-1 pt-3 text-[12.5px] leading-relaxed text-gray-600">
                {DNS_STEPS.map((step, i) => (
                  <li key={i} className="flex gap-2.5">
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-gray-100 text-[11px] font-medium text-gray-600">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </Reveal>
          </div>
        </SettingsSection>

        <SaveBar
          visible={brandDirty}
          message={tried && brandInvalid ? 'Revisá los campos marcados.' : 'Tenés cambios sin guardar.'}
          saving={savingBrand}
          onDiscard={() => { applyTenant(tenant); setTried(false) }}
          onSave={() => {
            setTried(true)
            if (brandInvalid) return
            void handleSaveBranding()
          }}
          saveLabel="Guardar marca"
        />
      </div>

      <ConfirmDialog
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDeleteDomain()}
        title="¿Eliminar dominio?"
        confirmLabel="Eliminar"
      >
        Vas a eliminar <span className="font-medium text-gray-900">{deleteTarget?.hostname}</span>. No se puede deshacer.
      </ConfirmDialog>

      <ConfirmDialog
        isOpen={leaveOpen}
        onClose={() => setLeaveOpen(false)}
        onConfirm={() => void handleLeaveSubdomain()}
        title="Usar solo nubapay.app"
        confirmLabel="Usar solo nubapay.app"
        busyLabel="Cambiando…"
        busy={leaving}
        confirmDisabled={tenant.domains.length > 0}
        tone="primary"
        icon="warning"
      >
        <p>
          Vas a dejar de usar <span className="font-medium text-gray-900">{tenant.subdomain}.nubapay.app</span>. Tus eventos y tu equipo pasan a{' '}
          <span className="font-medium text-gray-900">nubapay.app</span>, con links nuevos del estilo{' '}
          <code className="rounded bg-gray-100 px-1 text-[12px]">nubapay.app/catalogo/tu-evento</code>.
        </p>
        <ul className="mt-2.5 list-disc space-y-1 pl-4">
          <li>Los links que ya compartiste con tu subdominio pueden dejar de funcionar: vas a tener que compartir los nuevos.</li>
          <li>El logo y los colores de tu marca dejan de aplicarse a tus eventos.</li>
          <li>Más adelante podés volver a crear un subdominio desde esta misma pantalla.</li>
        </ul>
        {tenant.domains.length > 0 && (
          <p role="alert" className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-amber-900">
            Primero eliminá tus dominios propios ({tenant.domains.map(d => d.hostname).join(', ')}) en “Tu propio dominio”.
          </p>
        )}
      </ConfirmDialog>

      <ToastPortal />
    </div>
  )
}
