'use client'

import { Receipt } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { Money, formatCount } from '@/components/organizer/dashboard/AnimatedNumber'
import { PeriodPicker, daysAgo, formatDay, rangeForPreset, type Preset } from '@/components/organizer/dashboard/PeriodPicker'
import { usePageTitleClass } from '@/components/organizer/PageTitleContext'
import { Skeleton } from '@/components/ui/Skeleton'
import { fetchEventCommission, type CommissionDay, type CommissionSummary, type DashboardRange } from '@/lib/organizerWorkspace'
import { cn } from '@/lib/utils'

const ACCENT = 'var(--organizer-accent, #C6FF00)'
const MAX_BARS = 120

function periodPhrase(preset: Preset, range: DashboardRange | null) {
  if (preset === 'today') return 'hoy'
  if (preset === '7') return 'en los últimos 7 días'
  if (preset === '30') return 'en los últimos 30 días'
  if (preset === 'custom' && range) {
    return range.from === range.to ? `el ${formatDay(range.from)}` : `del ${formatDay(range.from)} al ${formatDay(range.to)}`
  }
  return 'en todo el evento'
}

function formatPct(rate: number) {
  const pct = rate * 100
  return `${pct.toLocaleString('es-AR', { maximumFractionDigits: pct < 10 ? 2 : 1 })}%`
}

const DAY_FMT = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short', timeZone: 'UTC' })
function shortDay(iso: string) {
  return DAY_FMT.format(new Date(`${iso}T00:00:00Z`)).replace('.', '')
}

function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** Días seguidos del período (con ceros donde no hubo pedidos). Sin rango, del primer al último día con ventas. */
function fillDays(rows: CommissionDay[], range: DashboardRange | null): CommissionDay[] {
  const byDate = new Map(rows.map(r => [r.date, r]))
  const from = range?.from ?? rows[0]?.date
  const to = range?.to ?? rows[rows.length - 1]?.date
  if (!from || !to) return []
  const out: CommissionDay[] = []
  for (let d = from; d <= to && out.length < 400; d = addDays(d, 1)) {
    out.push(byDate.get(d) ?? { date: d, orders: 0, commission: 0, service_fee: 0 })
  }
  return out.slice(-MAX_BARS)
}

function DailyChart({ days }: { days: CommissionDay[] }) {
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(...days.map(d => d.commission + d.service_fee), 0)
  const active = hover ?? null
  const labelStep = Math.max(1, Math.ceil(days.length / 8))

  return (
    <div className="relative">
      <div className="flex h-52 items-end gap-[3px]" onMouseLeave={() => setHover(null)}>
        {days.map((d, i) => {
          const total = d.commission + d.service_fee
          const h = max > 0 ? (total / max) * 100 : 0
          const feeShare = total > 0 ? (d.service_fee / total) * 100 : 0
          return (
            <button
              key={d.date}
              type="button"
              aria-label={`${shortDay(d.date)}: ${total.toLocaleString('es-AR', { style: 'currency', currency: 'ARS' })}`}
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              className="group relative flex h-full min-w-0 flex-1 items-end focus:outline-none"
            >
              <span
                className={cn(
                  'flex w-full flex-col overflow-hidden rounded-[3px] transition-opacity',
                  active !== null && active !== i && 'opacity-40',
                )}
                style={{ height: total > 0 ? `max(${h}%, 3px)` : '2px' }}
              >
                {total > 0 ? (
                  <>
                    <span className="w-full shrink-0" style={{ height: `${feeShare}%`, background: ACCENT }} />
                    <span className="w-full flex-1 bg-gray-900" />
                  </>
                ) : (
                  <span className="h-full w-full bg-gray-100" />
                )}
              </span>
            </button>
          )
        })}
      </div>

      <div className="mt-2 flex gap-[3px] text-[11px] text-gray-400">
        {days.map((d, i) => (
          <span key={d.date} className="min-w-0 flex-1 overflow-visible whitespace-nowrap">
            {i % labelStep === 0 ? shortDay(d.date) : ''}
          </span>
        ))}
      </div>

      {active !== null && days[active] && (
        <div
          className="pointer-events-none absolute -top-2 z-10 w-48 -translate-x-1/2 -translate-y-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-[12px] shadow-lg"
          style={{ left: `clamp(96px, ${((active + 0.5) / days.length) * 100}%, calc(100% - 96px))` }}
        >
          <p className="text-gray-500">
            {shortDay(days[active].date)} · {formatCount(days[active].orders)} {days[active].orders === 1 ? 'pedido' : 'pedidos'}
          </p>
          <p className="mt-0.5 text-[15px] font-medium tabular-nums text-gray-900">
            <Money value={days[active].commission + days[active].service_fee} />
          </p>
          <div className="mt-1.5 space-y-0.5 tabular-nums text-gray-600">
            <p className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-[2px] bg-gray-900" />
                Comisión
              </span>
              <Money value={days[active].commission} />
            </p>
            <p className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-[2px]" style={{ background: ACCENT }} />
                Costo de servicio
              </span>
              <Money value={days[active].service_fee} />
            </p>
          </div>
        </div>
      )}
    </div>
  )
}

