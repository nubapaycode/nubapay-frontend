'use client'

import { Download, Search } from 'lucide-react'
import { useEffect, useState } from 'react'

import { CustomerDetailSheet, customerDateTime } from '@/components/organizer/customers/CustomerDetailSheet'
import { ORGANIZER_MOTION_CSS } from '@/components/organizer/motionStyles'
import { usePageTitleClass } from '@/components/organizer/PageTitleContext'
import { PaginationBar } from '@/components/ui/PaginationBar'
import { type Customer, GENDER_LABEL, downloadCustomersCsv, fetchCustomers } from '@/lib/customers'
import { cn, formatPrice } from '@/lib/utils'
import { SkeletonRegion, TableSkeleton } from '@/components/organizer/skeletons'

const PAGE_SIZE = 50

/**
 * Clientes: las personas que compraron (una fila por email), con todos sus datos y el resumen de sus compras.
 * Abierto sobre el estacionamiento (evento base), incluye a los compradores de todos sus eventos.
 */
export function CustomersView({ eventId }: { eventId: string }) {
  const pageTitleClass = usePageTitleClass()
  const [q, setQ] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState<{ customers: Customer[]; total: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Pedido cuya respuesta ya llegó: mientras no coincida con el actual, la lista está cargando.
  const requestKey = `${eventId}|${query}|${page}`
  const [loadedKey, setLoadedKey] = useState<string | null>(null)
  const loading = loadedKey !== requestKey
  /** Email del cliente abierto en el panel. */
  const [open, setOpen] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)

  // La búsqueda se aplica al dejar de escribir y vuelve a la primera página.
  useEffect(() => {
    const id = window.setTimeout(() => {
      setQuery(q.trim())
      setPage(1)
    }, 300)
    return () => window.clearTimeout(id)
  }, [q])

  useEffect(() => {
    let cancelled = false
    const key = `${eventId}|${query}|${page}`
    void fetchCustomers(eventId, { q: query, page, pageSize: PAGE_SIZE }).then(r => {
      if (cancelled) return
      setLoadedKey(key)
      if (r.ok) {
        setData(r.data)
        setError(null)
      } else setError(r.error)
    })
    return () => {
      cancelled = true
    }
  }, [eventId, query, page])

  const exportCsv = async () => {
    if (exporting) return
    setExporting(true)
    setExportError(null)
    const r = await downloadCustomersCsv(eventId, query)
    setExporting(false)
    if (!r.ok) setExportError(r.error)
  }

  const customers = data?.customers ?? []
  const showEvents = customers.some(c => c.events)
  const openIndex = customers.findIndex(c => c.email === open)
  const openCustomer = openIndex >= 0 ? customers[openIndex] : null

  return (
    <div className="max-w-6xl">
      <style>{ORGANIZER_MOTION_CSS}</style>
      {/* El título lo muestra la barra superior en escritorio; en celular se ve acá. */}
      <h1 className={cn('mb-4 text-[26px] font-medium tracking-tight text-gray-900', pageTitleClass)}>Clientes</h1>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full max-w-sm">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden />
          <input
            type="search"
            aria-label="Buscar clientes"
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder="Email, nombre, teléfono o DNI"
            className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-9 pr-3.5 text-[14px] text-gray-900 shadow-[0_1px_2px_rgba(16,24,40,0.04)] outline-none placeholder:text-gray-400 focus:border-gray-400"
          />
        </div>
        <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void exportCsv()}
              disabled={exporting || (data?.total ?? 0) === 0}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 text-[13px] font-medium text-gray-700 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors hover:bg-gray-50 hover:text-gray-900 disabled:opacity-50"
            >
              <Download size={14} strokeWidth={1.75} className={exporting ? 'animate-bounce' : ''} aria-hidden />
              {exporting ? 'Exportando…' : 'Exportar'}
            </button>
        </div>
      </div>

      {exportError && (
        <p role="alert" className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700">
          {exportError}
        </p>
      )}
      {error && (
        <p role="alert" className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700">
          {error}
        </p>
      )}

      {!data && loading ? (
        <SkeletonRegion label="Cargando clientes">
          <TableSkeleton
            grid="md:grid-cols-[minmax(200px,1.6fr)_120px_96px_64px_56px_72px_96px_120px] md:gap-x-6"
            header={['w-12', 'w-14', 'w-8', 'w-9', 'w-9', 'w-12', 'w-10', 'w-20']}
            cells={[
              { type: 'stack', avatar: 'round', w: ['w-24', 'w-32', 'w-20', 'w-28'], w2: ['w-36', 'w-40', 'w-32'] },
              { type: 'text', w: 'w-24' },
              { type: 'text', w: 'w-16' },
              { type: 'text', w: 'w-10' },
              { type: 'text', w: 'w-6' },
              { type: 'text', w: 'w-5', align: 'right' },
              { type: 'text', w: 'w-14', align: 'right' },
              { type: 'text', w: 'w-24' },
            ]}
          />
        </SkeletonRegion>
      ) : customers.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-gray-300 bg-white px-5 py-12 text-center text-[13px] text-gray-500">
          {query ? 'No hay clientes que coincidan con la búsqueda.' : 'Todavía nadie compró.'}
        </p>
      ) : (
        <div className={cn('transition-opacity', loading && 'opacity-60')}>
          {/* Desktop: tabla */}
          <div className="hidden overflow-x-auto rounded-2xl border border-line bg-white md:block shadow-card">
            <table className="w-full min-w-[860px] text-left text-[13px]">
              <thead className="border-b border-gray-100 text-[12px] text-gray-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Cliente</th>
                  <th className="px-4 py-3 font-medium">Teléfono</th>
                  <th className="px-4 py-3 font-medium">DNI</th>
                  <th className="px-4 py-3 font-medium">Sexo</th>
                  <th className="px-4 py-3 font-medium">Edad</th>
                  <th className="px-4 py-3 text-right font-medium">Pedidos</th>
                  <th className="px-4 py-3 text-right font-medium">Total</th>
                  <th className="px-4 py-3 font-medium">Última compra</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {customers.map(c => {
                  const selected = open === c.email
                  return (
                    <tr
                      key={c.email}
                      aria-current={selected || undefined}
                      className={cn('relative cursor-pointer transition-colors', selected ? 'bg-gray-50' : 'hover:bg-gray-50/70')}
                      onClick={() => setOpen(c.email)}
                    >
                      <td className="relative max-w-[260px] px-4 py-3">
                        {selected && <span className="absolute inset-y-0 left-0 w-0.5 bg-gray-900" aria-hidden />}
                        <p className="flex items-center gap-1.5 truncate font-medium text-gray-900">
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation()
                              setOpen(c.email)
                            }}
                            aria-label={`Ver datos de ${c.name ?? c.email}`}
                            className="truncate rounded text-left outline-none hover:underline focus-visible:ring-2 focus-visible:ring-gray-900/20"
                          >
                            {c.name ?? '—'}
                          </button>
                        </p>
                        <p className="truncate text-gray-500">{c.email}</p>
                        {showEvents && c.events?.length ? (
                          <p className="truncate text-[12px] text-gray-400">{c.events.join(', ')}</p>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-gray-700">{c.phone ?? '—'}</td>
                      <td className="whitespace-nowrap px-4 py-3 tabular-nums text-gray-700">{c.dni ?? '—'}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                        {c.gender ? (GENDER_LABEL[c.gender] ?? c.gender) : '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 tabular-nums text-gray-700">{c.age ?? '—'}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-gray-700">{c.orders_count}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-medium tabular-nums text-gray-900">
                        {formatPrice(c.total_paid)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-gray-500">{customerDateTime(c.last_purchase_at)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile: tarjetas */}
          <ul className="divide-y divide-gray-100 rounded-2xl border border-line bg-white md:hidden shadow-card">
            {customers.map(c => (
              <li key={c.email}>
                <button
                  type="button"
                  onClick={() => setOpen(c.email)}
                  className="flex w-full items-start gap-3 px-4 py-3.5 text-left active:bg-gray-50"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-medium text-gray-900">{c.name ?? '—'}</p>
                    <p className="truncate text-[13px] text-gray-500">{c.email}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[13px] font-medium tabular-nums text-gray-900">{formatPrice(c.total_paid)}</p>
                    <p className="text-[12px] text-gray-400">
                      {c.orders_count} {c.orders_count === 1 ? 'pedido' : 'pedidos'}
                    </p>
                  </div>
                </button>
              </li>
            ))}
          </ul>

          {data && data.total > PAGE_SIZE && (
            <PaginationBar className="mt-5" page={page} pageSize={PAGE_SIZE} total={data.total} onPageChange={setPage} />
          )}
        </div>
      )}

      {openCustomer && (
        <CustomerDetailSheet
          eventId={eventId}
          customer={openCustomer}
          onClose={() => setOpen(null)}
          onPrev={openIndex > 0 ? () => setOpen(customers[openIndex - 1].email) : undefined}
          onNext={openIndex < customers.length - 1 ? () => setOpen(customers[openIndex + 1].email) : undefined}
        />
      )}
    </div>
  )
}
