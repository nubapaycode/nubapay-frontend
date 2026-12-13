'use client'

import { useConfirm } from '@/components/ui/ConfirmDialog'
import { Check, MapPin, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useEffect, useState } from 'react'

import { OrganizerToolHeading } from '@/components/organizer/OrganizerToolHeading'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import {
  type ParkingLot,
  createParkingLot,
  deleteParkingLot,
  fetchParkingLots,
  renameParkingLot,
} from '@/lib/parkingLots'
import { cn } from '@/lib/utils'
import { SkeletonRegion } from '@/components/organizer/skeletons'

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-[14px] text-gray-900 outline-none transition-[border-color,box-shadow] placeholder:text-gray-400 focus:border-gray-400 focus:shadow-[0_0_0_3px_rgba(17,24,39,0.06)]'

/**
 * Playas del estacionamiento. Siempre hay una principal (nace sola), así quien no quiere armar playas no
 * tiene que hacer nada. Se eligen al generar cortesías.
 */
export function ParkingLotsView({ baseEventId }: { baseEventId: string }) {
  const [confirm, confirmDialog] = useConfirm()
  const [lots, setLots] = useState<ParkingLot[] | null>(null)
  const [loadError, setLoadError] = useState('')
  const [newName, setNewName] = useState('')
  const [adding, setAdding] = useState(false)
  const [addError, setAddError] = useState('')
  const [editing, setEditing] = useState<{ id: string; name: string; error?: string } | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const { show, ToastPortal } = useToast()

  useEffect(() => {
    let cancelled = false
    void fetchParkingLots(baseEventId).then(r => {
      if (cancelled) return
      if (r.ok) setLots(r.data)
      else setLoadError(r.error)
    })
    return () => {
      cancelled = true
    }
  }, [baseEventId])

  const sortLots = (list: ParkingLot[]) =>
    [...list].sort((a, b) => Number(b.is_main) - Number(a.is_main) || a.name.localeCompare(b.name, 'es'))

  const add = async () => {
    const name = newName.trim()
    if (name.length < 2 || adding) return
    setAdding(true)
    setAddError('')
    const r = await createParkingLot(baseEventId, name)
    setAdding(false)
    if (!r.ok || !r.data) {
      setAddError(r.ok ? 'No se pudo crear la playa' : r.error)
      return
    }
    const created = r.data
    setLots(prev => sortLots([...(prev ?? []), created]))
    setNewName('')
    show('Playa creada.', 'success')
  }

  const saveRename = async () => {
    if (!editing) return
    const name = editing.name.trim()
    if (name.length < 2) {
      setEditing({ ...editing, error: 'Ingresá al menos 2 caracteres.' })
      return
    }
    setBusyId(editing.id)
    const r = await renameParkingLot(baseEventId, editing.id, name)
    setBusyId(null)
    if (!r.ok || !r.data) {
      setEditing({ ...editing, error: r.ok ? 'No se pudo renombrar' : r.error })
      return
    }
    const updated = r.data
    setLots(prev => sortLots((prev ?? []).map(l => (l.id === updated.id ? updated : l))))
    setEditing(null)
  }

  const remove = async (lot: ParkingLot) => {
    const ok = await confirm({
      title: `¿Eliminar la playa “${lot.name}”?`,
      body: 'Las cortesías que ya generaste quedan, pero sin playa.',
      confirmLabel: 'Eliminar playa',
    })
    if (!ok) return
    setBusyId(lot.id)
    const r = await deleteParkingLot(baseEventId, lot.id)
    setBusyId(null)
    if (!r.ok) {
      show(r.error, 'error')
      return
    }
    setLots(prev => (prev ?? []).filter(l => l.id !== lot.id))
    show('Playa eliminada.', 'success')
  }

  return (
    <div className="max-w-2xl">
      {confirmDialog}
      <OrganizerToolHeading
        title="Playas"
        description="Las playas de tu estacionamiento. Siempre hay una principal; si no necesitás más, no tenés que crear nada."
      />

      <form
        onSubmit={e => {
          e.preventDefault()
          void add()
        }}
        className="mb-6 rounded-2xl border border-gray-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]"
      >
        <label htmlFor="new-lot" className="mb-1.5 block text-[13px] font-medium text-gray-700">
          Nueva playa
        </label>
        <div className="flex gap-2">
          <input
            id="new-lot"
            className={cn(inputClass, addError && 'border-red-300')}
            value={newName}
            maxLength={100}
            placeholder="Ej.: Playa Norte"
            onChange={e => {
              setNewName(e.target.value)
              setAddError('')
            }}
            autoComplete="off"
          />
          <Button type="submit" loading={adding} disabled={newName.trim().length < 2} className="shrink-0 rounded-xl">
            <span className="inline-flex items-center gap-1.5 text-[14px]">
              <Plus size={15} aria-hidden />
              Crear
            </span>
          </Button>
        </div>
        {addError && (
          <p role="alert" className="mt-1.5 text-[12px] text-red-600">
            {addError}
          </p>
        )}
      </form>

      {loadError ? (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700">
          {loadError}
        </p>
      ) : !lots ? (
        <SkeletonRegion label="Cargando estacionamientos">
          <ul className="divide-y divide-gray-100 rounded-2xl border border-gray-200/80 bg-white">
            {['w-40', 'w-28', 'w-36', 'w-24'].map((w, i) => (
              <li key={i} className="flex items-center gap-3 px-4 py-3.5">
                <Skeleton className="size-4 shrink-0 rounded" />
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <Skeleton className={`h-4 ${w}`} />
                  {i === 0 && <Skeleton className="h-5 w-16 rounded-full" />}
                </div>
                <Skeleton className="size-8 rounded-lg" />
                {i > 0 && <Skeleton className="size-8 rounded-lg" />}
              </li>
            ))}
          </ul>
        </SkeletonRegion>
      ) : (
        <ul className="divide-y divide-gray-100 rounded-2xl border border-gray-200/80 bg-white">
          {lots.map(lot => {
            const isEditing = editing?.id === lot.id
            return (
              <li key={lot.id} className="flex items-center gap-3 px-4 py-3.5">
                <MapPin size={16} className="shrink-0 text-gray-400" aria-hidden />
                {isEditing ? (
                  <form
                    className="flex min-w-0 flex-1 flex-col gap-1"
                    onSubmit={e => {
                      e.preventDefault()
                      void saveRename()
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        autoFocus
                        aria-label="Nombre de la playa"
                        className={cn(inputClass, 'py-1.5', editing.error && 'border-red-300')}
                        value={editing.name}
                        maxLength={100}
                        onChange={e => setEditing({ id: lot.id, name: e.target.value })}
                        onKeyDown={e => e.key === 'Escape' && setEditing(null)}
                      />
                      <button
                        type="submit"
                        disabled={busyId === lot.id}
                        aria-label="Guardar nombre"
                        className="rounded-lg p-2 text-emerald-700 hover:bg-emerald-50"
                      >
                        <Check size={16} />
                      </button>
                      <button
                        type="button"
                        aria-label="Cancelar"
                        onClick={() => setEditing(null)}
                        className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
                      >
                        <X size={16} />
                      </button>
                    </div>
                    {editing.error && <p className="text-[12px] text-red-600">{editing.error}</p>}
                  </form>
                ) : (
                  <>
                    <p className="flex min-w-0 flex-1 items-center gap-2 text-[14px]">
                      <span className="truncate font-medium text-gray-900">{lot.name}</span>
                      {lot.is_main && (
                        <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-600">
                          Principal
                        </span>
                      )}
                    </p>
                    <button
                      type="button"
                      aria-label={`Renombrar ${lot.name}`}
                      onClick={() => setEditing({ id: lot.id, name: lot.name })}
                      className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-900"
                    >
                      <Pencil size={15} />
                    </button>
                    {!lot.is_main && (
                      <button
                        type="button"
                        aria-label={`Eliminar ${lot.name}`}
                        disabled={busyId === lot.id}
                        onClick={() => void remove(lot)}
                        className="rounded-lg p-2 text-gray-500 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <ToastPortal />
    </div>
  )
}