function Legend({ color, label, value, hint }: { color: string; label: string; value: number; hint?: string }) {
  return (
    <div className="min-w-0">
      <p className="flex items-center gap-1.5 text-[12.5px] text-gray-500">
        <span className="size-2 shrink-0 rounded-[2px]" style={{ background: color }} />
        {label}
      </p>
      <p className="mt-1 text-[17px] font-medium tabular-nums tracking-tight text-gray-900">
        <Money value={value} />
      </p>
      {hint && <p className="mt-0.5 text-[12px] text-gray-400">{hint}</p>}
    </div>
  )
}

function Row({ label, hint, value, strong }: { label: string; hint?: string; value: number; strong?: boolean }) {
  return (
    <div className={cn('flex items-start justify-between gap-4 py-3', strong && 'pt-3.5')}>
      <div className="min-w-0">
        <p className={cn('text-[13.5px]', strong ? 'font-medium text-gray-900' : 'text-gray-700')}>{label}</p>
        {hint && <p className="mt-0.5 text-[12px] leading-snug text-gray-400">{hint}</p>}
      </div>
      <p className={cn('shrink-0 tabular-nums', strong ? 'text-[15px] font-medium text-gray-900' : 'text-[13.5px] text-gray-700')}>
        <Money value={value} />
      </p>
    </div>
  )
}

