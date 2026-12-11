'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { BadgePercent, Boxes, ListTree, Minus, Package, Pencil, Plus, Search, Trash2, X } from 'lucide-react'

import { DateTimeField } from '@/components/organizer/DateTimeField'
import { ComboSavings, DrawerField, PhotoField, PriceInput, fieldClass } from '@/components/organizer/catalog/CatalogDrawerParts'
import { CatalogItemRow, NewItemMenu } from '@/components/organizer/catalog/CatalogParts'
import { Modal } from '@/components/ui/Modal'
import { OverlayBackdrop } from '@/components/ui/OverlayBackdrop'
import { PaginationBar } from '@/components/ui/PaginationBar'
import { Spinner } from '@/components/ui/Spinner'
import { Skeleton } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import {
  createCategory,
  createWorkspaceProduct,
  deleteCategory,
  deleteWorkspaceProduct,
  patchCategory,
  deleteWorkspaceProductPromotion,
  fetchAllCategories,
  fetchAllWorkspaceProducts,
  fetchWorkspaceProductPromotions,
  fetchWorkspaceProducts,
  patchWorkspaceProduct,
  upsertWorkspaceProductPromotion,
  type PaginationMeta,
  type WorkspaceCategory,
  type WorkspaceProduct,
  type WorkspaceProductPromotion,
  type WorkspaceProductsCounts,
  reorderWorkspaceProducts,
} from '@/lib/organizerWorkspace'
import {
  clearWorkspaceProductImage,
  uploadWorkspaceProductImage,
} from '@/lib/supabase/uploadProductImage'
import { cn, formatPrice } from '@/lib/utils'
import { ORGANIZER_ACCENT_BACKGROUND, ORGANIZER_ACCENT_FOREGROUND, organizerAccentFilledButtonStyle } from '@/lib/organizerAccentCss'
import { usePageTitleClass } from '@/components/organizer/PageTitleContext'
import { SkeletonRegion, TabsSkeleton, ToolbarSkeleton } from '@/components/organizer/skeletons'

