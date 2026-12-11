'use client'

import { Check, Mail, Megaphone, Monitor, Plus, Search, Send, Smartphone, Users, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'

import { ToggleSwitch } from '@/components/organizer/BlocksView'
import { DrawerField, fieldClass } from '@/components/organizer/catalog/CatalogDrawerParts'
import { ORGANIZER_MOTION_CSS } from '@/components/organizer/motionStyles'
import { fullDateTime } from '@/components/organizer/orders/orderUi'
import { usePageTitleClass } from '@/components/organizer/PageTitleContext'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { organizerAccentFilledButtonStyle } from '@/lib/organizerAccentCss'
import {
  countAnnouncementAudience,
  createAnnouncement,
  fetchAllCategories,
  fetchAllWorkspaceProducts,
  fetchAnnouncement,
  fetchAnnouncements,
  fetchTickets,
  previewAnnouncement,
  sendTestAnnouncement,
  type AnnouncementAudienceType,
  type AnnouncementContent,
  type AnnouncementDefaults,
  type AnnouncementStatus,
  type WorkspaceAnnouncement,
} from '@/lib/organizerWorkspace'
import { cn } from '@/lib/utils'
import { SkeletonRegion, TableSkeleton } from '@/components/organizer/skeletons'
import { Skeleton } from '@/components/ui/Skeleton'

type Option = { id: string; name: string; hint?: string }

const AUDIENCES: { key: AnnouncementAudienceType; label: string }[] = [
  { key: 'all', label: 'Todos' },
  { key: 'products', label: 'Producto' },
  { key: 'categories', label: 'Categoría' },
  { key: 'tickets', label: 'Ticket' },
]

const ACCENT_PRESETS = ['#111111', '#2563eb', '#7c3aed', '#db2777', '#ea580c', '#16a34a', '#caff00']

const STATUS_UI: Record<AnnouncementStatus, { label: string; className: string; dot: string }> = {
  sending: { label: 'Enviando', className: 'bg-blue-50 text-blue-800', dot: 'bg-blue-500 animate-pulse' },
  sent: { label: 'Enviado', className: 'bg-emerald-50 text-emerald-800', dot: 'bg-emerald-500' },
  partial: { label: 'Envío parcial', className: 'bg-amber-50 text-amber-800', dot: 'bg-amber-400' },
  failed: { label: 'Falló', className: 'bg-red-50 text-red-700', dot: 'bg-red-500' },
}

const HISTORY_GRID = 'md:grid-cols-[minmax(220px,1.6fr)_minmax(150px,1fr)_120px_128px] md:gap-x-5'

const secondaryButton =
  'inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 text-[13px] font-medium text-gray-700 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors hover:bg-gray-50 hover:text-gray-900 disabled:opacity-50'
const primaryButton =
  'inline-flex h-9 items-center justify-center gap-1.5 rounded-xl px-3.5 text-[13px] font-medium shadow-[0_1px_2px_rgba(16,24,40,0.08)] transition-[filter,opacity] hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-40'

function StatusBadge({ status }: { status: AnnouncementStatus }) {
  const ui = STATUS_UI[status]
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium', ui.className)}>
      <span className={cn('size-1.5 rounded-full', ui.dot)} aria-hidden />
      {ui.label}
    </span>
  )
}

function compradores(n: number) {
  return `${n.toLocaleString('es-AR')} ${n === 1 ? 'comprador' : 'compradores'}`
}

/** Bloque del editor: título chico y su contenido, separados por una línea. */
function ComposerBlock({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="border-t border-gray-100 py-6 first:border-t-0 first:pt-0">
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h3 className="text-[13px] font-medium text-gray-900">{title}</h3>
        {aside}
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  )
}

/** Fila con un interruptor (saludar por nombre, portada, botón). */
function SwitchRow({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="text-[13px] text-gray-800">{label}</p>
        {hint && <p className="text-[11.5px] text-gray-400">{hint}</p>}
      </div>
      <span className="flex items-center">
        <ToggleSwitch checked={checked} onChange={() => onChange(!checked)} />
        <span className="sr-only">{label}</span>
      </span>
    </div>
  )
}

