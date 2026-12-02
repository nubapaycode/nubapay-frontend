'use client'

import { ChevronDown, Download, MessageCircle, Search } from 'lucide-react'
import { Fragment, useEffect, useState } from 'react'

import { OrganizerToolHeading } from '@/components/organizer/OrganizerToolHeading'
import { PaginationBar } from '@/components/ui/PaginationBar'
import { type Customer, GENDER_LABEL, downloadCustomersCsv, fetchCustomers } from '@/lib/customers'
import { cn, formatPrice } from '@/lib/utils'

const PAGE_SIZE = 50

/** "25 nov 2026, 18:14". */
function dateTime(iso: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  const date = d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '')
  const time = d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false })
  return `${date}, ${time}`
}

/** "1990-05-14" → "14/05/1990" (sin pasar por Date, para no correr el día por la zona horaria). */
function birthLabel(iso: string | null): string {
  if (!iso) return '—'
  const [y, m, d] = iso.split('-')
  return d && m && y ? `${d}/${m}/${y}` : iso
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[12px] font-medium text-gray-400">{label}</dt>
      <dd className="mt-0.5 break-words text-[13px] text-gray-900">{children}</dd>
    </div>
  )
}

function CustomerDetails({ c }: { c: Customer }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
      <Detail label="Email">{c.email}</Detail>
      <Detail label="Teléfono">{c.phone ?? '—'}</Detail>
      <Detail label="DNI">{c.dni ?? '—'}</Detail>
      <Detail label="Sexo">{c.gender ? (GENDER_LABEL[c.gender] ?? c.gender) : '—'}</Detail>
      <Detail label="Fecha de nacimiento">
        {birthLabel(c.birth_date)}
        {c.age != null ? ` (${c.age} años)` : ''}
      </Detail>
      <Detail label="Patentes">{c.plates.length ? c.plates.join(', ') : '—'}</Detail>
      <Detail label="Pedidos">
        {c.orders_count}
        {c.courtesies_count ? ` (${c.courtesies_count} cortesía${c.courtesies_count > 1 ? 's' : ''})` : ''}
      </Detail>
      <Detail label="Unidades">{c.units}</Detail>
      <Detail label="Total pagado">{formatPrice(c.total_paid)}</Detail>
      <Detail label="Primera compra">{dateTime(c.first_purchase_at)}</Detail>
      <Detail label="Última compra">{dateTime(c.last_purchase_at)}</Detail>
      <Detail label="QR por WhatsApp">{c.whatsapp_opt_in ? 'Sí' : 'No'}</Detail>
      {c.events && <Detail label="Eventos">{c.events.length ? c.events.join(', ') : '—'}</Detail>}
    </dl>
  )
}

/**
 * Clientes: las personas que compraron (una fila por email), con todos sus datos y el resumen de sus compras.
 * Abierto sobre el estacionamiento (evento base), incluye a los compradores de todos sus eventos.
 */