function ToggleSwitch({
  checked,
  disabled,
  onChange,
}: {
  checked: boolean
  disabled?: boolean
  onChange: () => void
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-busy={disabled ?? false}
      disabled={disabled}
      onClick={onChange}
      className={`w-10 h-5.5 rounded-full shrink-0 relative overflow-hidden transition-colors duration-200 ease-out ${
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

type NubaSelectOption = { value: string; label: string }

function NubaSelect({
  value,
  onChange,
  options,
  disabled,
  ariaLabel,
  fullWidth,
  minWidth,
}: {
  value: string
  onChange: (v: string) => void
  options: NubaSelectOption[]
  disabled?: boolean
  ariaLabel?: string
  fullWidth?: boolean
  minWidth?: number
}) {
  const [open, setOpen] = useState(false)
  const wrapperRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return
    const handleClick = (e: MouseEvent) => {
      if (!wrapperRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('mousedown', handleClick)
    window.addEventListener('keydown', handleKey)
    return () => {
      window.removeEventListener('mousedown', handleClick)
      window.removeEventListener('keydown', handleKey)
    }
  }, [open])

  const current = options.find(o => o.value === value)

  return (
    <div ref={wrapperRef} style={{ position: 'relative', width: fullWidth ? '100%' : 'auto', minWidth: minWidth ?? undefined }}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(o => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          borderRadius: '12px',
          border: '1px solid ' + (open ? '#0A0A0F' : 'rgba(0,0,0,0.1)'),
          background: '#FAFAFA',
          padding: '10px 14px',
          fontSize: '13px',
          color: '#0A0A0F',
          cursor: disabled ? 'not-allowed' : 'pointer',
          opacity: disabled ? 0.6 : 1,
          textAlign: 'left',
          boxShadow: open ? '0 0 0 4px rgba(17,24,39,0.05)' : 'none',
          transition: 'border-color 0.15s, box-shadow 0.15s',
          outline: 'none',
          boxSizing: 'border-box',
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {current?.label ?? options[0]?.label}
        </span>
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" style={{ flexShrink: 0, color: '#6B7280', transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }}>
          <path d="M3 4.5L6 7.5L9 4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </button>
      {open && (
        <div
          role="listbox"
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: 0,
            right: 0,
            zIndex: 60,
            background: '#FFFFFF',
            border: '1px solid rgba(0,0,0,0.1)',
            borderRadius: '14px',
            boxShadow: '0 12px 32px rgba(0,0,0,0.12)',
            padding: '6px',
            maxHeight: '260px',
            overflowY: 'auto',
            animation: 'nb-select-pop 0.15s cubic-bezier(0.16,1,0.3,1)',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
          }}
        >
          {options.map(opt => {
            const selected = opt.value === value
            return (
              <button
                key={opt.value || '__none__'}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => { onChange(opt.value); setOpen(false) }}
                className="nb-select-opt"
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  background: selected ? ORGANIZER_ACCENT_BACKGROUND : 'transparent',
                  border: 'none',
                  borderRadius: '10px',
                  padding: '9px 12px',
                  fontSize: '13px',
                  fontWeight: selected ? 500 : 400,
                  color: selected ? ORGANIZER_ACCENT_FOREGROUND : '#0A0A0F',
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{opt.label}</span>
                {selected && (
                  <svg width="12" height="10" viewBox="0 0 12 10" fill="none" style={{ flexShrink: 0, color: ORGANIZER_ACCENT_FOREGROUND }}>
                    <path d="M1 5l3 3 7-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}


type DeleteConfirmTarget =
  | { kind: 'category'; id: string; name: string }
  | { kind: 'catalog'; id: string; name: string; variant: 'single' | 'combo' }

/** Estado del catálogo filtrado en el servidor (antes se filtraba solo la página cargada). */
type CatalogStatusFilter = 'all' | 'active' | 'paused' | 'no_image'

type ComboPickerEntry = { product_id: string; quantity: number; displayName?: string }

const PRODUCT_PAGE_SIZE = 20

export function ProductsView({ eventId }: { eventId: string }) {
  const pageTitleClass = usePageTitleClass()
  const { show: showToast, ToastPortal } = useToast()
  const [categories, setCategories] = useState<WorkspaceCategory[]>([])
  const [products, setProducts] = useState<WorkspaceProduct[]>([])
  const [productPage, setProductPage] = useState(1)
  const [productPagination, setProductPagination] = useState<PaginationMeta>({
    page: 1,
    page_size: PRODUCT_PAGE_SIZE,
    total: 0,
  })
  const [catalogTab, setCatalogTab] = useState<'products' | 'combos'>('products')
  const [catalogSearchInput, setCatalogSearchInput] = useState('')
  const [catalogSearchQ, setCatalogSearchQ] = useState('')
  const [filterCategoryId, setFilterCategoryId] = useState('')
  const [comboDrawerSingles, setComboDrawerSingles] = useState<WorkspaceProduct[]>([])
  const [comboDrawerSinglesLoading, setComboDrawerSinglesLoading] = useState(false)
  const [loading, setLoading] = useState(true)
  const [listLoading, setListLoading] = useState(false)
  const [filterStatus, setFilterStatus] = useState<CatalogStatusFilter>('all')
  const [catalogCounts, setCatalogCounts] = useState<WorkspaceProductsCounts | null>(null)
  const [selectingAllPages, setSelectingAllPages] = useState(false)
  const [error, setError] = useState('')
  const [drawerMode, setDrawerMode] = useState<'product' | 'combo' | 'categories' | null>(null)
  const [drawerContent, setDrawerContent] = useState<'product' | 'combo' | 'categories' | null>(null)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set())
  const [bulkSubmitting, setBulkSubmitting] = useState(false)
  const [bulkConfirm, setBulkConfirm] = useState<null | 'delete' | 'pause' | 'activate'>(null)
  const [draggedId, setDraggedId] = useState<string | null>(null)
  const [dragOverId, setDragOverId] = useState<string | null>(null)
  const [editingCatalogId, setEditingCatalogId] = useState<string | null>(null)

  const [catName, setCatName] = useState('')
  const [editingCatId, setEditingCatId] = useState<string | null>(null)
  const [editingCatName, setEditingCatName] = useState('')
  const [savingCat, setSavingCat] = useState(false)

  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [description, setDescription] = useState('')
  const [categoryId, setCategoryId] = useState<string>('')
  const [nameError, setNameError] = useState(false)
  const [priceError, setPriceError] = useState(false)

  const [comboName, setComboName] = useState('')
  const [comboPrice, setComboPrice] = useState('')
  const [comboPickerItems, setComboPickerItems] = useState<ComboPickerEntry[]>([])
  const [comboPickerQuery, setComboPickerQuery] = useState('')
  const [comboDesc, setComboDesc] = useState('')
  const [comboNameError, setComboNameError] = useState(false)
  const [comboPriceError, setComboPriceError] = useState(false)

  const [productTogglePending, setProductTogglePending] = useState<Set<string>>(() => new Set())


  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<DeleteConfirmTarget | null>(null)
  const [deleteSubmitting, setDeleteSubmitting] = useState(false)

  const [pendingImageFile, setPendingImageFile] = useState<File | null>(null)
  const [pendingImagePreviewUrl, setPendingImagePreviewUrl] = useState<string | null>(null)
  const [imageUploading, setImageUploading] = useState(false)

  const [promotionsByProductId, setPromotionsByProductId] = useState<Record<string, WorkspaceProductPromotion>>({})
  const [promoModalProduct, setPromoModalProduct] = useState<WorkspaceProduct | null>(null)
  const [promoBadge, setPromoBadge] = useState('')
  const [promoPrice, setPromoPrice] = useState('')
  const [promoActive, setPromoActive] = useState(true)
  const [promoStarts, setPromoStarts] = useState('')
  const [promoEnds, setPromoEnds] = useState('')
  const [promoSaving, setPromoSaving] = useState(false)
  const [promoError, setPromoError] = useState('')

  const clearPendingImage = () => {
    if (pendingImagePreviewUrl) URL.revokeObjectURL(pendingImagePreviewUrl)
    setPendingImagePreviewUrl(null)
    setPendingImageFile(null)
  }

  const closePromoModal = (force = false) => {
    if (!force && promoSaving) return
    setPromoModalProduct(null)
    setPromoError('')
  }

  const openPromoModal = (p: WorkspaceProduct) => {
    const existing = promotionsByProductId[p.id]
    setPromoModalProduct(p)
    setPromoBadge(existing?.badge_label ?? '')
    setPromoPrice(existing?.promo_price != null ? String(existing.promo_price) : '')
    setPromoActive(existing?.is_active ?? true)
    const s = existing?.starts_at
    const e = existing?.ends_at
    setPromoStarts(s && s.includes('T') ? s.slice(0, 16) : '')
    setPromoEnds(e && e.includes('T') ? e.slice(0, 16) : '')
    setPromoError('')
  }

  const savePromo = async () => {
    if (!promoModalProduct) return
    const badge = promoBadge.trim()
    if (badge.length < 1 || badge.length > 80) {
      setPromoError('La etiqueta debe tener entre 1 y 80 caracteres')
      return
    }
    const rawPrice = promoPrice.trim()
    let promo_price: number | null = null
    if (rawPrice !== '') {
      const n = Number(rawPrice.replace(',', '.'))
      if (Number.isNaN(n) || n < 0) {
        setPromoError('Precio promocional inválido')
        return
      }
      if (n >= promoModalProduct.price) {
        setPromoError('El precio promo debe ser menor al precio de lista')
        return
      }
      promo_price = n
    }
    let starts_iso: string | null = null
    let ends_iso: string | null = null
    if (promoStarts.trim()) {
      const d = new Date(promoStarts)
      if (Number.isNaN(d.getTime())) {
        setPromoError('Fecha de inicio inválida')
        return
      }
      starts_iso = d.toISOString()
    }
    if (promoEnds.trim()) {
      const d = new Date(promoEnds)
      if (Number.isNaN(d.getTime())) {
        setPromoError('Fecha de fin inválida')
        return
      }
      ends_iso = d.toISOString()
    }

    setPromoSaving(true)
    setPromoError('')
    const res = await upsertWorkspaceProductPromotion(eventId, promoModalProduct.id, {
      badge_label: badge,
      promo_price,
      is_active: promoActive,
      starts_at: starts_iso,
      ends_at: ends_iso,
    })
    setPromoSaving(false)
    if (!res.ok) {
      setPromoError(res.error)
      return
    }
    setPromotionsByProductId(prev => ({ ...prev, [res.promotion.product_id]: res.promotion }))
    closePromoModal(true)
    showToast('Promoción guardada', 'success')
  }

  const deletePromo = async () => {
    if (!promoModalProduct) return
    setPromoSaving(true)
    setPromoError('')
    const res = await deleteWorkspaceProductPromotion(eventId, promoModalProduct.id)
    setPromoSaving(false)
    if (!res.ok) {
      setPromoError(res.error)
      return
    }
    setPromotionsByProductId(prev => {
      const next = { ...prev }
      delete next[promoModalProduct.id]
      return next
    })
    closePromoModal(true)
    showToast('Promoción quitada', 'info')
  }

  const loadAll = useCallback(async () => {
    setError('')
    const [c, p, promoRes] = await Promise.all([
      fetchAllCategories(eventId),
      fetchWorkspaceProducts(eventId, {
        page: productPage,
        pageSize: PRODUCT_PAGE_SIZE,
        type: catalogTab === 'products' ? 'single' : 'combo',
        q: catalogSearchQ || undefined,
        categoryId: filterCategoryId || undefined,
        isActive: filterStatus === 'active' ? true : filterStatus === 'paused' ? false : undefined,
        noImage: filterStatus === 'no_image' || undefined,
      }),
      fetchWorkspaceProductPromotions(eventId),
    ])
    if (!c.ok) setError(c.error)
    else setCategories(c.categories)
    if (!p.ok) setError(e => e || p.error)
    else {
      setProducts(p.products)
      setProductPagination(p.pagination)
      setCatalogCounts(p.counts)
    }
    if (!promoRes.ok) setError(e => e || promoRes.error)
    else {
      const m: Record<string, WorkspaceProductPromotion> = {}
      for (const row of promoRes.promotions) m[row.product_id] = row
      setPromotionsByProductId(m)
    }
    setLoading(false)
    setListLoading(false)
  }, [eventId, productPage, catalogTab, catalogSearchQ, filterCategoryId, filterStatus])

  useEffect(() => {
    const t = window.setTimeout(() => setCatalogSearchQ(catalogSearchInput.trim()), 350)
    return () => window.clearTimeout(t)
  }, [catalogSearchInput])

  useLayoutEffect(() => {
    setProductPage(1)
    setSelectedIds(new Set())
    setFilterStatus('all')
  }, [catalogTab, catalogSearchQ, filterCategoryId])

  useEffect(() => {
    setListLoading(true)
    loadAll()
  }, [loadAll])

  // Keep last drawer content rendered during slide-out animation
  useEffect(() => {
    if (drawerMode) {
      setDrawerContent(drawerMode)
      return
    }
    const t = window.setTimeout(() => setDrawerContent(null), 300)
    return () => window.clearTimeout(t)
  }, [drawerMode])

  // ESC closes drawer / bulk confirm
  useEffect(() => {
    if (!drawerMode && bulkConfirm === null) return
    const handler = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (bulkConfirm) setBulkConfirm(null)
      else if (drawerMode) closeDrawer()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [drawerMode, bulkConfirm])

  useEffect(() => {
    if (drawerMode !== 'combo') {
      setComboDrawerSingles([])
      setComboDrawerSinglesLoading(false)
      return
    }
    let cancelled = false
    setComboDrawerSinglesLoading(true)
    fetchAllWorkspaceProducts(eventId, { type: 'single' }).then(res => {
      if (cancelled) return
      setComboDrawerSinglesLoading(false)
      if (!res.ok) {
        setError(res.error)
        setComboDrawerSingles([])
        return
      }
      setComboDrawerSingles(res.products)
    })
    return () => {
      cancelled = true
    }
  }, [drawerMode, eventId])

  const hasCatalogFilters =
    catalogSearchInput.trim().length > 0 || Boolean(filterCategoryId) || filterStatus !== 'all'

  const visibleProducts = products

  const openNewProduct = () => {
    setFormError('')
    clearPendingImage()
    setEditingCatalogId(null)
    setName('')
    setPrice('')
    setDescription('')
    setCategoryId('')
    setDrawerMode('product')
  }

  const openNewCombo = () => {
    setFormError('')
    clearPendingImage()
    setEditingCatalogId(null)
    setComboName('')
    setComboPrice('')
    setComboDesc('')
    setComboPickerItems([])
    setComboPickerQuery('')
    setDrawerMode('combo')
  }

  const openEditProduct = (product: WorkspaceProduct) => {
    setFormError('')
    clearPendingImage()
    setEditingCatalogId(product.id)
    setName(product.name)
    setPrice(String(product.price))
    setDescription(product.description ?? '')
    setCategoryId(product.category_id ?? '')
    setDrawerMode('product')
  }

  const openEditCombo = (combo: WorkspaceProduct) => {
    setFormError('')
    clearPendingImage()
    setEditingCatalogId(combo.id)
    setComboName(combo.name)
    setComboPrice(String(combo.price))
    setComboDesc(combo.description ?? '')
    setComboPickerItems(combo.combo_lines.map(l => ({ product_id: l.product_id, quantity: l.quantity, displayName: l.name })))
    setComboPickerQuery('')
    setDrawerMode('combo')
  }

  const chooseStatus = (next: CatalogStatusFilter) => {
    setFilterStatus(next)
    setProductPage(1)
    setSelectedIds(new Set())
  }

  const closeDrawer = () => {
    setDrawerMode(null)
    setEditingCatalogId(null)
    setFormError('')
    setName('')
    setPrice('')
    setDescription('')
    setCategoryId('')
    setNameError(false)
    setPriceError(false)
    setComboName('')
    setComboPrice('')
    setComboDesc('')
    setComboPickerItems([])
    setComboPickerQuery('')
    setComboNameError(false)
    setComboPriceError(false)
    clearPendingImage()
    setImageUploading(false)
  }

  const pickPendingImageForCreate = (file: File | null) => {
    if (!file) return
    if (pendingImagePreviewUrl) URL.revokeObjectURL(pendingImagePreviewUrl)
    setPendingImagePreviewUrl(URL.createObjectURL(file))
    setPendingImageFile(file)
    setFormError('')
  }

  const onReplaceCatalogImage = async (file: File | null, catalogId: string | null) => {
    if (!file || !catalogId) return
    setImageUploading(true)
    setFormError('')
    const res = await uploadWorkspaceProductImage(eventId, catalogId, file)
    setImageUploading(false)
    if (!res.ok) {
      setFormError(res.error)
      return
    }
    setProducts(list => list.map(x => (x.id === res.product.id ? res.product : x)))
  }

  const onClearCatalogImage = async (catalogId: string | null) => {
    if (!catalogId) return
    setImageUploading(true)
    setFormError('')
    const res = await clearWorkspaceProductImage(eventId, catalogId)
    setImageUploading(false)
    if (!res.ok) {
      setFormError(res.error)
      return
    }
    setProducts(list => list.map(x => (x.id === res.product.id ? res.product : x)))
  }

  const handleAddCategory = async () => {
    const n = catName.trim()
    if (n.length < 2) return
    const res = await createCategory(eventId, n)
    if (!res.ok) {
      setError(res.error)
      return
    }
    setCategories(prev => [...prev, res.category].sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name)))
    setCatName('')
  }

  const handleSaveCategory = async (id: string) => {
    const n = editingCatName.trim()
    if (n.length < 2) return
    setSavingCat(true)
    const res = await patchCategory(eventId, id, n)
    setSavingCat(false)
    if (!res.ok) { setError(res.error); return }
    setCategories(prev => prev.map(c => c.id === id ? res.category : c))
    setEditingCatId(null)
  }

  const handleDeleteCategory = async (id: string) => {
    const res = await deleteCategory(eventId, id)
    if (!res.ok) {
      setError(res.error)
      return
    }
    setCategories(prev => prev.filter(c => c.id !== id))
    loadAll()
  }

  const handleSaveProduct = async () => {
    if (!name.trim()) { setNameError(true); return }
    if (!price.trim()) { setPriceError(true); return }
    const pr = Number(price)
    if (Number.isNaN(pr) || pr < 0) { setPriceError(true); return }
    setNameError(false); setPriceError(false)
    setSaving(true)
    setFormError('')
    if (editingCatalogId) {
      const res = await patchWorkspaceProduct(eventId, editingCatalogId, {
        name: name.trim(),
        price: pr,
        description: description.trim() || null,
        category_id: categoryId ? categoryId : null,
      })
      setSaving(false)
      if (!res.ok) {
        setFormError(res.error)
        return
      }
      setProducts(list => list.map(x => (x.id === editingCatalogId ? res.product : x)))
      closeDrawer()
      return
    }
    const res = await createWorkspaceProduct(eventId, {
      name: name.trim(),
      price: pr,
      description: description.trim() || undefined,
      category_id: categoryId || undefined,
      type: 'single',
    })
    setSaving(false)
    if (!res.ok) {
      setFormError(res.error)
      return
    }
    let created = res.product
    if (pendingImageFile) {
      setImageUploading(true)
      const up = await uploadWorkspaceProductImage(eventId, created.id, pendingImageFile)
      setImageUploading(false)
      if (!up.ok) {
        setError(up.error)
      } else {
        created = up.product
      }
    }
    closeDrawer()
    void loadAll()
  }

  const handleSaveCombo = async () => {
    if (!comboName.trim()) { setComboNameError(true); return }
    if (!comboPrice.trim()) { setComboPriceError(true); return }
    const pr = Number(comboPrice)
    if (Number.isNaN(pr) || pr < 0) { setComboPriceError(true); return }
    setComboNameError(false); setComboPriceError(false)
    const lines = comboPickerItems.map(l => ({
      product_id: l.product_id,
      quantity: Math.max(1, l.quantity),
    }))
    if (lines.length === 0) {
      showToast('Agregá al menos un producto al combo', 'error'); return
    }
    setSaving(true)
    setFormError('')
    if (editingCatalogId) {
      const res = await patchWorkspaceProduct(eventId, editingCatalogId, {
        name: comboName.trim(),
        price: pr,
        description: comboDesc.trim() || null,
        lines,
      })
      setSaving(false)
      if (!res.ok) {
        setFormError(res.error)
        return
      }
      setProducts(list => list.map(x => (x.id === editingCatalogId ? res.product : x)))
      closeDrawer()
      return
    }
    const res = await createWorkspaceProduct(eventId, {
      name: comboName.trim(),
      price: pr,
      description: comboDesc.trim() || undefined,
      type: 'combo',
      lines,
    })
    setSaving(false)
    if (!res.ok) {
      setFormError(res.error)
      return
    }
    let created = res.product
    if (pendingImageFile) {
      setImageUploading(true)
      const up = await uploadWorkspaceProductImage(eventId, created.id, pendingImageFile)
      setImageUploading(false)
      if (!up.ok) {
        setError(up.error)
      } else {
        created = up.product
      }
    }
    closeDrawer()
    void loadAll()
  }

  const toggleActive = async (p: WorkspaceProduct) => {
    if (productTogglePending.has(p.id)) return
    setProductTogglePending(prev => new Set(prev).add(p.id))
    const prev = products
    const nextActive = !p.is_active
    setProducts(list => list.map(x => (x.id === p.id ? { ...x, is_active: nextActive } : x)))
    try {
      const res = await patchWorkspaceProduct(eventId, p.id, { is_active: nextActive })
      if (!res.ok) {
        setProducts(prev)
        showToast(res.error, 'error')
      } else {
        setProducts(list => list.map(x => (x.id === p.id ? res.product : x)))
      }
    } finally {
      setProductTogglePending(s => {
        const next = new Set(s)
        next.delete(p.id)
        return next
      })
    }
  }

  const addSingleToCombo = (productId: string) => {
    const meta = comboDrawerSingles.find(s => s.id === productId)
    setComboPickerItems(items => {
      const idx = items.findIndex(i => i.product_id === productId)
      if (idx >= 0) {
        const copy = [...items]
        copy[idx] = { ...copy[idx], quantity: copy[idx].quantity + 1 }
        return copy
      }
      return [...items, { product_id: productId, quantity: 1, displayName: meta?.name }]
    })
    setComboPickerQuery('')
    setFormError('')
  }

  const bumpComboItemQty = (productId: string, delta: number) => {
    setComboPickerItems(items => {
      const idx = items.findIndex(i => i.product_id === productId)
      if (idx < 0) return items
      const q = items[idx].quantity + delta
      if (q < 1) return items.filter((_, i) => i !== idx)
      const copy = [...items]
      copy[idx] = { ...copy[idx], quantity: q }
      return copy
    })
  }

  const removeComboItem = (productId: string) => {
    setComboPickerItems(items => items.filter(i => i.product_id !== productId))
  }

  const pickerFilteredSingles = comboDrawerSingles.filter(p => {
    const q = comboPickerQuery.trim().toLowerCase()
    if (!q) return true
    return (
      p.name.toLowerCase().includes(q)
      || (p.category_name?.toLowerCase().includes(q) ?? false)
      || formatPrice(p.price).replace(/\s/g, '').toLowerCase().includes(q.replace(/\s/g, ''))
    )
  })

  const toggleSelected = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const allVisibleSelected = visibleProducts.length > 0 && visibleProducts.every(p => selectedIds.has(p.id))
  const totalPages = Math.ceil(productPagination.total / PRODUCT_PAGE_SIZE)

  const selectAllAcrossPages = async () => {
    setSelectingAllPages(true)
    const res = await fetchAllWorkspaceProducts(eventId, {
      type: catalogTab === 'products' ? 'single' : 'combo',
      q: catalogSearchQ || undefined,
      categoryId: filterCategoryId || undefined,
    })
    setSelectingAllPages(false)
    if (!res.ok) { setError(res.error); return }
    setSelectedIds(new Set(res.products.map(p => p.id)))
  }

  const toggleSelectAllVisible = () => {
    setSelectedIds(prev => {
      if (allVisibleSelected) {
        // Si hay más seleccionados que los visibles (selección cross-page), limpiar todo
        if (prev.size > visibleProducts.length) return new Set()
        const next = new Set(prev)
        visibleProducts.forEach(p => next.delete(p.id))
        return next
      }
      const next = new Set(prev)
      visibleProducts.forEach(p => next.add(p.id))
      return next
    })
  }

  const runBulkAction = async (action: 'pause' | 'activate' | 'delete') => {
    const ids = Array.from(selectedIds).filter(id => products.some(p => p.id === id))
    if (ids.length === 0) return
    setBulkSubmitting(true)
    try {
      if (action === 'delete') {
        const results = await Promise.all(ids.map(id => deleteWorkspaceProduct(eventId, id)))
        const failed = results.filter(r => !r.ok).length
        if (failed > 0) setError(`No se pudieron eliminar ${failed} ítems`)
        setProducts(prev => prev.filter(p => !ids.includes(p.id)))
      } else {
        const isActive = action === 'activate'
        const results = await Promise.all(ids.map(id => patchWorkspaceProduct(eventId, id, { is_active: isActive })))
        const failed = results.filter(r => !r.ok).length
        if (failed > 0) setError(`No se pudieron actualizar ${failed} ítems`)
        setProducts(prev => prev.map(p => ids.includes(p.id) ? { ...p, is_active: isActive } : p))
      }
      setSelectedIds(new Set())
      setSelectingAllPages(false)
      setBulkConfirm(null)
    } finally {
      setBulkSubmitting(false)
    }
  }

  const reorderProducts = async (sourceId: string, targetId: string) => {
    if (sourceId === targetId) return
    const sourceIdx = products.findIndex(p => p.id === sourceId)
    const targetIdx = products.findIndex(p => p.id === targetId)
    if (sourceIdx === -1 || targetIdx === -1) return
    const previous = products
    const next = [...products]
    const [moved] = next.splice(sourceIdx, 1)
    next.splice(targetIdx, 0, moved)
    setProducts(next)
    // Antes el orden solo cambiaba en pantalla; ahora se guarda (y se revierte si falla).
    const res = await reorderWorkspaceProducts(eventId, next.map(p => p.id))
    if (!res.ok) {
      setProducts(previous)
      showToast(res.error, 'error')
    }
  }

  const removeProduct = async (id: string) => {
    const res = await deleteWorkspaceProduct(eventId, id)
    if (!res.ok) {
      setError(res.error)
      return
    }
    setProducts(prev => prev.filter(p => p.id !== id))
    if (res.pausedCombos.length > 0) {
      const names = res.pausedCombos.join(', ')
      showToast(
        res.pausedCombos.length === 1
          ? `El combo «${names}» quedó vacío y fue pausado.`
          : `Los combos «${names}» quedaron vacíos y fueron pausados.`,
        'info',
      )
    }
  }

  const confirmDeleteTarget = async () => {
    if (!deleteTarget || deleteSubmitting) return
    setDeleteSubmitting(true)
    try {
      if (deleteTarget.kind === 'category') {
        await handleDeleteCategory(deleteTarget.id)
      } else {
        await removeProduct(deleteTarget.id)
      }
      setDeleteTarget(null)
    } finally {
      setDeleteSubmitting(false)
    }
  }

  if (loading) {
    return (
      <SkeletonRegion label="Cargando catálogo">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <Skeleton className={`h-7 w-32 ${pageTitleClass}`} />
          <div className="ml-auto flex gap-2">
            <Skeleton className="h-10 w-32 rounded-xl" />
            <Skeleton className="h-10 w-24 rounded-xl" />
          </div>
        </div>
        <TabsSkeleton className="mb-4" tabs={['w-24', 'w-20']} />
        <ToolbarSkeleton className="mb-3" buttons={['w-36']} />
        <div className="mb-3 flex gap-2">
          {['w-16', 'w-20', 'w-20', 'w-20'].map((w, i) => (
            <Skeleton key={i} className={`h-8 rounded-lg ${w}`} />
          ))}
        </div>
        <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
          <div className="flex items-center gap-3 border-b border-gray-100 bg-gray-50/70 px-4 py-3">
            <Skeleton className="size-4 rounded" />
            <Skeleton className="h-2.5 w-24" />
          </div>
          <ul className="divide-y divide-gray-100">
            {['w-40', 'w-28', 'w-48', 'w-32', 'w-36', 'w-24', 'w-44'].map((w, i) => (
              <li key={i} className="flex items-center gap-3 px-4 py-3">
                <Skeleton className="size-4 shrink-0 rounded" />
                <Skeleton className="size-12 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className={`h-3.5 ${w}`} />
                  <Skeleton className="h-3 w-24" />
                </div>
                <Skeleton className="h-3.5 w-14 shrink-0" />
                <Skeleton className="hidden h-5 w-9 shrink-0 rounded-full sm:block" />
                <Skeleton className="size-7 shrink-0 rounded-lg" />
              </li>
            ))}
          </ul>
        </div>
      </SkeletonRegion>
    )
  }

  return (
    <div className="w-full min-w-0 max-w-none">
      <ToastPortal />
      <style>{`
        .nb-pill-btn { transition: background 0.15s, color 0.15s, border-color 0.15s; }
        .nb-pill-btn:hover { background: #F5F5F7 !important; color: #0A0A0F !important; border-color: rgba(0,0,0,0.18) !important; }
        .nb-select {
          appearance: none;
          -webkit-appearance: none;
          -moz-appearance: none;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12' fill='none'%3E%3Cpath d='M3 4.5L6 7.5L9 4.5' stroke='%236B7280' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
          background-repeat: no-repeat;
          background-position: right 14px center;
          padding-right: 36px !important;
          transition: border-color 0.15s, box-shadow 0.15s;
        }
        .nb-select:hover { border-color: rgba(0,0,0,0.18) !important; }
        .nb-select:focus { border-color: #0A0A0F !important; box-shadow: 0 0 0 3px rgba(0,0,0,0.06); }
        .nb-input { transition: border-color 0.15s, box-shadow 0.15s; }
        .nb-input:focus { border-color: #0A0A0F !important; box-shadow: 0 0 0 3px rgba(0,0,0,0.06); }
        .nb-select-opt:hover { background: #F5F5F7 !important; }
        @keyframes nb-select-pop { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: translateY(0); } }
      `}</style>

      <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-[620px]">
          <h1 className={`text-[26px] font-medium tracking-tight text-gray-900 ${pageTitleClass}`}>Catálogo</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDrawerMode('categories')}
            title="Gestionar categorías"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 text-[13px] font-medium text-gray-700 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors hover:bg-gray-50 hover:text-gray-900"
          >
            <ListTree size={15} strokeWidth={1.75} aria-hidden />
            Categorías
            {categories.length > 0 && (
              <span className="rounded-md bg-gray-100 px-1.5 text-[11px] font-medium tabular-nums text-gray-600">{categories.length}</span>
            )}
          </button>
          <NewItemMenu onProduct={openNewProduct} onCombo={openNewCombo} />
        </div>
      </header>

      {error && (
        <div className="mb-4 rounded-xl border border-red-100 bg-red-50/70 px-4 py-2.5 text-[13px] text-red-700">{error}</div>
      )}

      <div className="min-w-0">
        {/* Pestañas Productos / Combos con conteo */}
        <div role="tablist" aria-label="Tipo de ítem del catálogo" className="mb-4 flex gap-1 border-b border-gray-200">
          {([
            { key: 'products' as const, label: 'Productos', count: catalogCounts?.single },
            { key: 'combos' as const, label: 'Combos', count: catalogCounts?.combo },
          ]).map(({ key, label, count }) => {
            const active = catalogTab === key
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                id={`catalog-tab-${key}`}
                aria-controls={`catalog-panel-${key}`}
                onClick={() => setCatalogTab(key)}
                className={`-mb-px flex items-center gap-2 border-b-2 px-3 pb-2.5 pt-1 text-[13px] transition-colors ${
                  active ? 'border-gray-900 font-medium text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-900'
                }`}
              >
                {label}
                {count != null && (
                  <span className={`rounded-md px-1.5 text-[11px] font-medium tabular-nums ${active ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-500'}`}>
                    {count}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {/* Buscador y filtros */}
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative min-w-[12rem] flex-1">
            <Search size={15} strokeWidth={1.75} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden />
            <input
              id="catalog-search"
              type="search"
              value={catalogSearchInput}
              onChange={e => setCatalogSearchInput(e.target.value)}
              placeholder={`Buscar ${catalogTab === 'products' ? 'productos' : 'combos'}…`}
              className="h-10 w-full rounded-xl border border-gray-200 bg-white pl-9 pr-3 text-[13px] text-gray-900 shadow-[0_1px_2px_rgba(16,24,40,0.04)] outline-none transition-[border-color,box-shadow] placeholder:text-gray-400 focus:border-gray-400 focus:shadow-[0_0_0_3px_rgba(17,24,39,0.06)]"
              autoComplete="off"
              aria-label="Buscar en catálogo"
            />
          </div>
          {catalogTab === 'products' && (
            <NubaSelect
              value={filterCategoryId}
              onChange={setFilterCategoryId}
              ariaLabel="Filtrar por categoría"
              minWidth={200}
              options={[
                { value: '', label: 'Todas las categorías' },
                { value: 'none', label: 'Sin categoría' },
                ...categories.map(c => ({ value: c.id, label: c.name })),
              ]}
            />
          )}
        </div>

        {/* Estado y "Sin foto" como pills sueltas, con el mismo estilo. */}
        {catalogCounts && (
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar por estado">
              {([
                { key: 'all' as const, label: 'Todos', n: catalogCounts.total },
                { key: 'active' as const, label: 'En venta', n: catalogCounts.active },
                { key: 'paused' as const, label: 'Pausados', n: catalogCounts.paused },
              ]).map(({ key, label, n }) => {
                if (key !== 'all' && n === 0 && filterStatus !== key) return null
                const active = filterStatus === key
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => chooseStatus(key)}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-medium transition-colors ${
                      active
                        ? 'border-gray-300 bg-gray-100 text-gray-900'
                        : 'border-gray-200 bg-white text-gray-500 hover:border-gray-300 hover:text-gray-900'
                    }`}
                  >
                    {label}
                    <span className="tabular-nums text-gray-400">{n}</span>
                  </button>
                )
              })}
            </div>

            {(catalogCounts.no_image > 0 || filterStatus === 'no_image') && (() => {
              const active = filterStatus === 'no_image'
              return (
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => chooseStatus(active ? 'all' : 'no_image')}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-medium transition-colors ${
                    active
                      ? 'border-gray-300 bg-gray-100 text-gray-900'
                      : 'border-gray-200 bg-white text-gray-500 hover:border-gray-300 hover:text-gray-900'
                  }`}
                >
                  Sin foto
                  <span className="tabular-nums text-gray-400">{catalogCounts.no_image}</span>
                  {active && <X size={12} strokeWidth={2} className="-mr-0.5 text-gray-400" aria-hidden />}
                </button>
              )
            })()}
          </div>
        )}

        <div className="relative min-h-[120px]">
          {listLoading && !loading && (
            <div className="pointer-events-none absolute inset-0 z-[5] flex items-center justify-center rounded-2xl bg-white/70 backdrop-blur-[2px]">
              <Spinner className="text-gray-900" />
            </div>
          )}
          <section
            className="min-w-0"
            role="tabpanel"
            id={`catalog-panel-${catalogTab}`}
            aria-labelledby={`catalog-tab-${catalogTab}`}
          >
            {visibleProducts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-14 text-center">
                <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl bg-gray-50 text-gray-400">
                  {catalogTab === 'products' ? <Package size={22} strokeWidth={1.5} aria-hidden /> : <Boxes size={22} strokeWidth={1.5} aria-hidden />}
                </div>
                <p className="text-[15px] font-medium text-gray-900">
                  {catalogTab === 'products' ? 'Sin productos en esta vista' : 'Sin combos todavía'}
                </p>
                <p className="mx-auto mt-1 max-w-[320px] text-[13px] text-gray-500">
                  {hasCatalogFilters
                    ? 'Probá otra búsqueda o quitá filtros.'
                    : catalogTab === 'products'
                      ? 'Creá tu primer producto para empezar a vender.'
                      : 'Un combo agrupa varios productos con un precio.'}
                </p>
                {!hasCatalogFilters && (
                  <button
                    type="button"
                    onClick={catalogTab === 'products' ? openNewProduct : openNewCombo}
                    style={organizerAccentFilledButtonStyle()}
                    className="mt-5 rounded-xl px-4 py-2 text-[14px] font-medium transition-[filter] hover:brightness-95"
                  >
                    {catalogTab === 'products' ? 'Crear producto' : 'Crear combo'}
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
                {catalogTab === 'products' && (
                  <div className="flex items-center gap-3 border-b border-gray-100 bg-gray-50/70 px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedIds.size > 0) setSelectedIds(new Set())
                        else void selectAllAcrossPages()
                      }}
                      aria-checked={selectedIds.size > 0}
                      aria-label="Seleccionar todos"
                      role="checkbox"
                      disabled={selectingAllPages}
                      className={`ml-[22px] flex size-[18px] items-center justify-center rounded-[5px] border transition-colors disabled:cursor-not-allowed ${
                        selectedIds.size > 0 ? 'border-gray-900 bg-gray-900' : 'border-gray-300 bg-white hover:border-gray-400'
                      }`}
                    >
                      {selectedIds.size > 0 && (
                        <svg width="10" height="8" viewBox="0 0 10 8" fill="none" aria-hidden>
                          <path d="M1 4l2.5 2.5 5.5-5.5" stroke="white" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </button>
                    <span className="text-[11px] font-medium text-gray-400">
                      {selectingAllPages
                        ? 'Cargando…'
                        : selectedIds.size > 0
                          ? `${selectedIds.size} seleccionado${selectedIds.size === 1 ? '' : 's'}`
                          : 'Seleccionar todos'}
                    </span>
                    {productPagination.total > 1 && selectedIds.size === 0 && (
                      <span className="ml-auto hidden text-[11px] text-gray-400 md:inline">Arrastrá para cambiar el orden del catálogo</span>
                    )}
                  </div>
                )}
                <ul className="divide-y divide-gray-100">
                  {visibleProducts.map(item => {
                    const isProduct = catalogTab === 'products'
                    return (
                      <li key={item.id}>
                        <CatalogItemRow
                          item={item}
                          promo={promotionsByProductId[item.id]}
                          checked={isProduct ? selectedIds.has(item.id) : undefined}
                          onToggleChecked={isProduct ? () => toggleSelected(item.id) : undefined}
                          onPromo={() => openPromoModal(item)}
                          onEdit={() => (isProduct ? openEditProduct(item) : openEditCombo(item))}
                          onDelete={() =>
                            setDeleteTarget({ kind: 'catalog', id: item.id, name: item.name, variant: isProduct ? 'single' : 'combo' })
                          }
                          toggle={
                            <ToggleSwitch
                              checked={item.is_active}
                              disabled={productTogglePending.has(item.id)}
                              onChange={() => toggleActive(item)}
                            />
                          }
                          drag={
                            isProduct
                              ? {
                                  dragging: draggedId === item.id,
                                  over: dragOverId === item.id && draggedId !== null && draggedId !== item.id,
                                  handlers: {
                                    draggable: true,
                                    onDragStart: e => {
                                      setDraggedId(item.id)
                                      e.dataTransfer.effectAllowed = 'move'
                                    },
                                    onDragOver: e => {
                                      e.preventDefault()
                                      setDragOverId(item.id)
                                      e.dataTransfer.dropEffect = 'move'
                                    },
                                    onDragLeave: () => setDragOverId(curr => (curr === item.id ? null : curr)),
                                    onDrop: e => {
                                      e.preventDefault()
                                      if (draggedId) void reorderProducts(draggedId, item.id)
                                      setDraggedId(null)
                                      setDragOverId(null)
                                    },
                                    onDragEnd: () => {
                                      setDraggedId(null)
                                      setDragOverId(null)
                                    },
                                  },
                                }
                              : undefined
                          }
                        />
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
          </section>
        </div>
      </div>

      {productPagination.total > productPagination.page_size && (
        <div className="mt-5 flex w-full justify-center">
          <PaginationBar
            page={productPagination.page}
            pageSize={productPagination.page_size}
            total={productPagination.total}
            onPageChange={setProductPage}
          />
        </div>
      )}

      <OverlayBackdrop placement="side" onClick={closeDrawer} visible={Boolean(drawerMode)} className="z-40" />

      <div
        role="dialog"
        aria-modal="true"
        aria-hidden={!drawerMode}
        className={cn(
          'fixed inset-y-0 right-0 z-50 flex w-full flex-col overflow-hidden bg-white shadow-[-24px_0_64px_-16px_rgba(16,24,40,0.28)] transition-transform duration-300 md:inset-y-3 md:right-3 md:rounded-2xl md:border md:border-line',
          drawerMode ? 'translate-x-0' : 'translate-x-[calc(100%+6rem)]',
          drawerContent === 'combo' ? 'md:w-[480px]' : 'md:w-[440px]',
        )}
        style={{ transitionTimingFunction: 'cubic-bezier(0.32, 0.72, 0, 1)' }}
      >
        {/* ── Encabezado (compartido) ── */}
        {drawerContent && (() => {
          const titles = {
            categories: { title: 'Categorías', subtitle: 'Agrupá productos para organizar el menú.' },
            product: { title: editingCatalogId ? 'Editar producto' : 'Nuevo producto', subtitle: editingCatalogId ? null : 'Un ítem que se vende suelto en el catálogo.' },
            combo: { title: editingCatalogId ? 'Editar combo' : 'Nuevo combo', subtitle: editingCatalogId ? null : 'Varios productos juntos a un solo precio.' },
          } as const
          const { title, subtitle } = titles[drawerContent]
          return (
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-gray-100 px-6 py-4">
              <div className="min-w-0">
                <h2 className="text-[17px] font-medium tracking-tight text-gray-900">{title}</h2>
                {subtitle && <p className="mt-0.5 text-[12.5px] text-gray-500">{subtitle}</p>}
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
          )
        })()}

        {drawerContent === 'categories' && (
          <div className="flex-1 overflow-y-auto px-6 py-5">
            <form
              className="flex gap-2"
              onSubmit={e => { e.preventDefault(); handleAddCategory() }}
            >
              <input
                type="text"
                value={catName}
                onChange={e => setCatName(e.target.value)}
                placeholder="Nueva categoría"
                aria-label="Nombre de la nueva categoría"
                className={fieldClass()}
              />
              <button
                type="submit"
                disabled={!catName.trim()}
                style={catName.trim() ? organizerAccentFilledButtonStyle() : undefined}
                className={cn(
                  'h-10 shrink-0 rounded-xl px-4 text-[13px] font-medium transition-[filter,opacity]',
                  catName.trim() ? 'shadow-[0_1px_2px_rgba(16,24,40,0.08)] hover:brightness-95' : 'cursor-not-allowed bg-gray-100 text-gray-400',
                )}
              >
                Agregar
              </button>
            </form>

            <div className="mb-1.5 mt-6 flex items-baseline justify-between">
              <p className="text-[12px] font-medium text-gray-700">Tus categorías</p>
              {categories.length > 0 && <span className="text-[11.5px] tabular-nums text-gray-400">{categories.length}</span>}
            </div>
            {categories.length === 0 ? (
              <div className="rounded-xl border border-dashed border-gray-200 px-5 py-10 text-center">
                <div className="mx-auto mb-3 flex size-10 items-center justify-center rounded-xl bg-gray-50">
                  <ListTree size={18} strokeWidth={1.5} className="text-gray-300" aria-hidden />
                </div>
                <p className="text-[13px] font-medium text-gray-900">Sin categorías</p>
                <p className="mt-0.5 text-[12px] text-gray-400">Creá la primera para ordenar el menú.</p>
              </div>
            ) : (
              <ul className="divide-y divide-gray-100 overflow-hidden rounded-xl border border-gray-200">
                {categories.map(c => (
                  <li key={c.id} className={cn('group flex items-center gap-2 py-1.5 pl-3.5 pr-1.5', editingCatId === c.id && 'bg-gray-50/70')}>
                    {editingCatId === c.id ? (
                      <>
                        <input
                          autoFocus
                          type="text"
                          value={editingCatName}
                          onChange={e => setEditingCatName(e.target.value)}
                          onKeyDown={e => {
                            if (e.key === 'Enter') { e.preventDefault(); void handleSaveCategory(c.id) }
                            if (e.key === 'Escape') { e.stopPropagation(); setEditingCatId(null) }
                          }}
                          disabled={savingCat}
                          aria-label={`Nuevo nombre para ${c.name}`}
                          className="h-8 min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-2.5 text-[13px] text-gray-900 outline-none focus:border-gray-900 focus:ring-4 focus:ring-gray-900/5"
                        />
                        <button
                          type="button"
                          onClick={() => void handleSaveCategory(c.id)}
                          disabled={savingCat || editingCatName.trim().length < 2}
                          style={editingCatName.trim().length >= 2 ? organizerAccentFilledButtonStyle() : undefined}
                          className={cn(
                            'h-8 shrink-0 rounded-lg px-3 text-[12px] font-medium',
                            editingCatName.trim().length >= 2 ? 'hover:brightness-95' : 'cursor-not-allowed bg-gray-100 text-gray-400',
                          )}
                        >
                          {savingCat ? 'Guardando…' : 'Guardar'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCatId(null)}
                          aria-label="Cancelar edición"
                          className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900"
                        >
                          <X size={14} strokeWidth={2} aria-hidden />
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="min-w-0 flex-1 truncate py-1 text-[13px] text-gray-900">{c.name}</span>
                        <button
                          type="button"
                          onClick={() => { setEditingCatId(c.id); setEditingCatName(c.name) }}
                          aria-label={`Editar categoría ${c.name}`}
                          className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900 md:opacity-0 md:focus-visible:opacity-100 md:group-hover:opacity-100"
                        >
                          <Pencil size={14} strokeWidth={1.75} aria-hidden />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget({ kind: 'category', id: c.id, name: c.name })}
                          aria-label={`Eliminar categoría ${c.name}`}
                          className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-600 md:opacity-0 md:focus-visible:opacity-100 md:group-hover:opacity-100"
                        >
                          <Trash2 size={14} strokeWidth={1.75} aria-hidden />
                        </button>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {drawerContent === 'product' && (() => {
          const busy = saving || imageUploading
          const previewUrl = pendingImagePreviewUrl ?? (editingCatalogId ? products.find(x => x.id === editingCatalogId)?.image_url ?? null : null)
          return (
            <>
              <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                <PhotoField
                  inputId="catalog-item-photo-product"
                  previewUrl={previewUrl}
                  uploading={imageUploading}
                  disabled={saving}
                  onPick={f => (editingCatalogId ? void onReplaceCatalogImage(f, editingCatalogId) : pickPendingImageForCreate(f))}
                  onRemove={() => (editingCatalogId ? void onClearCatalogImage(editingCatalogId) : clearPendingImage())}
                />

                <DrawerField label="Nombre" htmlFor="product-name" error={nameError && 'Poné un nombre para el producto'}>
                  <input
                    id="product-name"
                    type="text"
                    value={name}
                    onChange={e => { setName(e.target.value); setNameError(false) }}
                    placeholder="Ej: Cerveza Heineken 500 ml"
                    disabled={busy}
                    className={fieldClass(nameError)}
                  />
                </DrawerField>

                <div className="grid grid-cols-2 gap-3">
                  <DrawerField label="Precio" htmlFor="product-price" error={priceError && 'Poné un precio mayor a 0'}>
                    <PriceInput
                      id="product-price"
                      value={price}
                      onChange={v => { setPrice(v); setPriceError(false) }}
                      placeholder="0"
                      error={priceError}
                      disabled={busy}
                    />
                  </DrawerField>
                  <DrawerField label="Categoría">
                    <NubaSelect
                      value={categoryId}
                      onChange={setCategoryId}
                      disabled={busy}
                      fullWidth
                      ariaLabel="Categoría"
                      options={[
                        { value: '', label: 'Sin categoría' },
                        ...categories.map(c => ({ value: c.id, label: c.name })),
                      ]}
                    />
                  </DrawerField>
                </div>

                <DrawerField label="Descripción" htmlFor="product-desc" optional>
                  <textarea
                    id="product-desc"
                    value={description}
                    onChange={e => setDescription(e.target.value)}
                    placeholder="Se muestra en el catálogo"
                    rows={3}
                    disabled={busy}
                    className={cn(fieldClass(), 'h-auto resize-none py-2.5 leading-snug')}
                  />
                </DrawerField>

                {formError && (
                  <p role="alert" className="rounded-xl border border-red-100 bg-red-50/70 px-3.5 py-2.5 text-[13px] text-red-700">{formError}</p>
                )}
              </div>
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
                  onClick={handleSaveProduct}
                  disabled={busy}
                  style={organizerAccentFilledButtonStyle()}
                  className="h-10 rounded-xl px-5 text-[13px] font-medium shadow-[0_1px_2px_rgba(16,24,40,0.08)] transition-[filter,opacity] hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? 'Guardando…' : editingCatalogId ? 'Guardar cambios' : 'Crear producto'}
                </button>
              </div>
            </>
          )
        })()}

        {drawerContent === 'combo' && (() => {
          const busy = saving || imageUploading
          const noSingles = !editingCatalogId && !comboDrawerSinglesLoading && comboDrawerSingles.length === 0
          const separateTotal = comboPickerItems.reduce((sum, entry) => {
            const p = comboDrawerSingles.find(x => x.id === entry.product_id)
            return sum + (p ? p.price * entry.quantity : 0)
          }, 0)
          const comboPriceNum = comboPrice.trim() && Number(comboPrice) > 0 ? Number(comboPrice) : null
          const previewUrl = pendingImagePreviewUrl ?? (editingCatalogId ? products.find(x => x.id === editingCatalogId)?.image_url ?? null : null)
          return (
            <>
              <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
                <PhotoField
                  inputId="catalog-item-photo-combo"
                  previewUrl={previewUrl}
                  uploading={imageUploading}
                  disabled={saving}
                  onPick={f => (editingCatalogId ? void onReplaceCatalogImage(f, editingCatalogId) : pickPendingImageForCreate(f))}
                  onRemove={() => (editingCatalogId ? void onClearCatalogImage(editingCatalogId) : clearPendingImage())}
                />

                <div className="space-y-4">
                  <DrawerField label="Nombre" htmlFor="combo-name" error={comboNameError && 'Poné un nombre para el combo'}>
                    <input
                      id="combo-name"
                      type="text"
                      value={comboName}
                      onChange={e => { setComboName(e.target.value); setFormError(''); setComboNameError(false) }}
                      placeholder="Ej: Combo previa"
                      disabled={busy}
                      className={fieldClass(comboNameError)}
                    />
                  </DrawerField>
                  <DrawerField label="Precio del combo" htmlFor="combo-price" error={comboPriceError && 'Poné un precio mayor a 0'}>
                    <PriceInput
                      id="combo-price"
                      value={comboPrice}
                      onChange={v => { setComboPrice(v); setFormError(''); setComboPriceError(false) }}
                      placeholder="0"
                      error={comboPriceError}
                      disabled={busy}
                    />
                  </DrawerField>
                  <DrawerField label="Descripción" htmlFor="combo-desc" optional>
                    <textarea
                      id="combo-desc"
                      value={comboDesc}
                      onChange={e => setComboDesc(e.target.value)}
                      placeholder="Se muestra en el catálogo"
                      rows={2}
                      disabled={busy}
                      className={cn(fieldClass(), 'h-auto resize-none py-2.5 leading-snug')}
                    />
                  </DrawerField>
                </div>

                {/* Qué incluye */}
                <section>
                  <div className="mb-1.5 flex items-baseline justify-between">
                    <p className="text-[12px] font-medium text-gray-700">Qué incluye</p>
                    {comboPickerItems.length > 0 && (
                      <span className="text-[11.5px] tabular-nums text-gray-400">
                        {comboPickerItems.reduce((n, i) => n + i.quantity, 0)} unidades
                      </span>
                    )}
                  </div>
                  {comboPickerItems.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-gray-200 px-4 py-5 text-center text-[12px] text-gray-400">
                      Todavía no sumaste productos. Elegilos abajo.
                    </p>
                  ) : (
                    <div className="overflow-hidden rounded-xl border border-gray-200">
                      <ul className="divide-y divide-gray-100">
                        {comboPickerItems.map(entry => {
                          const rowProduct = comboDrawerSingles.find(x => x.id === entry.product_id)
                          const title = entry.displayName ?? rowProduct?.name ?? 'Producto'
                          return (
                            <li key={entry.product_id} className="group flex items-center gap-3 px-3.5 py-2.5">
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-[13px] font-medium text-gray-900">{title}</p>
                                <p className="truncate text-[11.5px] text-gray-400">
                                  {rowProduct ? `${formatPrice(rowProduct.price)} c/u` : 'Precio no disponible'}
                                  {rowProduct && entry.quantity > 1 ? ` · ${formatPrice(rowProduct.price * entry.quantity)}` : ''}
                                </p>
                              </div>
                              <div className="flex shrink-0 items-center rounded-lg border border-gray-200">
                                <button
                                  type="button"
                                  disabled={saving}
                                  aria-label="Menos cantidad"
                                  onClick={() => bumpComboItemQty(entry.product_id, -1)}
                                  className="flex size-7 items-center justify-center text-gray-500 transition-colors hover:text-gray-900 disabled:opacity-40"
                                >
                                  <Minus size={13} strokeWidth={2} aria-hidden />
                                </button>
                                <span className="min-w-[22px] text-center text-[13px] font-medium tabular-nums text-gray-900">{entry.quantity}</span>
                                <button
                                  type="button"
                                  disabled={saving}
                                  aria-label="Más cantidad"
                                  onClick={() => bumpComboItemQty(entry.product_id, 1)}
                                  className="flex size-7 items-center justify-center text-gray-500 transition-colors hover:text-gray-900 disabled:opacity-40"
                                >
                                  <Plus size={13} strokeWidth={2} aria-hidden />
                                </button>
                              </div>
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => removeComboItem(entry.product_id)}
                                aria-label="Quitar del combo"
                                className="rounded-lg p-1.5 text-gray-300 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                              >
                                <Trash2 size={14} strokeWidth={1.75} aria-hidden />
                              </button>
                            </li>
                          )
                        })}
                      </ul>
                      <ComboSavings separateTotal={separateTotal} comboPrice={comboPriceNum} />
                    </div>
                  )}
                </section>

                {/* Sumar productos */}
                <section>
                  <p className="mb-1.5 text-[12px] font-medium text-gray-700">Sumar productos</p>
                  <div className="overflow-hidden rounded-xl border border-gray-200">
                    <div className="relative border-b border-gray-100">
                      <Search size={14} strokeWidth={1.75} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden />
                      <input
                        type="text"
                        value={comboPickerQuery}
                        onChange={e => { setComboPickerQuery(e.target.value); setFormError('') }}
                        placeholder="Buscar por nombre, categoría o precio"
                        disabled={saving || comboDrawerSinglesLoading || comboDrawerSingles.length === 0}
                        autoComplete="off"
                        aria-label="Buscar productos para el combo"
                        className="h-10 w-full bg-white pl-9 pr-3 text-[13px] text-gray-900 outline-none placeholder:text-gray-300 disabled:opacity-60"
                      />
                    </div>
                    <ul className="max-h-56 divide-y divide-gray-100 overflow-y-auto">
                      {comboDrawerSinglesLoading ? (
                        <li className="px-3 py-6 text-center text-[12px] text-gray-400">Cargando productos…</li>
                      ) : comboDrawerSingles.length === 0 ? (
                        <li className="px-3 py-5 text-center text-[12px] text-gray-400">No hay productos simples para elegir.</li>
                      ) : pickerFilteredSingles.length === 0 ? (
                        <li className="px-3 py-5 text-center text-[12px] text-gray-400">Sin coincidencias con esa búsqueda.</li>
                      ) : (
                        pickerFilteredSingles.map(p => {
                          const inCombo = comboPickerItems.find(i => i.product_id === p.id)?.quantity ?? 0
                          return (
                            <li key={p.id}>
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => addSingleToCombo(p.id)}
                                className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-gray-50 active:bg-gray-100"
                              >
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-[13px] text-gray-900">{p.name}</span>
                                  <span className="block truncate text-[11.5px] text-gray-400">
                                    {formatPrice(p.price)}
                                    {p.category_name ? ` · ${p.category_name}` : ''}
                                  </span>
                                </span>
                                {inCombo > 0 && <span className="text-[11.5px] tabular-nums text-gray-400">×{inCombo}</span>}
                                <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-gray-200 text-gray-500">
                                  <Plus size={13} strokeWidth={2} aria-hidden />
                                </span>
                              </button>
                            </li>
                          )
                        })
                      )}
                    </ul>
                  </div>
                  <p className="mt-1.5 text-[11.5px] text-gray-400">Cada toque suma una unidad. La cantidad la ajustás arriba.</p>
                </section>

                {formError && (
                  <p role="alert" className="rounded-xl border border-red-100 bg-red-50/70 px-3.5 py-2.5 text-[13px] text-red-700">{formError}</p>
                )}
                {noSingles && (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12px] text-amber-900">
                    Creá al menos un producto simple antes de armar un combo.
                  </p>
                )}
              </div>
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
                  onClick={handleSaveCombo}
                  disabled={busy || (!editingCatalogId && (comboDrawerSinglesLoading || comboDrawerSingles.length === 0))}
                  style={organizerAccentFilledButtonStyle()}
                  className="h-10 rounded-xl px-5 text-[13px] font-medium shadow-[0_1px_2px_rgba(16,24,40,0.08)] transition-[filter,opacity] hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? 'Guardando…' : editingCatalogId ? 'Guardar cambios' : 'Crear combo'}
                </button>
              </div>
            </>
          )
        })()}
      </div>

      {/* Bulk action bar */}
      <div
        style={{
          position: 'fixed', bottom: '54px', left: 'calc(50% + var(--nb-sidebar-w, 0px) / 2)',
          transform: selectedIds.size > 0
            ? 'translateX(-50%) translateY(0px) scaleX(1)'
            : 'translateX(-50%) translateY(20px) scaleX(0.72)',
          opacity: selectedIds.size > 0 ? 1 : 0,
          pointerEvents: selectedIds.size > 0 ? 'auto' : 'none',
          transition: selectedIds.size > 0
            ? 'transform 0.35s cubic-bezier(0.32, 0.72, 0, 1), opacity 0.25s ease, left 200ms cubic-bezier(0.22, 1, 0.36, 1)'
            : 'transform 0.25s cubic-bezier(0.4, 0, 1, 1), opacity 0.18s ease, left 200ms cubic-bezier(0.22, 1, 0.36, 1)',
          zIndex: 30, background: '#FFFFFF', color: '#0A0A0F',
          borderRadius: '100px', padding: '8px 8px 8px 22px',
          display: 'flex', alignItems: 'center', gap: '14px',
          boxShadow: '0 12px 40px rgba(0,0,0,0.12)', border: '1px solid rgba(0,0,0,0.08)',
          fontFamily: "var(--font-geist-sans), sans-serif",
        }}
        role="region"
        aria-label="Acciones masivas"
        aria-hidden={selectedIds.size === 0}
        >
          <span style={{ fontSize: '13px', fontWeight: 500, letterSpacing: '-0.01em' }}>
            {selectedIds.size} seleccionado{selectedIds.size === 1 ? '' : 's'}
          </span>
          <span style={{ width: '1px', height: '20px', background: 'rgba(0,0,0,0.08)' }} />
          <button
            type="button"
            onClick={() => runBulkAction('activate')}
            disabled={bulkSubmitting}
            style={{ background: 'transparent', border: 'none', color: '#6B7280', fontSize: '13px', fontWeight: 500, cursor: bulkSubmitting ? 'not-allowed' : 'pointer', padding: '6px 4px' }}
          >
            Activar
          </button>
          <button
            type="button"
            onClick={() => runBulkAction('pause')}
            disabled={bulkSubmitting}
            style={{ background: 'transparent', border: 'none', color: '#6B7280', fontSize: '13px', fontWeight: 500, cursor: bulkSubmitting ? 'not-allowed' : 'pointer', padding: '6px 4px' }}
          >
            Pausar
          </button>
          <div style={{
            maxWidth: catalogTab === 'products' && selectedIds.size >= 2 ? '140px' : '0px',
            overflow: 'hidden',
            flexShrink: 0,
            transition: 'max-width 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
          }}>
            <button
              type="button"
              disabled={bulkSubmitting || !(catalogTab === 'products' && selectedIds.size >= 2)}
              onClick={() => {
                const items = Array.from(selectedIds).map(id => {
                  const p = products.find(x => x.id === id)
                  return { product_id: id, quantity: 1, displayName: p?.name }
                })
                setFormError('')
                clearPendingImage()
                setEditingCatalogId(null)
                setComboName('')
                setComboPrice('')
                setComboDesc('')
                setComboPickerItems(items)
                setComboPickerQuery('')
                setSelectedIds(new Set())
                setDrawerMode('combo')
              }}
              style={{ background: 'transparent', border: '1px solid rgba(0,0,0,0.12)', color: '#6B7280', fontSize: '13px', fontWeight: 500, cursor: bulkSubmitting ? 'not-allowed' : 'pointer', padding: '6px 14px', borderRadius: '100px', whiteSpace: 'nowrap', opacity: catalogTab === 'products' && selectedIds.size >= 2 ? 1 : 0, transition: 'background 0.2s, border-color 0.2s, color 0.2s, opacity 0.2s' }}
              onMouseEnter={e => { e.currentTarget.style.background = ORGANIZER_ACCENT_BACKGROUND; e.currentTarget.style.borderColor = 'transparent'; e.currentTarget.style.color = ORGANIZER_ACCENT_FOREGROUND }}
              onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.borderColor = 'rgba(0,0,0,0.12)'; e.currentTarget.style.color = '#6B7280' }}
            >
              Crear combo
            </button>
          </div>
          <button
            type="button"
            onClick={() => setBulkConfirm('delete')}
            disabled={bulkSubmitting}
            style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', color: '#DC2626', fontSize: '13px', fontWeight: 500, cursor: bulkSubmitting ? 'not-allowed' : 'pointer', padding: '6px 14px', borderRadius: '100px' }}
          >
            Eliminar
          </button>
          <button
            type="button"
            onClick={() => setSelectedIds(new Set())}
            disabled={bulkSubmitting}
            style={{ background: '#F5F5F7', border: 'none', color: '#6B7280', cursor: 'pointer', width: '32px', height: '32px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            aria-label="Cancelar selección"
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg>
          </button>
        </div>

      <Modal
        isOpen={promoModalProduct !== null}
        onClose={closePromoModal}
        containerClassName="z-[75]"
        className="!p-0 max-w-md w-full"
      >
        {promoModalProduct && (() => {
          const existing = promotionsByProductId[promoModalProduct.id]
          const promoNum = Number(promoPrice.replace(',', '.'))
          const validPromo = promoPrice.trim() !== '' && promoNum > 0 && promoNum < promoModalProduct.price
          const pct = validPromo ? Math.round((1 - promoNum / promoModalProduct.price) * 100) : null
          return (
            <div>
              {/* Encabezado */}
              <div className="flex items-start gap-3 border-b border-gray-100 px-5 py-4">
                <span
                  className="flex size-9 shrink-0 items-center justify-center rounded-xl"
                  style={{ backgroundColor: 'color-mix(in srgb, var(--organizer-accent, #C6FF00) 50%, transparent)', color: '#000' }}
                >
                  <BadgePercent size={16} strokeWidth={1.75} aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-[16px] font-medium tracking-tight text-gray-900">{existing ? 'Editar promoción' : 'Nueva promoción'}</h2>
                  <p className="truncate text-[12.5px] text-gray-500">
                    {promoModalProduct.name} · {formatPrice(promoModalProduct.price)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => closePromoModal()}
                  disabled={promoSaving}
                  aria-label="Cerrar"
                  className="-mr-1.5 rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900"
                >
                  <X size={16} strokeWidth={2} />
                </button>
              </div>

              {/* Campos */}
              <div className="space-y-4 px-5 py-5">
                <DrawerField
                  label="Etiqueta"
                  htmlFor="promo-badge"
                  hint={
                    <span className="inline-flex items-center gap-1.5">
                      Así se ve en el catálogo
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium"
                        style={{ backgroundColor: 'color-mix(in srgb, var(--organizer-accent, #C6FF00) 50%, transparent)', color: '#000' }}
                      >
                        <BadgePercent size={11} strokeWidth={2} aria-hidden />
                        {promoBadge.trim() || 'Promo'}
                      </span>
                    </span>
                  }
                >
                  <input
                    id="promo-badge"
                    type="text"
                    value={promoBadge}
                    onChange={e => { setPromoBadge(e.target.value); setPromoError('') }}
                    placeholder="-20%, 2×1, Promo finde…"
                    maxLength={80}
                    disabled={promoSaving}
                    className={fieldClass()}
                  />
                </DrawerField>

                <DrawerField
                  label="Precio promo"
                  htmlFor="promo-price"
                  optional
                  hint={
                    pct != null
                      ? <>Se muestra tachado el de lista ({formatPrice(promoModalProduct.price)}). Descuento del {pct}%.</>
                      : 'Tiene que ser menor al precio de lista para mostrarse tachado.'
                  }
                >
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-gray-400">$</span>
                    <input
                      id="promo-price"
                      type="text"
                      inputMode="decimal"
                      value={promoPrice}
                      onChange={e => { setPromoPrice(e.target.value.replace(/[^0-9.,]/g, '')); setPromoError('') }}
                      placeholder="0"
                      disabled={promoSaving}
                      className={cn(fieldClass(), 'pl-6 tabular-nums')}
                    />
                  </div>
                </DrawerField>

                <div className="grid gap-3">
                  <DrawerField label="Desde" optional>
                    <DateTimeField value={promoStarts} onChange={setPromoStarts} disabled={promoSaving} placeholder="Ya" />
                  </DrawerField>
                  <DrawerField label="Hasta" optional>
                    <DateTimeField value={promoEnds} onChange={setPromoEnds} disabled={promoSaving} placeholder="Sin fin" />
                  </DrawerField>
                </div>

                <label className={cn('flex items-center justify-between gap-3 rounded-xl border border-gray-200 px-3.5 py-3', promoSaving ? 'cursor-not-allowed' : 'cursor-pointer')}>
                  <span>
                    <span className="block text-[13px] font-medium text-gray-900">Activa</span>
                    <span className="block text-[11.5px] text-gray-400">Se muestra al cliente dentro de las fechas.</span>
                  </span>
                  <ToggleSwitch checked={promoActive} disabled={promoSaving} onChange={() => setPromoActive(v => !v)} />
                </label>

                {promoError && (
                  <p role="alert" className="rounded-xl border border-red-100 bg-red-50/70 px-3.5 py-2.5 text-[13px] text-red-700">{promoError}</p>
                )}
              </div>

              {/* Acciones */}
              <div className="flex items-center gap-2 border-t border-gray-100 px-5 py-4">
                {existing && (
                  <button
                    type="button"
                    disabled={promoSaving}
                    onClick={() => void deletePromo()}
                    className="h-10 rounded-xl px-3 text-[13px] font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
                  >
                    Quitar promo
                  </button>
                )}
                <div className="ml-auto flex items-center gap-2">
                  <button
                    type="button"
                    disabled={promoSaving}
                    onClick={() => closePromoModal()}
                    className="h-10 rounded-xl px-4 text-[13px] font-medium text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={promoSaving}
                    onClick={() => void savePromo()}
                    style={organizerAccentFilledButtonStyle()}
                    className="h-10 rounded-xl px-5 text-[13px] font-medium shadow-[0_1px_2px_rgba(16,24,40,0.08)] transition-[filter,opacity] hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {promoSaving ? 'Guardando…' : 'Guardar'}
                  </button>
                </div>
              </div>
            </div>
          )
        })()}
      </Modal>

      {/* Bulk delete confirm */}
      <Modal
        isOpen={bulkConfirm === 'delete'}
        onClose={() => { if (!bulkSubmitting) setBulkConfirm(null) }}
        containerClassName="z-[70]"
        className="!p-0 overflow-hidden max-w-sm w-full"
      >
        <div>
          <div style={{ padding: '24px 20px 0 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '11px', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width="17" height="17" viewBox="0 0 16 16" fill="none">
                <path d="M2 4h12M5 4V2.5A.5.5 0 0 1 5.5 2h5a.5.5 0 0 1 .5.5V4M3.5 4l1 9h7l1-9" stroke="#DC2626" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <div>
              <p style={{ fontSize: '16px', fontWeight: 500, color: '#0A0A0F', margin: 0, letterSpacing: '-0.02em' }}>
                Eliminar {selectedIds.size} {selectedIds.size === 1 ? 'ítem' : 'ítems'}
              </p>
              <p style={{ fontSize: '14px', color: '#6B7280', margin: '8px 0 0 0', lineHeight: 1.6 }}>
                {selectedIds.size === 1
                  ? 'Este ítem será eliminado permanentemente. Los combos que queden vacíos se pausarán.'
                  : <>Estos <span style={{ fontWeight: 500, color: '#0A0A0F' }}>{selectedIds.size} ítems</span> serán eliminados permanentemente. Los combos que queden vacíos se pausarán.</>
                }
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', padding: '20px' }}>
            <button
              type="button"
              disabled={bulkSubmitting}
              onClick={() => setBulkConfirm(null)}
              style={{ flex: 1, borderRadius: '100px', border: '1px solid rgba(0,0,0,0.1)', background: '#FFFFFF', color: '#6B7280', fontSize: '13px', fontWeight: 500, padding: '8px 16px', cursor: bulkSubmitting ? 'not-allowed' : 'pointer', opacity: bulkSubmitting ? 0.5 : 1 }}
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={bulkSubmitting}
              onClick={() => void runBulkAction('delete')}
              style={{ flex: 1, borderRadius: '100px', border: 'none', background: '#DC2626', color: '#FFFFFF', fontSize: '13px', fontWeight: 500, padding: '8px 18px', cursor: bulkSubmitting ? 'not-allowed' : 'pointer', opacity: bulkSubmitting ? 0.6 : 1 }}
            >
              {bulkSubmitting ? 'Eliminando…' : 'Eliminar'}
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={deleteTarget !== null}
        onClose={() => { if (!deleteSubmitting) setDeleteTarget(null) }}
        containerClassName="z-[70]"
        className="!p-0 overflow-hidden max-w-sm w-full"
      >
        {deleteTarget && (
          <div>
            {/* Header */}
            <div style={{ padding: '24px 20px 0 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ width: '40px', height: '40px', borderRadius: '11px', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg width="17" height="17" viewBox="0 0 16 16" fill="none">
                  <path d="M2 4h12M5 4V2.5A.5.5 0 0 1 5.5 2h5a.5.5 0 0 1 .5.5V4M3.5 4l1 9h7l1-9" stroke="#DC2626" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </div>
              <div>
                <p style={{ fontSize: '16px', fontWeight: 500, color: '#0A0A0F', margin: 0, letterSpacing: '-0.02em' }}>
                  {deleteTarget.kind === 'category' ? 'Eliminar categoría' : deleteTarget.variant === 'combo' ? 'Eliminar combo' : 'Eliminar producto'}
                </p>
                <p style={{ fontSize: '14px', color: '#6B7280', margin: '8px 0 0 0', lineHeight: 1.6 }}>
                  {deleteTarget.kind === 'category' ? (
                    <>«<span style={{ fontWeight: 500, color: '#0A0A0F' }}>{deleteTarget.name}</span>» y todos sus productos perderán la categoría.</>
                  ) : deleteTarget.variant === 'combo' ? (
                    <>«<span style={{ fontWeight: 500, color: '#0A0A0F' }}>{deleteTarget.name}</span>» será eliminado permanentemente.</>
                  ) : (
                    <>«<span style={{ fontWeight: 500, color: '#0A0A0F' }}>{deleteTarget.name}</span>» será eliminado. Si forma parte de combos, será removido de ellos. Los combos que queden vacíos se pausarán automáticamente.</>
                  )}
                </p>
              </div>
            </div>

            {/* Actions */}
            <div style={{ display: 'flex', gap: '8px', padding: '20px' }}>
              <button
                type="button"
                disabled={deleteSubmitting}
                onClick={() => setDeleteTarget(null)}
                style={{ flex: 1, borderRadius: '100px', border: '1px solid rgba(0,0,0,0.1)', background: '#FFFFFF', color: '#6B7280', fontSize: '13px', fontWeight: 500, padding: '8px 16px', cursor: deleteSubmitting ? 'not-allowed' : 'pointer', opacity: deleteSubmitting ? 0.5 : 1 }}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deleteSubmitting}
                onClick={confirmDeleteTarget}
                style={{ flex: 1, borderRadius: '100px', border: 'none', background: '#DC2626', color: '#FFFFFF', fontSize: '13px', fontWeight: 500, padding: '8px 18px', cursor: deleteSubmitting ? 'not-allowed' : 'pointer', opacity: deleteSubmitting ? 0.6 : 1 }}
              >
                {deleteSubmitting ? 'Eliminando…' : 'Eliminar'}
              </button>
            </div>
          </div>
        )}
      </Modal>

    </div>
  )
}