/** Herramienta "Avisos": e-mails del organizador a sus compradores (todos o un segmento). */
export function AnnouncementsView({ eventId }: { eventId: string }) {
  const { show, ToastPortal } = useToast()
  const pageTitleClass = usePageTitleClass()

  const [defaults, setDefaults] = useState<AnnouncementDefaults | null>(null)
  const [history, setHistory] = useState<WorkspaceAnnouncement[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [freshId, setFreshId] = useState<string | null>(null)

  const [composerOpen, setComposerOpen] = useState(false)
  const [mobilePane, setMobilePane] = useState<'edit' | 'preview'>('edit')

  const [options, setOptions] = useState<Record<Exclude<AnnouncementAudienceType, 'all'>, Option[]>>({
    products: [],
    categories: [],
    tickets: [],
  })
  const [audienceType, setAudienceType] = useState<AnnouncementAudienceType>('all')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [optionQuery, setOptionQuery] = useState('')
  const [audienceCount, setAudienceCount] = useState<number | null>(null)

  const [content, setContent] = useState<AnnouncementContent>({
    subject: '',
    title: '',
    body: '',
    ctaLabel: 'Ver catálogo',
    ctaUrl: '',
    accentColor: '#111111',
    showCover: true,
    greetByName: true,
  })
  const [ctaEnabled, setCtaEnabled] = useState(true)

  const [previewHtml, setPreviewHtml] = useState('')
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop')
  const [sendingTest, setSendingTest] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const patch = (p: Partial<AnnouncementContent>) => setContent(prev => ({ ...prev, ...p }))

  /** Lo que se manda al backend: sin botón, el texto y el link van vacíos. */
  const payload = useMemo<AnnouncementContent>(
    () => (ctaEnabled ? content : { ...content, ctaLabel: '', ctaUrl: '' }),
    [content, ctaEnabled],
  )

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      const [ann, prods, cats, tix] = await Promise.all([
        fetchAnnouncements(eventId),
        fetchAllWorkspaceProducts(eventId),
        fetchAllCategories(eventId),
        fetchTickets(eventId),
      ])
      if (!ann.ok) {
        setLoadError(ann.error)
        return
      }
      setHistory(ann.announcements)
      setDefaults(ann.defaults)
      setContent(prev => ({
        ...prev,
        accentColor: ann.defaults.accentColor,
        ctaUrl: prev.ctaUrl || ann.defaults.storefrontUrl,
        showCover: ann.defaults.hasCover,
      }))
      setOptions({
        products: prods.ok ? prods.products.map(p => ({ id: p.id, name: p.name, hint: p.category_name ?? undefined })) : [],
        categories: cats.ok ? cats.categories.map(c => ({ id: c.id, name: c.name })) : [],
        tickets: tix.ok ? tix.tickets.map(t => ({ id: t.id, name: t.name })) : [],
      })
    } catch {
      setLoadError('No se pudieron cargar los avisos')
    } finally {
      setLoading(false)
    }
  }, [eventId])

  useEffect(() => {
    const id = window.requestAnimationFrame(() => void load())
    return () => window.cancelAnimationFrame(id)
  }, [load])

  // Cantidad de destinatarios para la selección actual.
  useEffect(() => {
    if (loading) return
    let cancelled = false
    const id = window.setTimeout(() => {
      if (audienceType !== 'all' && selectedIds.length === 0) {
        setAudienceCount(0)
        return
      }
      setAudienceCount(null)
      void countAnnouncementAudience(eventId, { type: audienceType, ids: selectedIds })
        .then(res => {
          if (!cancelled) setAudienceCount(res.ok ? res.count : 0)
        })
        .catch(() => {
          if (!cancelled) setAudienceCount(0)
        })
    }, 250)
    return () => {
      cancelled = true
      window.clearTimeout(id)
    }
  }, [eventId, audienceType, selectedIds, loading])

  // Vista previa renderizada por el backend (debounce mientras se escribe). Solo con el editor abierto.
  useEffect(() => {
    if (loading || !composerOpen) return
    let cancelled = false
    const id = window.setTimeout(() => {
      void previewAnnouncement(eventId, payload)
        .then(res => {
          if (!cancelled && res.ok) setPreviewHtml(res.html)
        })
        .catch(() => {
          /* se mantiene la última vista previa */
        })
    }, 400)
    return () => {
      cancelled = true
      window.clearTimeout(id)
    }
  }, [eventId, payload, loading, composerOpen])

  // Progreso de los avisos que se están enviando.
  const sendingIds = history
    .filter(a => a.status === 'sending')
    .map(a => a.id)
    .join(',')
  useEffect(() => {
    if (!sendingIds) return
    const id = window.setInterval(() => {
      for (const annId of sendingIds.split(',')) {
        void fetchAnnouncement(eventId, annId)
          .then(res => {
            if (!res.ok) return
            setHistory(prev => prev.map(a => (a.id === annId ? res.announcement : a)))
          })
          .catch(() => {
            /* reintenta en el próximo tick */
          })
      }
    }, 2000)
    return () => window.clearInterval(id)
  }, [eventId, sendingIds])

  // Esc cierra el editor (el borrador queda guardado hasta que se envíe).
  useEffect(() => {
    if (!composerOpen || confirmOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setComposerOpen(false)
    }
    document.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
    }
  }, [composerOpen, confirmOpen])

  const visibleOptions = useMemo(() => {
    if (audienceType === 'all') return []
    const q = optionQuery.trim().toLowerCase()
    const list = options[audienceType]
    return q ? list.filter(o => o.name.toLowerCase().includes(q)) : list
  }, [audienceType, optionQuery, options])

  const toggleOption = (id: string) => setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]))

  const formError = (() => {
    if (!content.subject.trim()) return 'Escribí el asunto'
    if (!content.title.trim()) return 'Escribí el título'
    if (!content.body.trim()) return 'Escribí el mensaje'
    if (ctaEnabled && (!content.ctaLabel.trim() || !/^https?:\/\//i.test(content.ctaUrl.trim())))
      return 'Completá el botón con un link que empiece con https://'
    return ''
  })()
  const sendingNow = history.some(a => a.status === 'sending')
  const canSend = !formError && !!audienceCount && !sendingNow
  const hasDraft = Boolean(content.subject.trim() || content.title.trim() || content.body.trim())

  const onSendTest = async () => {
    if (formError) {
      show(formError, 'error')
      return
    }
    setSendingTest(true)
    try {
      const res = await sendTestAnnouncement(eventId, payload)
      if (!res.ok) show(res.error, 'error')
      else show(`Te mandamos una prueba a ${res.email}`, 'success')
    } catch {
      show('No se pudo enviar la prueba', 'error')
    } finally {
      setSendingTest(false)
    }
  }

  const onConfirmSend = async () => {
    setSubmitting(true)
    try {
      const res = await createAnnouncement(eventId, {
        ...payload,
        audience: { type: audienceType, ids: audienceType === 'all' ? [] : selectedIds },
      })
      if (!res.ok) {
        show(res.error, 'error')
        return
      }
      setHistory(prev => [res.announcement, ...prev])
      setFreshId(res.announcement.id)
      setConfirmOpen(false)
      setComposerOpen(false)
      show('Estamos enviando el aviso', 'success')
      setContent(prev => ({ ...prev, subject: '', title: '', body: '' }))
    } catch {
      show('No se pudo enviar el aviso', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const openComposer = () => {
    setMobilePane('edit')
    setComposerOpen(true)
  }

  const audienceSummary =
    audienceCount == null
      ? 'Calculando…'
      : audienceType !== 'all' && selectedIds.length === 0
        ? 'Elegí al menos una opción'
        : audienceCount === 0
          ? 'Ningún comprador con e-mail para esta selección'
          : `${compradores(audienceCount)} ${audienceCount === 1 ? 'va' : 'van'} a recibir este aviso`

  const title = <h1 className={cn('mb-4 text-[26px] font-medium tracking-tight text-gray-900', pageTitleClass)}>Avisos</h1>

  if (loading && !defaults) {
    return (
      <SkeletonRegion label="Cargando avisos" className="mx-auto max-w-[1080px]">
        {title}
        <div className="mb-4 flex items-center justify-between gap-3">
          <Skeleton className="h-3.5 w-32" />
          <Skeleton className="h-9 w-32 rounded-xl" />
        </div>
        <TableSkeleton
          grid={HISTORY_GRID}
          rows={4}
          header={['w-12', 'w-20', 'w-12', 'w-14']}
          cells={[
            { type: 'stack', avatar: 'square', size: 32, w: ['w-48', 'w-36', 'w-52'], w2: ['w-32', 'w-24', 'w-28'] },
            { type: 'bar', w: 'w-24' },
            { type: 'pill', w: 'w-16' },
            { type: 'text', w: 'w-24' },
          ]}
        />
      </SkeletonRegion>
    )
  }

  if (loadError) {
    return (
      <div className="mx-auto w-full max-w-[1080px]">
        {title}
        <p role="alert" className="rounded-xl border border-red-100 bg-red-50/70 px-4 py-3 text-[13px] text-red-700">
          {loadError}
        </p>
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-[1080px]">
      <style>{ORGANIZER_MOTION_CSS}</style>
      {title}

      {/* Acciones (sin avisos, el botón está en el estado vacío) */}
      {(history.length > 0 || hasDraft) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[13px] text-gray-500">
            {history.length > 0 && (
              <>
                <span className="font-medium tabular-nums text-gray-900">{history.length}</span>{' '}
                {history.length === 1 ? 'aviso enviado' : 'avisos enviados'}
              </>
            )}
          </p>
          <button type="button" onClick={openComposer} style={organizerAccentFilledButtonStyle()} className={primaryButton}>
            {hasDraft ? <Mail size={15} strokeWidth={1.75} aria-hidden /> : <Plus size={15} strokeWidth={2.25} aria-hidden />}
            {hasDraft ? 'Seguir con el borrador' : 'Nuevo aviso'}
          </button>
        </div>
      )}

      {/* Historial */}
      {history.length === 0 ? (
        <div className="rounded-2xl border border-line bg-white px-6 py-14 text-center shadow-card">
          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl bg-gray-50">
            <Megaphone size={20} strokeWidth={1.5} className="text-gray-300" aria-hidden />
          </div>
          <p className="text-[15px] font-medium text-gray-900">Todavía no enviaste avisos</p>
          <p className="mx-auto mt-1 max-w-[400px] text-[13px] text-gray-400">
            Avisá un cambio de horario, una promo o lo que necesiten saber. Van a aparecer acá con su estado.
          </p>
          {!hasDraft && (
            <button type="button" onClick={openComposer} style={organizerAccentFilledButtonStyle()} className={cn(primaryButton, 'mt-5')}>
              <Plus size={15} strokeWidth={2.25} aria-hidden />
              Nuevo aviso
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
          <div className={cn('hidden border-b border-gray-100 bg-gray-50/70 px-4 py-2.5 text-[11px] font-medium text-gray-400 md:grid', HISTORY_GRID)}>
            <span>Aviso</span>
            <span>Entregados</span>
            <span>Estado</span>
            <span className="text-right">Enviado</span>
          </div>
          <ul className="divide-y divide-gray-100">
            {history.map(a => {
              const done = a.sentCount + a.failedCount
              const pct = a.recipientCount ? Math.round((done / a.recipientCount) * 100) : 0
              return (
                <li
                  key={a.id}
                  className={cn('grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-3.5', HISTORY_GRID, freshId === a.id && 'nb-flash')}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="flex size-8 shrink-0 items-center justify-center rounded-lg"
                      style={{ background: `color-mix(in srgb, ${a.accentColor} 14%, white)`, color: a.accentColor }}
                      aria-hidden
                    >
                      <Mail size={15} strokeWidth={1.75} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-gray-900">{a.subject}</p>
                      <p className="truncate text-[12px] text-gray-500">{a.audienceLabel}</p>
                    </div>
                  </div>
                  <span className="justify-self-end md:hidden">
                    <StatusBadge status={a.status} />
                  </span>
                  <div className="col-span-2 min-w-0 md:col-span-1">
                    <p className="text-[12px] tabular-nums text-gray-700">
                      {a.sentCount.toLocaleString('es-AR')} <span className="text-gray-400">de {a.recipientCount.toLocaleString('es-AR')}</span>
                      {a.failedCount > 0 && a.status !== 'sending' && (
                        <span className="text-red-600"> · {a.failedCount.toLocaleString('es-AR')} fallaron</span>
                      )}
                    </p>
                    <div className="mt-1 h-1 w-full max-w-[140px] overflow-hidden rounded-full bg-gray-100">
                      <div
                        className={cn('h-full rounded-full transition-[width]', a.status === 'sending' ? 'bg-blue-500' : a.failedCount > 0 ? 'bg-amber-400' : 'bg-emerald-500')}
                        style={{ width: `${a.status === 'sending' ? pct : a.recipientCount ? Math.round((a.sentCount / a.recipientCount) * 100) : 0}%` }}
                      />
                    </div>
                  </div>
                  <span className="hidden md:block">
                    <StatusBadge status={a.status} />
                  </span>
                  <span className="hidden text-right text-[12px] tabular-nums text-gray-500 md:block">{fullDateTime(a.createdAt)}</span>
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {/* Editor a pantalla completa */}
      {composerOpen && (
        <div role="dialog" aria-modal="true" aria-label="Nuevo aviso" className="nb-fade fixed inset-0 z-50 flex flex-col bg-white">
          {/* Barra superior */}
          <div className="flex h-14 shrink-0 items-center gap-3 border-b border-gray-100 px-3 sm:px-5">
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              aria-label="Cerrar"
              title="Cerrar (Esc). El borrador queda guardado."
              className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900"
            >
              <X size={17} strokeWidth={2} />
            </button>
            <p className="text-[14px] font-medium text-gray-900">Nuevo aviso</p>
            <div className="ml-auto flex items-center gap-2">
              <button type="button" onClick={() => void onSendTest()} disabled={sendingTest} className={cn(secondaryButton, 'hidden sm:inline-flex')}>
                <Mail size={14} strokeWidth={1.75} aria-hidden />
                {sendingTest ? 'Enviando prueba…' : 'Enviarme una prueba'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmOpen(true)}
                disabled={!canSend}
                title={sendingNow ? 'Hay un aviso enviándose' : formError || undefined}
                style={organizerAccentFilledButtonStyle()}
                className={primaryButton}
              >
                <Send size={14} strokeWidth={1.75} aria-hidden />
                {audienceCount ? `Enviar a ${compradores(audienceCount)}` : 'Enviar aviso'}
              </button>
            </div>
          </div>

          {/* Editar / Vista previa (solo en pantallas chicas) */}
          <div className="flex shrink-0 gap-1 border-b border-gray-100 px-4 lg:hidden" role="tablist" aria-label="Editor">
            {(
              [
                ['edit', 'Editar'],
                ['preview', 'Vista previa'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={mobilePane === key}
                onClick={() => setMobilePane(key)}
                className={cn(
                  '-mb-px border-b-2 px-3 py-2.5 text-[13px] transition-colors',
                  mobilePane === key ? 'border-gray-900 font-medium text-gray-900' : 'border-transparent text-gray-500',
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex min-h-0 flex-1">
            {/* Formulario */}
            <div className={cn('min-h-0 w-full overflow-y-auto [scrollbar-color:#e5e7eb_transparent] [scrollbar-width:thin] lg:block lg:w-[520px] lg:shrink-0 lg:border-r lg:border-gray-100', mobilePane === 'edit' ? 'block' : 'hidden')}>
              <div className="mx-auto max-w-[520px] px-5 py-6 sm:px-7">
                <ComposerBlock title="Para">
                  <div className="grid grid-cols-4 gap-1 rounded-xl bg-gray-100 p-1" role="radiogroup" aria-label="Destinatarios">
                    {AUDIENCES.map(a => (
                      <button
                        key={a.key}
                        type="button"
                        role="radio"
                        aria-checked={audienceType === a.key}
                        onClick={() => {
                          setAudienceType(a.key)
                          setSelectedIds([])
                          setOptionQuery('')
                        }}
                        className={cn(
                          'h-8 rounded-lg text-[12.5px] font-medium transition-colors',
                          audienceType === a.key ? 'bg-white text-gray-900 shadow-[0_1px_2px_rgba(16,24,40,0.08)]' : 'text-gray-500 hover:text-gray-900',
                        )}
                      >
                        {a.label}
                      </button>
                    ))}
                  </div>

                  {audienceType !== 'all' && (
                    <div className="overflow-hidden rounded-xl border border-gray-200">
                      <div className="flex items-center gap-2 border-b border-gray-100 px-3">
                        <Search size={14} className="shrink-0 text-gray-400" aria-hidden />
                        <input
                          value={optionQuery}
                          onChange={e => setOptionQuery(e.target.value)}
                          placeholder="Buscar…"
                          aria-label="Buscar opciones"
                          className="h-10 min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-gray-400"
                        />
                        {selectedIds.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setSelectedIds([])}
                            className="shrink-0 text-[12px] font-medium text-gray-500 hover:text-gray-900"
                          >
                            Limpiar ({selectedIds.length})
                          </button>
                        )}
                      </div>
                      <ul className="max-h-[220px] overflow-y-auto p-1.5">
                        {visibleOptions.length === 0 ? (
                          <li className="px-3 py-4 text-center text-[13px] text-gray-400">
                            {options[audienceType].length === 0 ? 'No hay opciones en este evento' : 'Sin resultados'}
                          </li>
                        ) : (
                          visibleOptions.map(o => {
                            const on = selectedIds.includes(o.id)
                            return (
                              <li key={o.id}>
                                <button
                                  type="button"
                                  onClick={() => toggleOption(o.id)}
                                  aria-pressed={on}
                                  className={cn(
                                    'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors',
                                    on ? 'bg-gray-100' : 'hover:bg-gray-50',
                                  )}
                                >
                                  <span
                                    className={cn(
                                      'flex size-4 shrink-0 items-center justify-center rounded border',
                                      on ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-300',
                                    )}
                                    aria-hidden
                                  >
                                    {on ? <Check size={11} strokeWidth={3} /> : null}
                                  </span>
                                  <span className="min-w-0 flex-1 truncate text-[13px] text-gray-900">{o.name}</span>
                                  {o.hint ? <span className="shrink-0 text-[11px] text-gray-400">{o.hint}</span> : null}
                                </button>
                              </li>
                            )
                          })
                        )}
                      </ul>
                    </div>
                  )}

                  <p className={cn('flex items-center gap-2 text-[12.5px]', audienceCount ? 'text-gray-700' : 'text-gray-400')}>
                    <Users size={14} strokeWidth={1.75} className="shrink-0 text-gray-400" aria-hidden />
                    {audienceSummary}
                    <span className="text-gray-400">· solo pedidos pagados con e-mail</span>
                  </p>
                </ComposerBlock>

                <ComposerBlock title="Mensaje">
                  <DrawerField label="Asunto" htmlFor="ann-subject" hint={`${content.subject.length}/200`}>
                    <input
                      id="ann-subject"
                      value={content.subject}
                      maxLength={200}
                      onChange={e => patch({ subject: e.target.value })}
                      placeholder="Ej: Cambió el horario de apertura"
                      className={fieldClass()}
                    />
                  </DrawerField>
                  <DrawerField label="Título" htmlFor="ann-title">
                    <input
                      id="ann-title"
                      value={content.title}
                      maxLength={200}
                      onChange={e => patch({ title: e.target.value })}
                      placeholder="Ej: Abrimos las puertas a las 22 hs"
                      className={fieldClass()}
                    />
                  </DrawerField>
                  <DrawerField label="Mensaje" htmlFor="ann-body" hint="Dejá una línea en blanco para separar párrafos.">
                    <textarea
                      id="ann-body"
                      value={content.body}
                      maxLength={10000}
                      onChange={e => patch({ body: e.target.value })}
                      rows={8}
                      placeholder="Contales a tus compradores lo que necesitan saber…"
                      className={cn(fieldClass(), 'h-auto resize-y py-2.5 leading-relaxed')}
                    />
                  </DrawerField>
                  <SwitchRow
                    label="Saludar por el nombre"
                    hint="Empieza con «¡Hola, Juan!»"
                    checked={content.greetByName}
                    onChange={v => patch({ greetByName: v })}
                  />
                </ComposerBlock>

                <ComposerBlock title="Diseño">
                  <div>
                    <p className="mb-2 text-[12px] font-medium text-gray-700">Color</p>
                    <div className="flex flex-wrap items-center gap-2">
                      {Array.from(new Set([defaults?.accentColor ?? '#111111', ...ACCENT_PRESETS])).map(c => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => patch({ accentColor: c })}
                          aria-label={`Color ${c}`}
                          aria-pressed={content.accentColor === c}
                          className={cn(
                            'size-7 rounded-full border border-black/10 transition-transform hover:scale-105',
                            content.accentColor === c && 'ring-2 ring-gray-900 ring-offset-2',
                          )}
                          style={{ background: c }}
                        />
                      ))}
                      <label
                        className="relative flex size-7 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-dashed border-gray-300 text-[12px] text-gray-500 hover:border-gray-500"
                        title="Otro color"
                      >
                        +
                        <input
                          type="color"
                          value={content.accentColor}
                          onChange={e => patch({ accentColor: e.target.value })}
                          className="absolute inset-0 cursor-pointer opacity-0"
                          aria-label="Elegir otro color"
                        />
                      </label>
                    </div>
                  </div>
                  {defaults?.hasCover ? (
                    <SwitchRow label="Mostrar la portada del evento" checked={content.showCover} onChange={v => patch({ showCover: v })} />
                  ) : null}
                  <SwitchRow label="Agregar un botón" hint="Por ejemplo, para ir al catálogo." checked={ctaEnabled} onChange={setCtaEnabled} />
                  {ctaEnabled && (
                    <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                      <DrawerField label="Texto del botón" htmlFor="ann-cta-label">
                        <input
                          id="ann-cta-label"
                          value={content.ctaLabel}
                          maxLength={60}
                          onChange={e => patch({ ctaLabel: e.target.value })}
                          placeholder="Ver catálogo"
                          className={fieldClass()}
                        />
                      </DrawerField>
                      <DrawerField label="Link" htmlFor="ann-cta-url">
                        <input
                          id="ann-cta-url"
                          value={content.ctaUrl}
                          onChange={e => patch({ ctaUrl: e.target.value })}
                          placeholder="https://"
                          inputMode="url"
                          className={fieldClass()}
                        />
                      </DrawerField>
                    </div>
                  )}
                </ComposerBlock>

                <button type="button" onClick={() => void onSendTest()} disabled={sendingTest} className={cn(secondaryButton, 'w-full sm:hidden')}>
                  <Mail size={14} strokeWidth={1.75} aria-hidden />
                  {sendingTest ? 'Enviando prueba…' : 'Enviarme una prueba'}
                </button>
              </div>
            </div>

            {/* Vista previa */}
            <div className={cn('min-h-0 flex-1 flex-col bg-gray-50 lg:flex', mobilePane === 'preview' ? 'flex' : 'hidden')}>
              <div className="flex shrink-0 items-center justify-between px-5 pt-4">
                <p className="text-[12px] font-medium text-gray-500">Vista previa</p>
                <div className="flex rounded-lg bg-gray-200/70 p-0.5" role="tablist" aria-label="Dispositivo">
                  {(
                    [
                      ['desktop', Monitor, 'Escritorio'],
                      ['mobile', Smartphone, 'Celular'],
                    ] as const
                  ).map(([key, Icon, label]) => (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={previewDevice === key}
                      aria-label={label}
                      onClick={() => setPreviewDevice(key)}
                      className={cn(
                        'rounded-md px-2.5 py-1 transition-colors',
                        previewDevice === key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900',
                      )}
                    >
                      <Icon size={14} strokeWidth={1.75} aria-hidden />
                    </button>
                  ))}
                </div>
              </div>
              <div className="min-h-0 flex-1 p-4 sm:p-5">
                <div
                  className={cn(
                    'mx-auto flex h-full flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-card transition-[max-width] duration-300',
                    previewDevice === 'mobile' ? 'max-w-[390px]' : 'max-w-[760px]',
                  )}
                >
                  <div className="shrink-0 border-b border-gray-100 px-4 py-3">
                    <p className="truncate text-[13px] font-medium text-gray-900">{content.subject.trim() || 'Asunto del aviso'}</p>
                    <p className="truncate text-[12px] text-gray-500">Para: {audienceSummary.toLowerCase()}</p>
                  </div>
                  <iframe title="Vista previa del e-mail" srcDoc={previewHtml} sandbox="" className="min-h-0 w-full flex-1 border-0 bg-[#f4f4f5]" />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <Modal isOpen={confirmOpen} onClose={() => !submitting && setConfirmOpen(false)} title="¿Enviar el aviso?" containerClassName="z-[60]">
        <p className="text-[14px] leading-relaxed text-gray-600">
          Vas a enviar <span className="font-medium text-gray-900">“{content.subject.trim()}”</span> a{' '}
          <span className="font-medium text-gray-900">{compradores(audienceCount ?? 0)}</span>. Una vez enviado no se puede deshacer.
        </p>
        {defaults?.ownerEmail ? <p className="mt-2 text-[12px] text-gray-500">Las respuestas te llegan a {defaults.ownerEmail}.</p> : null}
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setConfirmOpen(false)}
            disabled={submitting}
            className="h-10 rounded-xl px-4 text-[13px] font-medium text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => void onConfirmSend()}
            disabled={submitting}
            style={organizerAccentFilledButtonStyle()}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl px-5 text-[13px] font-medium transition-[filter,opacity] hover:brightness-95 disabled:opacity-50"
          >
            <Send size={14} strokeWidth={1.75} aria-hidden />
            {submitting ? 'Enviando…' : 'Enviar ahora'}
          </button>
        </div>
      </Modal>

      <ToastPortal />
    </div>
  )
}
