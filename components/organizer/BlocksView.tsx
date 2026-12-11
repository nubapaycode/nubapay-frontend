'use client'

import { OverlayBackdrop } from '@/components/ui/OverlayBackdrop'
import { ArrowDown, ArrowUp, ChevronDown, ImageIcon, ImagePlus, LayoutTemplate, Pencil, Search, Trash2, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { DrawerField, fieldClass } from '@/components/organizer/catalog/CatalogDrawerParts'
import { Checkbox } from '@/components/ui/Checkbox'
import { Modal } from '@/components/ui/Modal'
import { Spinner } from '@/components/ui/Spinner'
import { cn } from '@/lib/utils'
import { ORGANIZER_ACCENT_BACKGROUND, organizerAccentFilledButtonStyle } from '@/lib/organizerAccentCss'
import { clearCatalogBlockBanner, uploadCatalogBlockBanner } from '@/lib/supabase/uploadCatalogBlockBanner'
import {
  createCatalogBlock,
  deleteCatalogBlock,
  fetchAllCategories,
  fetchAllWorkspaceProducts,
  fetchCatalogBlocks,
  reorderCatalogBlocks,
  patchCatalogBlock,
  putCatalogBlockProducts,
  type WorkspaceCatalogBlock,
  type WorkspaceCategory,
  type WorkspaceProduct,
} from '@/lib/organizerWorkspace'
import { usePageTitleClass } from '@/components/organizer/PageTitleContext'
import { SkeletonRegion } from '@/components/organizer/skeletons'
import { Skeleton } from '@/components/ui/Skeleton'

export function ToggleSwitch({ checked, disabled, onChange }: { checked: boolean; disabled?: boolean; onChange: () => void }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-busy={disabled ?? false}
      disabled={disabled}
      onClick={onChange}
      className={`rounded-full shrink-0 relative overflow-hidden transition-colors duration-200 ease-out ${
        disabled ? 'opacity-55 cursor-not-allowed' : ''
      }`}
      style={{ width: '40px', height: '22px', background: checked ? ORGANIZER_ACCENT_BACKGROUND : '#E5E7EB' }}
    >
      <span
        className={`absolute top-[3px] w-4 h-4 rounded-full bg-white shadow-md ring-1 ring-black/10 ease-out ${
          disabled ? '' : 'transition-[left] duration-200 ease-out'
        }`}
        style={{ left: checked ? '20px' : '3px' }}
      />
    </button>
  )
}

type CatalogGroupRow = {
  key: string
  label: string
  fullProducts: WorkspaceProduct[]
  displayProducts: WorkspaceProduct[]
}

