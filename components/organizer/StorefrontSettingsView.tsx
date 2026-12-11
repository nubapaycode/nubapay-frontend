'use client'

import {
  Car,
  Check,
  Copy,
  Download,
  ExternalLink,
  ImageUp,
  LayoutGrid,
  Link2,
  Lock,
  QrCode,
  Share2,
  ShoppingBag,
  Ticket,
  Trash2,
  type LucideIcon,
} from 'lucide-react'
import Image from 'next/image'
import { QRCodeSVG } from 'qrcode.react'
import { useEffect, useRef, useState, type DragEvent } from 'react'

import { ORGANIZER_MOTION_CSS } from '@/components/organizer/motionStyles'
import { usePageTitleClass } from '@/components/organizer/PageTitleContext'
import { SettingsSection, SwitchRow } from '@/components/organizer/settings/SettingsParts'
import { SkeletonRegion } from '@/components/organizer/skeletons'
import { Modal } from '@/components/ui/Modal'
import { Skeleton } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import { parkingPath, ticketsPath } from '@/lib/buyerRoutes'
import { usePublicOrigin } from '@/lib/hooks/usePublicOrigin'
import { EVENT_MODULES, type EventModuleKey, hasModule } from '@/lib/modules'
import { organizerAccentFilledButtonStyle } from '@/lib/organizerAccentCss'
import { fetchOrganizerEventDetail, patchOrganizerEvent } from '@/lib/organizerEvents'
import { catalogPublicPath } from '@/lib/siteOrigin'
import { uploadEventCoverImage } from '@/lib/supabase/uploadEventCover'
import type { OrganizerEventDetail } from '@/lib/types/organizer'
import { cn } from '@/lib/utils'

const CATALOG_QR_SIZE = 240
const QR_EXPORT_SIZE = 1024
const COVER_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif'
const SLUG_TOKEN = '__slug__'

/** Ruta pública de cada módulo: catálogo, tickets y parking comparten portada y slug. */
const MODULE_PATH: Record<EventModuleKey, (slug: string) => string> = {
  catalogo: catalogPublicPath,
  tickets: ticketsPath,
  parking: parkingPath,
}

const MODULE_ICON: Record<EventModuleKey, LucideIcon> = { catalogo: ShoppingBag, tickets: Ticket, parking: Car }