/** Misma forma que la pantalla cargada (total, gráfico y desglose), así no salta al llegar los datos. */
function CommissionSkeleton({ picker }: { picker: React.ReactNode }) {
  return (
    <div className="space-y-4" role="status" aria-label="Cargando comisión">
      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-card">
        <div className="flex items-start justify-between gap-3">
          <Skeleton className="mt-2.5 h-3.5 w-40" />
          {picker}
        </div>
        <Skeleton className="mt-2 h-10 w-44" />
        <Skeleton className="mt-4 h-3.5 w-56" />
        <Skeleton className="mt-6 h-2 w-full rounded-full" />
        <div className="mt-4 grid grid-cols-2 gap-4 sm:max-w-md">
          {[0, 1].map(i => (
            <div key={i}>
              <Skeleton className="h-3 w-20" />
              <Skeleton className="mt-2 h-5 w-24" />
              <Skeleton className="mt-1.5 h-3 w-28" />
            </div>
          ))}
        </div>
      </section>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-card">
          <div className="mb-[60px] flex items-center justify-between">
            <Skeleton className="h-3.5 w-16" />
            <Skeleton className="h-3 w-32" />
          </div>
          <div className="flex h-52 items-end gap-[3px]">
            {[38, 22, 0, 64, 30, 0, 18, 46, 0, 26, 52, 34].map((h, i) => (
              <div key={i} className="h-full min-w-0 flex-1 flex-col justify-end flex">
                <Skeleton className="w-full rounded-[3px]" style={{ height: h ? `${h}%` : '2px' }} />
              </div>
            ))}
          </div>
          <Skeleton className="mt-3 h-3 w-full" />
        </section>
        <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-card">
          <Skeleton className="mb-3 h-3.5 w-28" />
          <div className="divide-y divide-gray-100">
            {[0, 1, 2, 3].map(i => (
              <div key={i} className="flex items-start justify-between gap-4 py-3">
                <div className="space-y-1.5">
                  <Skeleton className="h-3.5 w-24" />
                  {i < 3 && <Skeleton className="h-3 w-40" />}
                </div>
                <Skeleton className="h-3.5 w-14" />
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}

export function CommissionView({ eventId }: { eventId: string }) {
  const pageTitleClass = usePageTitleClass()
  const [preset, setPreset] = useState<Preset>('all')
  const [customFrom, setCustomFrom] = useState(() => daysAgo(6))
  const [customTo, setCustomTo] = useState(() => daysAgo(0))
  const [range, setRange] = useState<DashboardRange | null>(null)
  // El resultado lleva la clave del pedido: si no coincide con el período actual, todavía está cargando.
  const [result, setResult] = useState<{ key: string; data: CommissionSummary | null; error: string } | null>(null)

  const rangeFrom = range?.from
  const rangeTo = range?.to
  const key = `${eventId}|${rangeFrom ?? ''}|${rangeTo ?? ''}`
  useEffect(() => {
    let cancelled = false
    fetchEventCommission(eventId, rangeFrom && rangeTo ? { from: rangeFrom, to: rangeTo } : null)
      .then(res => {
        if (cancelled) return
        setResult(res.ok ? { key, data: res.data, error: '' } : { key, data: null, error: res.error })
      })
      .catch(() => {
        if (!cancelled) setResult({ key, data: null, error: 'Error al cargar la comisión' })
      })
    return () => {
      cancelled = true
    }
  }, [eventId, rangeFrom, rangeTo, key])

  // Mientras carga otro período se deja el anterior a la vista (atenuado) para que no salte el layout.
  const loading = result?.key !== key
  const data = result?.data ?? null
  const error = loading ? '' : (result?.error ?? '')

  const choosePreset = useCallback(
    (p: Exclude<Preset, 'custom'>) => {
      setPreset(p)
      setRange(rangeForPreset(p, customFrom, customTo))
    },
    [customFrom, customTo],
  )

  const chooseCustom = (from: string, to: string) => {
    setCustomFrom(from)
    setCustomTo(to)
    setPreset('custom')
    setRange({ from, to })
  }

  const days = useMemo(() => (data?.by_day ? fillDays(data.by_day, data.range ?? null) : []), [data])
  const commission = data?.commission ?? null
  const serviceFee = data?.service_fee ?? null
  const hasBreakdown = commission !== null && serviceFee !== null
  const total = data?.total_due ?? 0
  const feeShare = hasBreakdown && total > 0 ? (serviceFee / total) * 100 : 0
  const effective = data && data.revenue > 0 ? total / data.revenue : null
  // La tasa queda fija en cada pedido: se muestran las que se aplicaron de verdad, no solo la actual del evento.
  const applied = data?.applied_rates ?? []
  const rates = applied.length ? applied.map(r => r.rate) : data?.commission_rate != null ? [data.commission_rate] : []
  const mixedRates = applied.length > 1
  const rateLabel = rates.length
    ? mixedRates
      ? `${formatPct(Math.min(...rates))} a ${formatPct(Math.max(...rates))}`
      : formatPct(rates[0])
    : null

  return (
    <div className="w-full">
      <h1 className={`mb-6 text-[26px] font-medium tracking-tight text-gray-900 ${pageTitleClass}`}>Comisión</h1>

      {!data && error && (
        <div className="mb-4 flex justify-end">
          <PeriodPicker
            preset={preset}
            range={range}
            customFrom={customFrom}
            customTo={customTo}
            onPreset={choosePreset}
            onCustom={chooseCustom}
            align="end"
          />
        </div>
      )}

      {!data && loading && (
        <CommissionSkeleton
          picker={
            <PeriodPicker
              preset={preset}
              range={range}
              customFrom={customFrom}
              customTo={customTo}
              onPreset={choosePreset}
              onCustom={chooseCustom}
              align="end"
            />
          }
        />
      )}

      {error && (
        <div role="alert" className="rounded-2xl border border-red-100 bg-white p-6 text-center text-[13px] text-red-600">
          {error}
        </div>
      )}

      {data && !error && (
        <div className={cn('space-y-4 transition-opacity', loading && 'opacity-60')} aria-busy={loading}>
          {/* Total */}
          <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-card">
            <div className="flex items-start justify-between gap-3">
              <p className="pt-2 text-[13px] text-gray-500">Total a pagar a Nubapay</p>
              <PeriodPicker
                preset={preset}
                range={range}
                customFrom={customFrom}
                customTo={customTo}
                onPreset={choosePreset}
                onCustom={chooseCustom}
                align="end"
              />
            </div>
            <p className="mt-1 text-[40px] font-medium leading-none tracking-tight tabular-nums text-gray-900">
              <Money value={total} />
            </p>
            <p className="mt-3 text-[13px] text-gray-500">
              {formatCount(data.paid_orders)} {data.paid_orders === 1 ? 'pedido pago' : 'pedidos pagos'} {periodPhrase(preset, range)}
              {data.cancelled_orders > 0 && (
                <span className="text-gray-400">
                  {' '}
                  · {formatCount(data.cancelled_orders)}{' '}
                  {data.cancelled_orders === 1 ? 'cancelado no se cuenta' : 'cancelados no se cuentan'}
                </span>
              )}
            </p>

            {hasBreakdown && total > 0 && (
              <>
                <div className="mt-6 flex h-2 w-full overflow-hidden rounded-full bg-gray-100" aria-hidden>
                  <span className="h-full bg-gray-900" style={{ width: `${100 - feeShare}%` }} />
                  <span className="h-full" style={{ width: `${feeShare}%`, background: ACCENT }} />
                </div>
                <div className="mt-4 grid grid-cols-2 gap-4 sm:max-w-md">
                  <Legend
                    color="#111827"
                    label="Comisión"
                    value={commission}
                    hint={mixedRates ? 'Según la tasa de cada pedido' : rateLabel ? `${rateLabel} de las ventas` : undefined}
                  />
                  <Legend color={ACCENT} label="Costo de servicio" value={serviceFee} hint="Lo pagan los compradores" />
                </div>
              </>
            )}
          </section>

          {data.paid_orders === 0 ? (
            <section className="flex flex-col items-center rounded-2xl border border-dashed border-gray-200 bg-white px-6 py-14 text-center">
              <span className="flex size-11 items-center justify-center rounded-xl bg-gray-100 text-gray-500">
                <Receipt size={20} strokeWidth={1.75} aria-hidden />
              </span>
              <p className="mt-4 text-[15px] font-medium text-gray-900">No hay ventas {periodPhrase(preset, range)}</p>
              <p className="mt-1 max-w-sm text-[13px] text-gray-500">
                Cuando entren pedidos pagos, acá vas a ver cuánto corresponde a la comisión y al costo de servicio.
              </p>
            </section>
          ) : (
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
              {/* Por día */}
              <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-card">
                <header className="mb-[60px] flex items-center justify-between gap-3">
                  <h2 className="text-[13px] font-medium text-gray-900">Por día</h2>
                  <div className="flex items-center gap-3 text-[12px] text-gray-500">
                    <span className="flex items-center gap-1.5">
                      <span className="size-2 rounded-[2px] bg-gray-900" />
                      Comisión
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="size-2 rounded-[2px]" style={{ background: ACCENT }} />
                      Servicio
                    </span>
                  </div>
                </header>
                {days.length > 0 ? (
                  <DailyChart days={days} />
                ) : (
                  <p className="py-10 text-center text-[13px] text-gray-400">Sin datos por día para este período.</p>
                )}
              </section>

              {/* Cómo se calcula */}
              <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-card">
                <h2 className="mb-1 text-[13px] font-medium text-gray-900">Cómo se calcula</h2>
                <div className="divide-y divide-gray-100">
                  <Row label="Vendido" hint="Lo que facturaste, sin el costo de servicio" value={data.revenue} />
                  {hasBreakdown && (
                    <>
                      <div>
                        <Row
                          label={rateLabel ? `Comisión (${rateLabel})` : 'Comisión'}
                          hint={
                            mixedRates
                              ? 'La tasa cambió durante el evento: cada pedido paga la que tenía al venderse'
                              : 'Sobre los pedidos que no tienen costo de servicio'
                          }
                          value={commission}
                        />
                        {mixedRates && (
                          <div className="space-y-1.5 pb-3">
                            {applied.map(r => (
                              <p key={r.rate} className="flex items-center justify-between gap-3 pl-3 text-[12.5px] text-gray-500">
                                <span>
                                  {formatPct(r.rate)} sobre <Money value={r.base} />
                                </span>
                                <Money value={Math.round(r.base * r.rate * 100) / 100} className="tabular-nums" />
                              </p>
                            ))}
                          </div>
                        )}
                      </div>
                      <Row label="Costo de servicio" hint="Lo suma el comprador al pagar; se le debe a Nubapay" value={serviceFee} />
                    </>
                  )}
                  <Row label="Total a pagar" value={total} strong />
                </div>
                {effective !== null && (
                  <p className="mt-3 rounded-xl bg-gray-50 px-3 py-2.5 text-[12.5px] leading-snug text-gray-500">
                    Equivale al <span className="font-medium text-gray-900">{formatPct(effective)}</span> de lo vendido. Los pedidos
                    cancelados no se cuentan.
                  </p>
                )}
              </section>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