export function BlocksView({ eventId }: { eventId: string }) {
  const pageTitleClass = usePageTitleClass()
  const [blocks, setBlocks] = useState<WorkspaceCatalogBlock[]>([])
  const [catalog, setCatalog] = useState<WorkspaceProduct[]>([])
  const [categories, setCategories] = useState<WorkspaceCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [drawerMode, setDrawerMode] = useState<'create' | 'edit' | null>(null)
  const [drawerVisible, setDrawerVisible] = useState<'create' | 'edit' | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)

  const [formTitle, setFormTitle] = useState('')
  const [selectedProductIds, setSelectedProductIds] = useState<Set<string>>(() => new Set())
  const [productSearch, setProductSearch] = useState('')
  const [detailExpandedKeys, setDetailExpandedKeys] = useState<Set<string>>(() => new Set())
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const [pendingImageFile, setPendingImageFile] = useState<File | null>(null)
  const [pendingImagePreviewUrl, setPendingImagePreviewUrl] = useState<string | null>(null)
  const [imageUploading, setImageUploading] = useState(false)
  const [editingBannerUrl, setEditingBannerUrl] = useState<string | null>(null)

  const [deleteTarget, setDeleteTarget] = useState<WorkspaceCatalogBlock | null>(null)
  const [deleteSubmitting, setDeleteSubmitting] = useState(false)

  const [togglePending, setTogglePending] = useState<Set<string>>(() => new Set())

  const loadAll = useCallback(async () => {
    setError('')
    const [bl, pr, cat] = await Promise.all([
      fetchCatalogBlocks(eventId),
      fetchAllWorkspaceProducts(eventId),
      fetchAllCategories(eventId),
    ])
    if (!bl.ok) setError(bl.error)
    else setBlocks(bl.blocks)
    if (!pr.ok) setError(e => e || pr.error)
    else setCatalog(pr.products)
    if (!cat.ok) setError(e => e || cat.error)
    else setCategories(cat.categories)
    setLoading(false)
  }, [eventId])

  useEffect(() => {
    setLoading(true)
    loadAll()
  }, [loadAll])

  useEffect(() => {
    if (drawerMode) { setDrawerVisible(drawerMode); return }
    const t = window.setTimeout(() => setDrawerVisible(null), 300)
    return () => window.clearTimeout(t)
  }, [drawerMode])

  useEffect(() => {
    if (!drawerMode) return
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') closeDrawer() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [drawerMode]) // eslint-disable-line react-hooks/exhaustive-deps

  const clearPendingImage = () => {
    if (pendingImagePreviewUrl) URL.revokeObjectURL(pendingImagePreviewUrl)
    setPendingImagePreviewUrl(null)
    setPendingImageFile(null)
  }

  const closeDrawer = () => {
    setDrawerMode(null)
    setEditingId(null)
    setFormTitle('')
    setSelectedProductIds(new Set())
    setProductSearch('')
    setDetailExpandedKeys(new Set())
    setFormError('')
    clearPendingImage()
    setEditingBannerUrl(null)
    setImageUploading(false)
  }

  const openCreate = () => {
    setFormError('')
    setFormTitle('')
    setSelectedProductIds(new Set())
    setProductSearch('')
    setDetailExpandedKeys(new Set())
    setEditingId(null)
    clearPendingImage()
    setEditingBannerUrl(null)
    setDrawerMode('create')
  }

  const openEdit = (b: WorkspaceCatalogBlock) => {
    setFormError('')
    setFormTitle(b.title)
    setSelectedProductIds(new Set(b.products.filter(x => x.is_active).map(x => x.product_id)))
    setProductSearch('')
    setDetailExpandedKeys(new Set())
    setEditingId(b.id)
    clearPendingImage()
    setEditingBannerUrl(b.banner_image_url)
    setDrawerMode('edit')
  }

  const catalogGroups = useMemo((): CatalogGroupRow[] => {
    const q = productSearch.trim().toLowerCase()
    const byCat = new Map<string, WorkspaceProduct[]>()
    for (const p of catalog) {
      const k = p.category_id ?? '__none__'
      const arr = byCat.get(k)
      if (arr) arr.push(p)
      else byCat.set(k, [p])
    }
    for (const arr of byCat.values()) arr.sort((a, b) => a.name.localeCompare(b.name))

    const catMeta = new Map(categories.map(c => [c.id, c]))
    const orderedKeys: string[] = []
    const seen = new Set<string>()
    for (const c of [...categories].sort((a, b) => a.sort_order - b.sort_order)) {
      if (byCat.has(c.id)) {
        orderedKeys.push(c.id)
        seen.add(c.id)
      }
    }
    const orphanKeys = [...byCat.keys()]
      .filter(k => k !== '__none__' && !seen.has(k))
      .sort((a, b) => {
        const la = byCat.get(a)![0]?.category_name ?? a
        const lb = byCat.get(b)![0]?.category_name ?? b
        return la.localeCompare(lb)
      })
    orderedKeys.push(...orphanKeys)
    if (byCat.has('__none__')) orderedKeys.push('__none__')

    const matchesSearch = (p: WorkspaceProduct) => {
      if (!q) return true
      return (
        p.name.toLowerCase().includes(q)
        || (p.category_name?.toLowerCase().includes(q) ?? false)
        || (p.type === 'combo' ? 'combo'.includes(q) : false)
      )
    }

    const rows: CatalogGroupRow[] = []
    for (const key of orderedKeys) {
      const fullProducts = byCat.get(key)!
      const displayProducts = q ? fullProducts.filter(matchesSearch) : fullProducts
      if (q && displayProducts.length === 0) continue

      let label: string
      if (key === '__none__') {
        label = 'Sin categoría'
      } else if (catMeta.has(key)) {
        label = catMeta.get(key)!.name
      } else {
        label = fullProducts[0]?.category_name ?? 'Categoría'
      }
      rows.push({ key, label, fullProducts, displayProducts })
    }
    return rows
  }, [catalog, categories, productSearch])

  const toggleCategoryProducts = (fullProducts: WorkspaceProduct[], add: boolean) => {
    const ids = fullProducts.map(p => p.id)
    setSelectedProductIds(prev => {
      const next = new Set(prev)
      if (add) for (const id of ids) next.add(id)
      else for (const id of ids) next.delete(id)
      return next
    })
  }

  const toggleDetailExpanded = (groupKey: string) => {
    setDetailExpandedKeys(prev => {
      const next = new Set(prev)
      if (next.has(groupKey)) next.delete(groupKey)
      else next.add(groupKey)
      return next
    })
  }

  const toggleProductSelected = (productId: string) => {
    setSelectedProductIds(prev => {
      const next = new Set(prev)
      if (next.has(productId)) next.delete(productId)
      else next.add(productId)
      return next
    })
  }

  const pickPendingImage = (file: File | null) => {
    if (!file) return
    if (pendingImagePreviewUrl) URL.revokeObjectURL(pendingImagePreviewUrl)
    setPendingImagePreviewUrl(URL.createObjectURL(file))
    setPendingImageFile(file)
    setFormError('')
  }

  const onReplaceBanner = async (file: File | null) => {
    if (!file || !editingId) return
    setImageUploading(true)
    setFormError('')
    const res = await uploadCatalogBlockBanner(eventId, editingId, file)
    setImageUploading(false)
    if (!res.ok) {
      setFormError(res.error)
      return
    }
    setEditingBannerUrl(res.block.banner_image_url)
    setBlocks(list => list.map(x => (x.id === res.block.id ? res.block : x)))
  }

  const onClearBanner = async () => {
    if (!editingId) return
    setImageUploading(true)
    setFormError('')
    const res = await clearCatalogBlockBanner(eventId, editingId)
    setImageUploading(false)
    if (!res.ok) {
      setFormError(res.error)
      return
    }
    setEditingBannerUrl(null)
    setBlocks(list => list.map(x => (x.id === res.block.id ? res.block : x)))
  }

  const handleSave = async () => {
    const title = formTitle.trim()
    if (title.length < 2) {
      setFormError('El título debe tener al menos 2 caracteres')
      return
    }
    setSaving(true)
    setFormError('')
    const ids = [...selectedProductIds]

    if (drawerMode === 'create') {
      const res = await createCatalogBlock(eventId, { title, product_ids: ids })
      if (!res.ok) {
        setSaving(false)
        setFormError(res.error)
        return
      }
      let created = res.block
      if (pendingImageFile) {
        const up = await uploadCatalogBlockBanner(eventId, created.id, pendingImageFile)
        if (up.ok) created = up.block
      }
      setSaving(false)
      setBlocks(prev => [...prev, created].sort((a, b) => a.sort_order - b.sort_order))
      closeDrawer()
      return
    }

    if (drawerMode === 'edit' && editingId) {
      const resPatch = await patchCatalogBlock(eventId, editingId, { title })
      if (!resPatch.ok) {
        setSaving(false)
        setFormError(resPatch.error)
        return
      }
      const resPut = await putCatalogBlockProducts(eventId, editingId, ids)
      setSaving(false)
      if (!resPut.ok) {
        setFormError(resPut.error)
        return
      }
      setBlocks(prev => prev.map(x => (x.id === editingId ? resPut.block : x)))
      closeDrawer()
    }
  }

  const [dragId, setDragId] = useState<string | null>(null)
  const dragBefore = useRef<WorkspaceCatalogBlock[] | null>(null)

  /** Guarda el orden nuevo; si falla, vuelve al anterior. */
  const persistOrder = async (next: WorkspaceCatalogBlock[], previous: WorkspaceCatalogBlock[]) => {
    setBlocks(next)
    const res = await reorderCatalogBlocks(eventId, next.map(b => b.id))
    if (!res.ok) {
      setBlocks(previous)
      setError(res.error)
    }
  }

  const move = (index: number, delta: number) => {
    const target = index + delta
    if (target < 0 || target >= blocks.length) return
    const next = [...blocks]
    ;[next[index], next[target]] = [next[target], next[index]]
    void persistOrder(next, blocks)
  }

  const toggleBlockActive = async (b: WorkspaceCatalogBlock) => {
    if (togglePending.has(b.id)) return
    setTogglePending(s => new Set(s).add(b.id))
    const next = !b.is_active
    setBlocks(list => list.map(x => (x.id === b.id ? { ...x, is_active: next } : x)))
    const res = await patchCatalogBlock(eventId, b.id, { is_active: next })
    if (!res.ok) {
      setBlocks(list => list.map(x => (x.id === b.id ? { ...x, is_active: b.is_active } : x)))
      setError(res.error)
    } else {
      setBlocks(list => list.map(x => (x.id === b.id ? res.block : x)))
    }
    setTogglePending(s => {
      const n = new Set(s)
      n.delete(b.id)
      return n
    })
  }

  const confirmDelete = async () => {
    if (!deleteTarget || deleteSubmitting) return
    setDeleteSubmitting(true)
    const res = await deleteCatalogBlock(eventId, deleteTarget.id)
    setDeleteSubmitting(false)
    if (!res.ok) {
      setError(res.error)
      setDeleteTarget(null)
      return
    }
    setBlocks(prev => prev.filter(x => x.id !== deleteTarget.id))
    setDeleteTarget(null)
  }

  const bannerPreview = pendingImagePreviewUrl ?? editingBannerUrl

  if (loading) {
    return (
      <SkeletonRegion label="Cargando bloques">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-[620px] flex-1 space-y-2">
            <Skeleton className={`h-7 w-56 ${pageTitleClass}`} />
            <Skeleton className="h-3.5 w-[min(460px,90%)]" />
          </div>
          <Skeleton className="h-10 w-36 rounded-xl" />
        </div>
        <Skeleton className="mb-3 ml-1 h-3 w-64" />
        <div className="flex flex-col gap-3">
          {[0, 1, 2].map(i => (
            <div key={i} className="flex flex-col overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)] sm:flex-row">
              <Skeleton className="aspect-[16/7] w-full shrink-0 rounded-none sm:aspect-auto sm:h-auto sm:min-h-[132px] sm:w-56" />
              <div className="flex min-w-0 flex-1 flex-col gap-2.5 p-4">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1 space-y-2">
                    <Skeleton className={['h-4 w-40', 'h-4 w-32', 'h-4 w-48'][i]} />
                    <Skeleton className="h-3 w-24" />
                  </div>
                  <Skeleton className="h-5 w-9 rounded-full" />
                  <Skeleton className="size-6 rounded-lg" />
                </div>
                <div className="flex flex-wrap gap-1">
                  {[16, 20, 14, 24, 18].slice(0, 5 - i).map((w, k) => (
                    <Skeleton key={k} className="h-6 rounded-full" style={{ width: w * 4 }} />
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </SkeletonRegion>
    )
  }

  return (
    <div className="w-full min-w-0 max-w-none" style={{ fontFamily: "var(--font-geist-sans), sans-serif" }}>
      <style>{`
        .nb-input:focus { border-color: #0A0A0F !important; box-shadow: 0 0 0 3px rgba(0,0,0,0.06); }
        .nb-block-card { transition: border-color 0.15s, box-shadow 0.15s, transform 0.15s; }
        .nb-block-card:hover { border-color: rgba(0,0,0,0.16) !important; box-shadow: 0 4px 16px rgba(0,0,0,0.04); transform: translateY(-1px); }
      `}</style>

      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-[620px]">
          <h1 className={`text-[26px] font-medium tracking-tight text-gray-900 ${pageTitleClass}`}>Bloques destacados</h1>
          <p className="mt-1 text-[13px] text-gray-500">
            Secciones que aparecen arriba del catálogo, con banner propio y productos elegidos a mano.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          style={organizerAccentFilledButtonStyle()}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-[14px] font-medium shadow-[0_1px_2px_rgba(16,24,40,0.08)] transition-[filter] hover:brightness-95"
        >
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden><path d="M6 1v10M1 6h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
          Nuevo bloque
        </button>
      </header>

      {error && (
        <div className="mb-4 rounded-xl border border-red-100 bg-red-50/70 px-4 py-2.5 text-[13px] text-red-700">{error}</div>
      )}

      {blocks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-14 text-center">
          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl bg-gray-50 text-gray-400">
            <LayoutTemplate size={22} strokeWidth={1.5} aria-hidden />
          </div>
          <p className="text-[16px] font-medium text-gray-900">Sin bloques destacados</p>
          <p className="mx-auto mt-1 max-w-sm text-[13px] text-gray-500">
            Creá el primero para destacar productos con un banner propio, por ejemplo “Promos de la noche” o “Combos para compartir”.
          </p>
          <button
            type="button"
            onClick={openCreate}
            style={organizerAccentFilledButtonStyle()}
            className="mt-5 rounded-xl px-4 py-2 text-[14px] font-medium transition-[filter] hover:brightness-95"
          >
            Crear bloque
          </button>
        </div>
      ) : (
        <>
          <p className="mb-3 px-1 text-[12px] text-gray-500">
            Aparecen arriba del catálogo en este orden{blocks.length > 1 ? ': arrastralos o usá las flechas para cambiarlo.' : '.'}
          </p>
          <ol className="flex flex-col gap-3">
            {blocks.map((b, i) => {
              const activeProducts = b.products.filter(x => x.is_active)
              return (
                <li
                  key={b.id}
                  draggable={blocks.length > 1}
                  onDragStart={e => {
                    e.dataTransfer.effectAllowed = 'move'
                    dragBefore.current = blocks
                    setDragId(b.id)
                  }}
                  onDragOver={e => {
                    if (!dragId || dragId === b.id) return
                    e.preventDefault()
                    setBlocks(list => {
                      const from = list.findIndex(x => x.id === dragId)
                      const to = list.findIndex(x => x.id === b.id)
                      if (from < 0 || to < 0 || from === to) return list
                      const next = [...list]
                      const [moved] = next.splice(from, 1)
                      next.splice(to, 0, moved)
                      return next
                    })
                  }}
                  onDrop={e => e.preventDefault()}
                  onDragEnd={() => {
                    const before = dragBefore.current
                    setDragId(null)
                    dragBefore.current = null
                    if (before && before.map(x => x.id).join() !== blocks.map(x => x.id).join()) {
                      void persistOrder(blocks, before)
                    }
                  }}
                  className={`group flex flex-col overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-[box-shadow,opacity] hover:shadow-[0_6px_20px_-8px_rgba(16,24,40,0.18)] sm:flex-row ${
                    dragId === b.id ? 'opacity-50' : ''
                  }`}
                >
                  {/* Banner */}
                  <div className="relative aspect-[16/7] w-full shrink-0 bg-gray-50 sm:aspect-auto sm:w-56">
                    {b.banner_image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element -- banner subido por el organizador
                      <img src={b.banner_image_url} alt="" className={`size-full object-cover ${b.is_active ? '' : 'grayscale'}`} />
                    ) : (
                      <button
                        type="button"
                        onClick={() => openEdit(b)}
                        className="flex size-full flex-col items-center justify-center gap-1 text-[12px] text-gray-400 transition-colors hover:text-gray-700"
                      >
                        <ImageIcon size={20} strokeWidth={1.5} aria-hidden />
                        Sumar banner
                      </button>
                    )}
                    <span className="absolute left-2.5 top-2.5 flex size-6 items-center justify-center rounded-full bg-white/90 text-[12px] font-medium tabular-nums text-gray-900 shadow-sm backdrop-blur" aria-label={`Posición ${i + 1}`}>
                      {i + 1}
                    </span>
                  </div>

                  {/* Contenido */}
                  <div className="flex min-w-0 flex-1 flex-col gap-2.5 p-4">
                    <div className="flex items-start gap-3">
                      <div className={`min-w-0 flex-1 ${b.is_active ? '' : 'opacity-60'}`}>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEdit(b)}
                            className="truncate text-left text-[15px] font-medium tracking-tight text-gray-900 hover:underline"
                          >
                            {b.title}
                          </button>
                          {!b.is_active && (
                            <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-500">Pausado</span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[12px] text-gray-500">
                          {activeProducts.length === 0
                            ? 'Sin productos elegidos'
                            : `${activeProducts.length} ${activeProducts.length === 1 ? 'producto' : 'productos'}`}
                        </p>
                      </div>
                      <ToggleSwitch checked={b.is_active} disabled={togglePending.has(b.id)} onChange={() => toggleBlockActive(b)} />
                    </div>

                    {activeProducts.length > 0 ? (
                      <ul className="flex flex-wrap gap-1">
                        {activeProducts.slice(0, 8).map(x => (
                          <li key={x.product_id} title={x.name} className="max-w-full truncate rounded-full bg-gray-100 px-2.5 py-1 text-[11px] text-gray-700">
                            {x.name}
                            {x.type === 'combo' && <span className="ml-1 text-gray-400">· combo</span>}
                          </li>
                        ))}
                        {activeProducts.length > 8 && <li className="px-1.5 py-1 text-[11px] text-gray-400">+{activeProducts.length - 8}</li>}
                      </ul>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openEdit(b)}
                        className="self-start text-[12px] font-medium text-gray-900 underline-offset-4 hover:underline"
                      >
                        Elegir productos
                      </button>
                    )}

                    <div className="mt-auto flex items-center gap-1 pt-1">
                      <button
                        type="button"
                        onClick={() => openEdit(b)}
                        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-gray-700 transition-colors hover:bg-gray-100 hover:text-gray-900"
                      >
                        <Pencil size={13} strokeWidth={1.75} aria-hidden />
                        Editar
                      </button>
                      {blocks.length > 1 && (
                        <>
                          <button
                            type="button"
                            onClick={() => move(i, -1)}
                            disabled={i === 0}
                            aria-label={`Subir ${b.title}`}
                            title="Subir"
                            className="rounded-lg p-1.5 text-gray-400 transition-colors enabled:hover:bg-gray-100 enabled:hover:text-gray-900 disabled:opacity-30"
                          >
                            <ArrowUp size={15} strokeWidth={1.75} aria-hidden />
                          </button>
                          <button
                            type="button"
                            onClick={() => move(i, 1)}
                            disabled={i === blocks.length - 1}
                            aria-label={`Bajar ${b.title}`}
                            title="Bajar"
                            className="rounded-lg p-1.5 text-gray-400 transition-colors enabled:hover:bg-gray-100 enabled:hover:text-gray-900 disabled:opacity-30"
                          >
                            <ArrowDown size={15} strokeWidth={1.75} aria-hidden />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(b)}
                        aria-label={`Eliminar ${b.title}`}
                        title="Eliminar"
                        className="ml-auto rounded-lg p-1.5 text-gray-300 transition-colors hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 size={15} strokeWidth={1.75} aria-hidden />
                      </button>
                    </div>
                  </div>
                </li>
              )
            })}
          </ol>
        </>
      )}

      <OverlayBackdrop placement="side" onClick={closeDrawer} visible={Boolean(drawerMode)} className="z-40" />

      <div
        role="dialog"
        aria-modal="true"
        aria-hidden={!drawerMode}
        className={cn(
          'fixed inset-y-0 right-0 z-50 flex w-full flex-col overflow-hidden bg-white shadow-[-24px_0_64px_-16px_rgba(16,24,40,0.28)] transition-transform duration-300 md:inset-y-3 md:right-3 md:w-[480px] md:rounded-2xl md:border md:border-line',
          drawerMode ? 'translate-x-0' : 'translate-x-[calc(100%+6rem)]',
        )}
        style={{ transitionTimingFunction: 'cubic-bezier(0.32, 0.72, 0, 1)' }}
      >
        {drawerVisible && (() => {
          const busy = saving || imageUploading
          const pickBanner = (file: File | null) => {
            if (drawerMode === 'edit') void onReplaceBanner(file)
            else pickPendingImage(file)
          }
          return (
            <>
              {/* Encabezado */}
              <div className="flex shrink-0 items-start justify-between gap-3 border-b border-gray-100 px-6 py-4">
                <div className="min-w-0">
                  <h2 className="text-[17px] font-medium tracking-tight text-gray-900">
                    {drawerVisible === 'create' ? 'Nuevo bloque' : 'Editar bloque'}
                  </h2>
                  <p className="mt-0.5 text-[12.5px] text-gray-500">Un banner y productos que se muestran juntos arriba del catálogo.</p>
                </div>
                <button
                  type="button"
                  onClick={closeDrawer}
                  aria-label="Cerrar"
                  title="Cerrar (Esc)"
                  className="-mr-1.5 rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900"
                >
                  <X size={16} strokeWidth={2} />
                </button>
              </div>

              {/* Cuerpo */}
              <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
                <DrawerField label="Título" htmlFor="block-title">
                  <input
                    id="block-title"
                    type="text"
                    value={formTitle}
                    onChange={e => { setFormTitle(e.target.value); setFormError('') }}
                    placeholder="Ej: Lo más pedido"
                    disabled={busy}
                    className={fieldClass()}
                  />
                </DrawerField>

                {/* Banner */}
                <div>
                  <p className="mb-1.5 text-[12px] font-medium text-gray-700">
                    Banner <span className="font-normal text-gray-400">· opcional</span>
                  </p>
                  <input
                    id="block-banner"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={busy}
                    onChange={e => {
                      pickBanner(e.target.files?.[0] ?? null)
                      e.target.value = ''
                    }}
                  />
                  {bannerPreview ? (
                    <div className="overflow-hidden rounded-xl border border-gray-200">
                      <div className="relative aspect-[16/7] bg-gray-100">
                        {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local o URL de Storage */}
                        <img src={bannerPreview} alt="" className="absolute inset-0 size-full object-cover" />
                        {imageUploading && (
                          <div className="absolute inset-0 flex items-center justify-center bg-white/60">
                            <Spinner size="sm" className="text-gray-900" />
                          </div>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 border-t border-gray-100 px-3 py-2">
                        <span className="text-[11.5px] text-gray-400">Recomendado: 1200 × 525 px</span>
                        <div className="flex items-center gap-1">
                          <label
                            htmlFor="block-banner"
                            className={cn(
                              'inline-flex h-8 items-center rounded-lg border border-gray-200 bg-white px-2.5 text-[12px] font-medium text-gray-700 transition-colors',
                              busy ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:bg-gray-50 hover:text-gray-900',
                            )}
                          >
                            {imageUploading ? 'Subiendo…' : 'Cambiar'}
                          </label>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => (drawerMode === 'edit' ? void onClearBanner() : clearPendingImage())}
                            className="inline-flex h-8 items-center rounded-lg px-2.5 text-[12px] font-medium text-gray-500 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                          >
                            Quitar
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <label
                      htmlFor="block-banner"
                      onDragOver={e => { if (!busy) e.preventDefault() }}
                      onDrop={e => {
                        e.preventDefault()
                        const f = e.dataTransfer.files?.[0]
                        if (f && !busy) pickBanner(f)
                      }}
                      className={cn(
                        'flex aspect-[16/7] w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-gray-300 bg-gray-50/60 transition-colors',
                        busy ? 'cursor-not-allowed' : 'cursor-pointer hover:bg-gray-50',
                      )}
                    >
                      <ImagePlus size={20} strokeWidth={1.5} className="text-gray-400" aria-hidden />
                      <span className="text-[12px] font-medium text-gray-700">{imageUploading ? 'Subiendo…' : 'Subir banner'}</span>
                      <span className="text-[11.5px] text-gray-400">o arrastralo acá · 1200 × 525 px</span>
                    </label>
                  )}
                </div>

                {/* Productos */}
                <div>
                  <div className="mb-1.5 flex items-baseline justify-between">
                    <p className="text-[12px] font-medium text-gray-700">Productos del bloque</p>
                    {selectedProductIds.size > 0 && (
                      <span className="text-[11.5px] tabular-nums text-gray-400">
                        {selectedProductIds.size} {selectedProductIds.size === 1 ? 'elegido' : 'elegidos'}
                      </span>
                    )}
                  </div>
                  <div className="overflow-hidden rounded-xl border border-gray-200">
                    <div className="relative border-b border-gray-100">
                      <Search size={14} strokeWidth={1.75} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden />
                      <input
                        type="text"
                        value={productSearch}
                        onChange={e => setProductSearch(e.target.value)}
                        placeholder="Buscar categoría o producto"
                        aria-label="Buscar categoría o producto"
                        disabled={saving}
                        className="h-10 w-full bg-white pl-9 pr-3 text-[13px] text-gray-900 outline-none placeholder:text-gray-300 disabled:opacity-60"
                      />
                    </div>
                    {catalog.length === 0 ? (
                      <p className="px-4 py-6 text-center text-[12px] text-gray-400">No hay productos en el catálogo.</p>
                    ) : catalogGroups.length === 0 ? (
                      <p className="px-4 py-6 text-center text-[12px] text-gray-400">Sin coincidencias.</p>
                    ) : (
                      <div className="max-h-[360px] divide-y divide-gray-100 overflow-y-auto">
                        {catalogGroups.map(group => {
                          const total = group.fullProducts.length
                          const selectedCount = group.fullProducts.reduce((n, p) => n + (selectedProductIds.has(p.id) ? 1 : 0), 0)
                          const expanded = detailExpandedKeys.has(group.key)
                          const allChecked = selectedCount === total && total > 0
                          return (
                            <div key={group.key}>
                              <div className="flex items-center gap-3 px-3.5 py-2.5">
                                <Checkbox
                                  label={`Elegir todos los productos de ${group.label}`}
                                  checked={allChecked}
                                  indeterminate={selectedCount > 0 && !allChecked}
                                  disabled={saving || total === 0}
                                  onChange={() => toggleCategoryProducts(group.fullProducts, !allChecked)}
                                />
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() => toggleDetailExpanded(group.key)}
                                  aria-expanded={expanded}
                                  aria-label={expanded ? `Ocultar productos de ${group.label}` : `Mostrar productos de ${group.label}`}
                                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                                >
                                  <span className="min-w-0 flex-1">
                                    <span className="block truncate text-[13px] font-medium text-gray-900">{group.label}</span>
                                    <span className="block text-[11.5px] text-gray-400">
                                      {allChecked
                                        ? `Todos · ${total}`
                                        : selectedCount > 0
                                          ? `${selectedCount} de ${total}`
                                          : `${total} producto${total !== 1 ? 's' : ''}`}
                                    </span>
                                  </span>
                                  <ChevronDown
                                    size={14}
                                    strokeWidth={2}
                                    className={cn('shrink-0 text-gray-400 transition-transform', expanded && 'rotate-180')}
                                    aria-hidden
                                  />
                                </button>
                              </div>
                              {expanded &&
                                (group.displayProducts.length === 0 ? (
                                  <p className="border-t border-gray-100 bg-gray-50/60 px-3.5 py-2.5 pl-11 text-[11.5px] text-gray-400">
                                    Sin coincidencias con la búsqueda.
                                  </p>
                                ) : (
                                  <ul className="border-t border-gray-100 bg-gray-50/60">
                                    {group.displayProducts.map(prod => (
                                      <li key={prod.id}>
                                        <div
                                          onClick={() => toggleProductSelected(prod.id)}
                                          className="flex cursor-pointer items-center gap-3 py-2 pl-11 pr-3.5 transition-colors hover:bg-gray-100/60"
                                        >
                                          <Checkbox
                                            label={`Elegir ${prod.name}`}
                                            checked={selectedProductIds.has(prod.id)}
                                            onChange={() => toggleProductSelected(prod.id)}
                                          />
                                          <span className="min-w-0 flex-1">
                                            <span className="block truncate text-[13px] text-gray-900">{prod.name}</span>
                                            <span className="block truncate text-[11.5px] text-gray-400">
                                              {prod.type === 'combo' ? 'Combo' : 'Producto'}
                                              {!prod.is_active && ' · pausado'}
                                            </span>
                                          </span>
                                        </div>
                                      </li>
                                    ))}
                                  </ul>
                                ))}
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {formError && (
                  <p role="alert" className="rounded-xl border border-red-100 bg-red-50/70 px-3.5 py-2.5 text-[13px] text-red-700">{formError}</p>
                )}
              </div>

              {/* Acciones */}
              <div className="flex shrink-0 items-center justify-end gap-2 border-t border-gray-100 px-6 py-4">
                <button
                  type="button"
                  onClick={closeDrawer}
                  className="h-10 rounded-xl px-4 text-[13px] font-medium text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSave}
                  style={organizerAccentFilledButtonStyle()}
                  className="h-10 rounded-xl px-5 text-[13px] font-medium shadow-[0_1px_2px_rgba(16,24,40,0.08)] transition-[filter,opacity] hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? 'Guardando…' : drawerVisible === 'create' ? 'Crear bloque' : 'Guardar cambios'}
                </button>
              </div>
            </>
          )
        })()}
      </div>

      <Modal
        isOpen={deleteTarget !== null}
        onClose={() => {
          if (!deleteSubmitting) setDeleteTarget(null)
        }}
        title="Eliminar bloque"
        containerClassName="z-[70]"
      >
        {deleteTarget && (
          <>
            <p className="text-sm text-gray-600 mb-6 leading-relaxed">
              ¿Eliminar «<span className="font-medium text-gray-900">{deleteTarget.title}</span>»? Los productos no se
              eliminan del catálogo, solo dejan de mostrarse agrupados en este bloque.
            </p>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={deleteSubmitting}
                onClick={() => setDeleteTarget(null)}
                className="rounded-full border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deleteSubmitting}
                onClick={confirmDelete}
                className="rounded-full bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
              >
                {deleteSubmitting ? 'Eliminando…' : 'Eliminar'}
              </button>
            </div>
          </>
        )}
      </Modal>
    </div>
  )
}