function downloadSvgAsPng(svg: SVGSVGElement, filename: string, pixelSize = QR_EXPORT_SIZE) {
  const svgData = new XMLSerializer().serializeToString(svg)
  const img = new window.Image()
  img.onload = () => {
    const canvas = document.createElement('canvas')
    canvas.width = pixelSize
    canvas.height = pixelSize
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, pixelSize, pixelSize)
    // Margen blanco alrededor (zona de silencio) para que los lectores lo reconozcan impreso.
    const pad = Math.round(pixelSize * 0.08)
    ctx.drawImage(img, pad, pad, pixelSize - pad * 2, pixelSize - pad * 2)
    const link = document.createElement('a')
    link.download = filename
    link.href = canvas.toDataURL('image/png')
    link.click()
  }
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgData)}`
}

/** Lo que se escribe en el enlace: minúsculas, sin tildes, espacios a guiones y nada más que letras, números y guiones. */
function normalizeSlug(v: string): string {
  return v
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-{2,}/g, '-')
}

const smallBtn =
  'inline-flex h-8 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 text-[12px] font-medium text-gray-700 transition-colors hover:bg-gray-50 hover:text-gray-900 disabled:opacity-50'

function StorefrontSkeleton({ pageTitleClass }: { pageTitleClass: string }) {
  const block = (rows: React.ReactNode, key: number) => (
    <div
      key={key}
      className="grid gap-4 border-t border-gray-100 py-8 first:border-t-0 first:pt-0 md:grid-cols-[240px_minmax(0,1fr)] md:gap-10"
    >
      <div className="flex gap-3 md:block">
        <Skeleton className="size-8 shrink-0 rounded-lg md:mb-3" />
        <div className="w-full space-y-2">
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="h-3 w-full max-w-[200px]" />
          <Skeleton className="h-3 w-32" />
        </div>
      </div>
      <div className="rounded-2xl border border-line bg-white p-5 shadow-card">{rows}</div>
    </div>
  )
  return (
    <SkeletonRegion label="Cargando la tienda" className="mx-auto w-full max-w-[920px]">
      <Skeleton className={cn('mb-6 h-7 w-28', pageTitleClass)} />
      {block(<Skeleton className="aspect-[8/3] w-full rounded-xl" />, 0)}
      {block(
        <div className="space-y-1.5">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-10 w-full rounded-xl" />
        </div>,
        1,
      )}
      {block(
        <div className="divide-y divide-gray-100">
          {[0, 1].map(i => (
            <div key={i} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <Skeleton className="size-9 shrink-0 rounded-lg" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3.5 w-20" />
                <Skeleton className="h-3 w-56" />
              </div>
              <Skeleton className="h-8 w-20 rounded-lg" />
              <Skeleton className="h-8 w-14 rounded-lg" />
            </div>
          ))}
        </div>,
        2,
      )}
    </SkeletonRegion>
  )
}

export function StorefrontSettingsView({ eventId }: { eventId: string }) {
  const pageTitleClass = usePageTitleClass()
  const [event, setEvent] = useState<OrganizerEventDetail | null>(null)
  const [loadError, setLoadError] = useState('')
  const [slugDraft, setSlugDraft] = useState('')
  const [slugError, setSlugError] = useState('')
  const [loading, setLoading] = useState(true)
  const [savingSlug, setSavingSlug] = useState(false)
  const [uploadingCover, setUploadingCover] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [savingShortcuts, setSavingShortcuts] = useState(false)
  const [copiedModule, setCopiedModule] = useState<EventModuleKey | null>(null)
  const [qrModule, setQrModule] = useState<EventModuleKey | null>(null)
  const qrContainerRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const { show: showToast, ToastPortal } = useToast()
  const publicOrigin = usePublicOrigin()

  useEffect(() => {
    let cancelled = false
    fetchOrganizerEventDetail(eventId).then(res => {
      if (cancelled) return
      if (res.ok) {
        setEvent(res.event)
        setSlugDraft(res.event.slug)
      } else setLoadError(res.error)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [eventId])

  if (loading) return <StorefrontSkeleton pageTitleClass={pageTitleClass} />

  if (!event) {
    return (
      <div className="mx-auto w-full max-w-[920px]">
        <ToastPortal />
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-800">
          {loadError || 'No se pudo cargar el evento.'}
        </p>
      </div>
    )
  }

  const hasCover = Boolean(event.cover_image_url)
  const modules = EVENT_MODULES.filter(m => hasModule(event.modules, m.key))
  const host = publicOrigin.replace(/^https?:\/\//, '')
  // Prefijo del enlace (lo que va antes del texto editable), según el primer módulo del evento.
  const firstPath = modules[0] ? MODULE_PATH[modules[0].key](SLUG_TOKEN) : catalogPublicPath(SLUG_TOKEN)
  const slugPrefix = `${host}${firstPath.split(SLUG_TOKEN)[0]}`
  const moduleLinks = modules.map(m => ({
    ...m,
    icon: MODULE_ICON[m.key],
    url: hasCover && publicOrigin && event.slug ? `${publicOrigin}${MODULE_PATH[m.key](event.slug)}` : '',
  }))
  const qrLink = moduleLinks.find(l => l.key === qrModule) ?? null
  const slugDirty = slugDraft !== event.slug

  const saveSlug = async () => {
    const next = slugDraft.replace(/^-+|-+$/g, '')
    if (next.length < 2) {
      setSlugError('Tiene que tener al menos 2 caracteres.')
      return
    }
    setSavingSlug(true)
    const res = await patchOrganizerEvent(eventId, { slug: next })
    setSavingSlug(false)
    if (!res.ok) {
      setSlugError(res.error)
      return
    }
    setEvent(res.event)
    setSlugDraft(res.event.slug)
    setSlugError('')
    showToast('Enlace actualizado. Los links viejos dejan de funcionar.', 'success')
  }

  const uploadCover = async (file: File | null | undefined) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      showToast('Elegí una imagen (JPG, PNG o WEBP).', 'error')
      return
    }
    setUploadingCover(true)
    const up = await uploadEventCoverImage(eventId, file)
    if (!up.ok) {
      setUploadingCover(false)
      showToast(up.error, 'error')
      return
    }
    const res = await patchOrganizerEvent(eventId, { cover_image_url: up.publicUrl })
    setUploadingCover(false)
    if (!res.ok) {
      showToast(res.error, 'error')
      return
    }
    setEvent(res.event)
  }

  const removeCover = async () => {
    setUploadingCover(true)
    const res = await patchOrganizerEvent(eventId, { cover_image_url: null })
    setUploadingCover(false)
    if (!res.ok) {
      showToast(res.error, 'error')
      return
    }
    setEvent(res.event)
  }

  const toggleShortcuts = async () => {
    const next = !event.show_category_shortcuts
    setEvent({ ...event, show_category_shortcuts: next })
    setSavingShortcuts(true)
    const res = await patchOrganizerEvent(eventId, { show_category_shortcuts: next })
    setSavingShortcuts(false)
    if (!res.ok) {
      setEvent(e => (e ? { ...e, show_category_shortcuts: !next } : e))
      showToast(res.error, 'error')
      return
    }
    setEvent(res.event)
  }

  const copyLink = async (key: EventModuleKey, url: string) => {
    try {
      await navigator.clipboard.writeText(url)
      setCopiedModule(key)
      setTimeout(() => setCopiedModule(c => (c === key ? null : c)), 2000)
    } catch {
      showToast('No se pudo copiar. Copiá el enlace manualmente.', 'error')
    }
  }

  const downloadQr = () => {
    const svg = qrContainerRef.current?.querySelector('svg')
    if (!svg) {
      showToast('No se pudo generar la imagen del QR.', 'error')
      return
    }
    const safeSlug = (event.slug || 'evento').replace(/[^a-z0-9-]/gi, '-')
    downloadSvgAsPng(svg, `${qrModule ?? 'tienda'}-${safeSlug}.png`)
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    if (!uploadingCover) void uploadCover(e.dataTransfer.files?.[0])
  }

  return (
    <div className="mx-auto w-full max-w-[920px] pb-16">
      <style>{ORGANIZER_MOTION_CSS}</style>
      <ToastPortal />
      <h1 className={cn('mb-6 text-[26px] font-medium tracking-tight text-gray-900', pageTitleClass)}>Tienda</h1>

      <input
        ref={fileRef}
        type="file"
        accept={COVER_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={e => {
          void uploadCover(e.target.files?.[0])
          e.target.value = ''
        }}
      />

      <div>
        {/* --- Portada --- */}
        <SettingsSection
          icon={<ImageUp size={15} strokeWidth={1.8} />}
          title="Portada"
          description="La imagen de arriba de todo en tu tienda, tus tickets y tu parking. Sin portada no se pueden compartir los links."
        >
          <div
            onDragOver={e => {
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={cn(
              'relative aspect-[8/3] w-full overflow-hidden rounded-xl transition-shadow',
              dragging && 'ring-2 ring-gray-900 ring-offset-2',
            )}
          >
            {event.cover_image_url ? (
              <>
                <Image src={event.cover_image_url} alt="Portada del evento" fill className="object-cover" unoptimized />
                <div className="absolute inset-x-0 bottom-0 flex justify-end gap-1.5 bg-gradient-to-t from-black/45 to-transparent p-3 pt-10">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    disabled={uploadingCover}
                    className={cn(smallBtn, 'border-white/0 shadow-sm')}
                  >
                    <ImageUp size={13} strokeWidth={1.9} aria-hidden />
                    Cambiar
                  </button>
                  <button
                    type="button"
                    onClick={() => void removeCover()}
                    disabled={uploadingCover}
                    className={cn(smallBtn, 'border-white/0 text-red-600 shadow-sm hover:text-red-700')}
                  >
                    <Trash2 size={13} strokeWidth={1.9} aria-hidden />
                    Quitar
                  </button>
                </div>
              </>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploadingCover}
                className={cn(
                  'flex size-full flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed text-center transition-colors',
                  dragging ? 'border-gray-900 bg-gray-50' : 'border-gray-300 bg-gray-50/60 hover:border-gray-400 hover:bg-gray-50',
                )}
              >
                <span
                  className="flex size-10 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-500 shadow-sm"
                  aria-hidden
                >
                  <ImageUp size={18} strokeWidth={1.75} />
                </span>
                <span>
                  <span className="block text-[13px] font-medium text-gray-900">Subir portada</span>
                  <span className="mt-0.5 block text-[12px] text-gray-500">Arrastrá una imagen o tocá para elegir</span>
                </span>
              </button>
            )}
            {uploadingCover && (
              <div className="nb-fade absolute inset-0 flex items-center justify-center bg-white/75 text-[13px] font-medium text-gray-700 backdrop-blur-[2px]">
                Subiendo…
              </div>
            )}
          </div>
          <p className="mt-2.5 text-[11.5px] text-gray-400">JPG, PNG o WEBP · Medida recomendada: 1600 × 600 px</p>
        </SettingsSection>

        {/* --- Enlace --- */}
        <SettingsSection
          icon={<Link2 size={15} strokeWidth={1.8} />}
          title="Enlace"
          description="El texto de tu dirección pública. Elegí algo corto y fácil de dictar."
        >
          {!hasCover ? (
            <div className="flex items-start gap-3 rounded-xl bg-gray-50 px-4 py-3.5">
              <Lock size={15} className="mt-0.5 shrink-0 text-gray-400" aria-hidden />
              <p className="text-[12.5px] leading-relaxed text-gray-600">
                Primero subí una portada. Después vas a poder elegir el enlace y compartirlo por WhatsApp, Instagram o donde quieras.
              </p>
            </div>
          ) : (
            <form
              noValidate
              onSubmit={e => {
                e.preventDefault()
                void saveSlug()
              }}
            >
              <label htmlFor="store-slug" className="mb-1.5 block text-[12px] font-medium text-gray-700">
                Dirección
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <div
                  className={cn(
                    'flex h-10 min-w-0 flex-1 items-center overflow-hidden rounded-xl border bg-white text-[13px] transition focus-within:ring-4',
                    slugError
                      ? 'border-red-300 focus-within:border-red-400 focus-within:ring-red-500/10'
                      : 'border-gray-200 hover:border-gray-300 focus-within:border-gray-900 focus-within:ring-gray-900/5',
                  )}
                >
                  <span className="hidden h-full shrink-0 items-center border-r border-gray-100 bg-gray-50 px-3 text-gray-400 sm:flex">
                    {slugPrefix}
                  </span>
                  <input
                    id="store-slug"
                    value={slugDraft}
                    onChange={e => {
                      setSlugDraft(normalizeSlug(e.target.value))
                      setSlugError('')
                    }}
                    placeholder="mi-festival-2026"
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={80}
                    className="h-full min-w-0 flex-1 bg-transparent px-3 text-gray-900 outline-none placeholder:text-gray-300"
                  />
                </div>
                {slugDirty && (
                  <div className="nb-fade flex shrink-0 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSlugDraft(event.slug)
                        setSlugError('')
                      }}
                      className="h-10 rounded-xl px-3 text-[13px] font-medium text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={savingSlug}
                      style={organizerAccentFilledButtonStyle()}
                      className="h-10 rounded-xl px-4 text-[13px] font-medium shadow-[0_1px_2px_rgba(16,24,40,0.08)] transition-[filter,opacity] hover:brightness-95 disabled:opacity-50"
                    >
                      {savingSlug ? 'Guardando…' : 'Guardar'}
                    </button>
                  </div>
                )}
              </div>
              {slugError ? (
                <p role="alert" className="mt-1.5 text-[11.5px] text-red-600">
                  {slugError}
                </p>
              ) : (
                <p className="mt-1.5 text-[11.5px] text-gray-400">
                  {slugDirty
                    ? 'Si lo cambiás, los links y QR que ya compartiste dejan de funcionar.'
                    : 'Letras minúsculas, números y guiones. No puede repetirse con otro evento.'}
                </p>
              )}
            </form>
          )}
        </SettingsSection>

        {/* --- Compartir --- */}
        <SettingsSection
          icon={<Share2 size={15} strokeWidth={1.8} />}
          title="Compartir"
          description="Un link por cada cosa que vendés. Copialo o descargá el QR para imprimirlo."
        >
          {modules.length === 0 ? (
            <p className="text-[13px] text-gray-600">
              Tu cuenta todavía no tiene herramientas de venta habilitadas. Escribinos para activarlas.
            </p>
          ) : (
            <ul className={cn('divide-y divide-gray-100', !hasCover && 'opacity-60')}>
              {moduleLinks.map(link => (
                <li key={link.key} className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-600" aria-hidden>
                      <link.icon size={16} strokeWidth={1.75} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-medium text-gray-900">{link.label}</p>
                      <p className="truncate text-[12px] text-gray-500">
                        {link.url
                          ? link.url.replace(/^https?:\/\//, '')
                          : hasCover
                            ? 'Falta configurar la dirección del sitio.'
                            : 'Se activa cuando subas la portada.'}
                      </p>
                    </div>
                  </div>
                  {link.url && (
                    <div className="flex shrink-0 gap-1.5 pl-12 sm:pl-0">
                      <button type="button" onClick={() => void copyLink(link.key, link.url)} className={smallBtn}>
                        {copiedModule === link.key ? (
                          <Check size={13} strokeWidth={2.2} className="text-emerald-600" aria-hidden />
                        ) : (
                          <Copy size={13} strokeWidth={1.9} aria-hidden />
                        )}
                        {copiedModule === link.key ? 'Copiado' : 'Copiar'}
                      </button>
                      <a href={link.url} target="_blank" rel="noopener noreferrer" className={smallBtn} aria-label={`Abrir ${link.label}`}>
                        <ExternalLink size={13} strokeWidth={1.9} aria-hidden />
                        Abrir
                      </a>
                      <button type="button" onClick={() => setQrModule(link.key)} className={smallBtn} aria-label={`QR de ${link.label}`}>
                        <QrCode size={13} strokeWidth={1.9} aria-hidden />
                        QR
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </SettingsSection>

        {/* --- Catálogo --- */}
        {hasModule(event.modules, 'catalogo') && (
          <SettingsSection
            icon={<LayoutGrid size={15} strokeWidth={1.8} />}
            title="Catálogo"
            description="Cómo ve los productos el comprador. Se guarda apenas lo cambiás."
          >
            <SwitchRow
              title="Empezar por las categorías"
              description="Antes de ver los productos, el comprador elige una categoría (o “Ver todos”). Sirve cuando hay muchos productos."
              checked={event.show_category_shortcuts}
              onChange={() => void toggleShortcuts()}
              disabled={savingShortcuts}
            />
          </SettingsSection>
        )}
      </div>

      <Modal isOpen={qrLink !== null && Boolean(qrLink.url)} onClose={() => setQrModule(null)} className="max-w-sm">
        <div className="flex flex-col items-center text-center">
          <h2 className="text-[15px] font-medium text-gray-900">QR de {qrLink?.label}</h2>
          <p className="mt-1 text-[12.5px] text-gray-500">Al escanearlo abre la página pública.</p>
          <div ref={qrContainerRef} className="my-5 rounded-2xl border border-gray-200 bg-white p-4">
            {qrLink?.url ? (
              <QRCodeSVG value={qrLink.url} size={CATALOG_QR_SIZE} bgColor="#ffffff" fgColor="#0A0A0F" level="M" marginSize={0} />
            ) : null}
          </div>
          <p className="mb-5 max-w-full truncate text-[12px] text-gray-500">{qrLink?.url.replace(/^https?:\/\//, '')}</p>
          <div className="flex w-full gap-2">
            <button
              type="button"
              onClick={() => setQrModule(null)}
              className="h-10 flex-1 rounded-xl px-4 text-[13px] font-medium text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900"
            >
              Cerrar
            </button>
            <button
              type="button"
              onClick={downloadQr}
              style={organizerAccentFilledButtonStyle()}
              className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl px-4 text-[13px] font-medium shadow-[0_1px_2px_rgba(16,24,40,0.08)] transition-[filter] hover:brightness-95"
            >
              <Download size={14} strokeWidth={1.9} aria-hidden />
              Descargar PNG
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