export function CustomersView({ eventId }: { eventId: string }) {
  const [q, setQ] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState<{ customers: Customer[]; total: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Pedido cuya respuesta ya llegó: mientras no coincida con el actual, la lista está cargando.
  const requestKey = `${eventId}|${query}|${page}`
  const [loadedKey, setLoadedKey] = useState<string | null>(null)
  const loading = loadedKey !== requestKey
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

  return (
    <div className="max-w-6xl">
      <OrganizerToolHeading
        title="Clientes"
        description="Las personas que compraron, una por email. Tocá una para ver todos sus datos."
        actions={
          <button
            type="button"
            onClick={() => void exportCsv()}
            disabled={exporting || (data?.total ?? 0) === 0}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 text-[13px] font-semibold text-gray-700 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors hover:bg-gray-50 hover:text-gray-900 disabled:opacity-50"
          >
            <Download size={14} strokeWidth={1.75} className={exporting ? 'animate-bounce' : ''} aria-hidden />
            {exporting ? 'Exportando…' : 'Exportar'}
          </button>
        }
      />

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
        {data && (
          <p className="text-[13px] text-gray-500" aria-live="polite">
            {data.total.toLocaleString('es-AR')} {data.total === 1 ? 'cliente' : 'clientes'}
          </p>
        )}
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
        <div className="space-y-2">
          {[0, 1, 2, 3, 4].map(i => (
            <div key={i} className="h-12 animate-pulse rounded-xl bg-gray-100" />
          ))}
        </div>
      ) : customers.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-gray-300 bg-white px-5 py-12 text-center text-[13px] text-gray-500">
          {query ? 'No hay clientes que coincidan con la búsqueda.' : 'Todavía nadie compró.'}
        </p>
      ) : (
        <div className={cn('transition-opacity', loading && 'opacity-60')}>
          {/* Desktop: tabla */}
          <div className="hidden overflow-x-auto rounded-2xl border border-gray-200/80 bg-white md:block">
            <table className="w-full min-w-[860px] text-left text-[13px]">
              <thead className="border-b border-gray-100 text-[12px] text-gray-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Cliente</th>
                  <th className="px-4 py-3 font-semibold">Teléfono</th>
                  <th className="px-4 py-3 font-semibold">DNI</th>
                  <th className="px-4 py-3 font-semibold">Sexo</th>
                  <th className="px-4 py-3 font-semibold">Edad</th>
                  <th className="px-4 py-3 text-right font-semibold">Pedidos</th>
                  <th className="px-4 py-3 text-right font-semibold">Total</th>
                  <th className="px-4 py-3 font-semibold">Última compra</th>
                  <th className="w-10 px-2 py-3" aria-label="Ver datos" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {customers.map(c => {
                  const expanded = open === c.email
                  return (
                    <Fragment key={c.email}>
                      <tr
                        className="cursor-pointer hover:bg-gray-50"
                        onClick={() => setOpen(expanded ? null : c.email)}
                      >
                        <td className="max-w-[260px] px-4 py-3">
                          <p className="flex items-center gap-1.5 truncate font-semibold text-gray-900">
                            <span className="truncate">{c.name ?? '—'}</span>
                            {c.whatsapp_opt_in && (
                              <MessageCircle size={13} className="shrink-0 text-emerald-600" aria-label="Recibe el QR por WhatsApp" />
                            )}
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
                        <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums text-gray-900">
                          {formatPrice(c.total_paid)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-gray-500">{dateTime(c.last_purchase_at)}</td>
                        <td className="px-2 py-3">
                          <button
                            type="button"
                            aria-expanded={expanded}
                            aria-label={`${expanded ? 'Ocultar' : 'Ver'} datos de ${c.name ?? c.email}`}
                            onClick={e => {
                              e.stopPropagation()
                              setOpen(expanded ? null : c.email)
                            }}
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                          >
                            <ChevronDown size={15} className={cn('transition-transform', expanded && 'rotate-180')} aria-hidden />
                          </button>
                        </td>
                      </tr>
                      {expanded && (
                        <tr className="bg-gray-50/60">
                          <td colSpan={9} className="px-4 py-4">
                            <CustomerDetails c={c} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile: tarjetas */}
          <ul className="divide-y divide-gray-100 rounded-2xl border border-gray-200/80 bg-white md:hidden">
            {customers.map(c => {
              const expanded = open === c.email
              return (
                <li key={c.email}>
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setOpen(expanded ? null : c.email)}
                    className="flex w-full items-start gap-3 px-4 py-3.5 text-left"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-semibold text-gray-900">{c.name ?? '—'}</p>
                      <p className="truncate text-[13px] text-gray-500">{c.email}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[13px] font-semibold tabular-nums text-gray-900">{formatPrice(c.total_paid)}</p>
                      <p className="text-[12px] text-gray-400">
                        {c.orders_count} {c.orders_count === 1 ? 'pedido' : 'pedidos'}
                      </p>
                    </div>
                  </button>
                  {expanded && (
                    <div className="border-t border-gray-100 bg-gray-50/60 px-4 py-4">
                      <CustomerDetails c={c} />
                    </div>
                  )}
                </li>
              )
            })}
          </ul>

          {data && data.total > PAGE_SIZE && (
            <PaginationBar className="mt-5" page={page} pageSize={PAGE_SIZE} total={data.total} onPageChange={setPage} />
          )}
        </div>
      )}
    </div>
  )
}
