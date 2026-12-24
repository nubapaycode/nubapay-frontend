'use client'

import { ArrowUpRight, Check, Clock, Copy, FileSpreadsheet, type LucideIcon, Play, RefreshCw, UserCheck, UserPlus } from 'lucide-react'
import Link from 'next/link'
import { type CSSProperties, useCallback, useEffect, useMemo, useState } from 'react'

import { useAccreditationEvent } from '@/components/accreditation/AccreditationEventContext'
import { SummarySkeleton } from '@/components/accreditation/skeletons'
import { Btn, ErrorNote, publicUrl } from '@/components/accreditation/ui'
import { AnimatedCount } from '@/components/organizer/dashboard/AnimatedNumber'
import { ORGANIZER_MOTION_CSS } from '@/components/organizer/motionStyles'
import { OrganizerToolHeading } from '@/components/organizer/OrganizerToolHeading'
import { FaceAvatar } from '@/components/ui/FaceAvatar'
import { fetchAccreditationSummary, type AccreditationSummary } from '@/lib/accreditation'
import { ACCREDITATION_HOME } from '@/lib/modules'
import { cn } from '@/lib/utils'

const fmt = new Intl.NumberFormat('es-AR')
const card = 'nb-rise rounded-2xl border border-line bg-white shadow-card'
/** Registros en gris oscuro e ingresos en verde: las dos series de todos los gráficos. */
const INK = '#111827'
const GREEN = '#16A34A'

const MOTION = `
@keyframes nb-col { from { transform: scaleY(0) } } .nb-col { transform-origin: bottom; animation: nb-col 600ms cubic-bezier(0.16,1,0.3,1) both }
@keyframes nb-bar { from { transform: scaleX(0) } } .nb-bar { transform-origin: left; animation: nb-bar 700ms cubic-bezier(0.16,1,0.3,1) both }
@keyframes nb-ring { from { stroke-dashoffset: var(--nb-c) } } .nb-ring { animation: nb-ring 900ms cubic-bezier(0.16,1,0.3,1) 120ms both }
@media (prefers-reduced-motion: reduce) { .nb-col, .nb-bar, .nb-ring { animation: none } }`

function dayLabel(iso: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('es-AR', opts).replace('.', '')
}

const timeFmt = new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Argentina/Buenos_Aires' })

/** Resumen del evento de acreditación: registros, ingresos por día y por hora, y últimos ingresos. */
export function AccreditationSummaryView() {
  const { event } = useAccreditationEvent()
  const [data, setData] = useState<AccreditationSummary | null>(null)
  const [error, setError] = useState('')
  const [refreshing, setRefreshing] = useState(false)

  useEffect(() => {
    let cancelled = false
    void fetchAccreditationSummary(event.id).then(r => {
      if (cancelled) return
      if (r.ok) setData(r.data)
      else setError(r.error)
    })
    return () => {
      cancelled = true
    }
  }, [event.id])

  const refresh = useCallback(async () => {
    setRefreshing(true)
    const r = await fetchAccreditationSummary(event.id)
    setRefreshing(false)
    if (r.ok) {
      setData(r.data)
      setError('')
    } else setError(r.error)
  }, [event.id])

  const base = `${ACCREDITATION_HOME}/${event.id}`
  const ended = accreditationEnded(event)

  return (
    <div className="mx-auto max-w-6xl pb-16">
      <style>{ORGANIZER_MOTION_CSS}</style>
      <style>{MOTION}</style>
      <OrganizerToolHeading
        title="Resumen"
        inline
        actions={
          <div className="flex items-center gap-2">
            {/* El cierre animado, cuando el evento ya terminó y alguien vino */}
            {ended && (data?.counts.checked_in ?? 0) > 0 && (
              <Link
                href={`${base}/cierre`}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-gray-900 px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-gray-800 sm:h-9"
              >
                <Play size={14} strokeWidth={1.75} aria-hidden />
                Ver el cierre
              </Link>
            )}
            <Btn variant="secondary" className="h-10 sm:h-9" onClick={() => void refresh()} loading={refreshing} disabled={!data}>
              {!refreshing && <RefreshCw size={14} strokeWidth={1.75} aria-hidden />} Actualizar
            </Btn>
          </div>
        }
      />
      <ErrorNote>{error}</ErrorNote>
      {!data ? (
        !error && <SummarySkeleton />
      ) : (
        <div className="space-y-3 sm:space-y-4">
          <Kpis data={data} />
          {data.counts.registered === 0 && data.by_day.length === 0 ? (
            <NoAttendees slug={event.slug} noQr={event.no_qr} base={base} />
          ) : (
            <>
              <div className="grid gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                <DaysChart data={data} />
                <HoursChart data={data} />
              </div>
              <Recent data={data} base={base} noQr={event.no_qr} />
            </>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * Terminó: finalizado a mano, o ya pasó el fin (o, sin fin, un día desde el inicio). Las fechas de una
 * acreditación vienen en hora de Argentina, sin zona.
 */
function accreditationEnded(e: { status: string; starts_at: string | null; ends_at: string | null }): boolean {
  if (e.status === 'finished') return true
  const ar = (s: string) => new Date(`${s.slice(0, 19)}-03:00`).getTime()
  if (e.ends_at) return ar(e.ends_at) < Date.now()
  return e.starts_at ? ar(e.starts_at) + 24 * 3600_000 < Date.now() : false
}

// ─── Números ─────────────────────────────────────────────────────────────────────────

function Kpis({ data }: { data: AccreditationSummary }) {
  const { registered, checked_in } = data.counts
  const pending = Math.max(0, registered - checked_in)
  const pct = registered ? checked_in / registered : 0
  const cap = data.capacity
  const fill = cap ? Math.min(1, registered / cap) : null
  const last7 = data.by_day.filter(d => d.day > shiftDay(data.today, -7)).reduce((n, d) => n + d.registered, 0)
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      <Tile
        label="Registrados"
        index={0}
        foot={
          cap
            ? fill! >= 1
              ? 'Cupo completo'
              : `Quedan ${fmt.format(Math.max(0, cap - registered))} de ${fmt.format(cap)} lugares`
            : 'Sin límite de cupo'
        }
      >
        <AnimatedCount value={registered} />
        {fill !== null && (
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-gray-100">
            <div
              className={cn('nb-bar h-full rounded-full', fill >= 1 ? 'bg-red-500' : fill >= 0.85 ? 'bg-amber-500' : 'bg-gray-900')}
              style={{ width: `${fill * 100}%` }}
            />
          </div>
        )}
      </Tile>
      <Tile
        label="Acreditados"
        index={1}
        foot={registered === 0 ? 'Todavía no hay registros' : pending === 0 ? 'Entraron todos' : `${fmt.format(pending)} sin acreditar`}
        ring={registered ? pct : undefined}
      >
        <AnimatedCount value={checked_in} delay={60} />
      </Tile>
      <Tile label="Últimos 7 días" index={2} className="col-span-2 min-h-0 sm:col-span-1 sm:min-h-[124px]" foot={last7 === 1 ? 'Registro nuevo' : 'Registros nuevos'}>
        <AnimatedCount value={last7} delay={120} />
      </Tile>
    </div>
  )
}

function shiftDay(iso: string, days: number) {
  const d = new Date(`${iso}T12:00:00`)
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

function Tile({
  label,
  index,
  foot,
  ring,
  className,
  children,
}: {
  label: string
  index: number
  foot: string
  ring?: number
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={cn(card, 'flex min-h-[124px] items-center gap-3 p-4', className)} style={{ animationDelay: `${index * 60}ms` }}>
      <div className="flex min-w-0 flex-1 flex-col self-stretch">
        <p className="text-[12px] text-gray-500">{label}</p>
        <div className="mt-1 text-[26px] font-medium tabular-nums tracking-tight text-gray-900">{children}</div>
        {/* En el celular el anillo no entra al lado del número: va como barra. */}
        {ring !== undefined && (
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-gray-100 sm:hidden">
            <div className="nb-bar h-full rounded-full" style={{ width: `${Math.min(1, ring) * 100}%`, background: GREEN }} />
          </div>
        )}
        <p className="mt-auto pt-3 text-[12px] leading-snug text-gray-500">
          {ring !== undefined && <span className="font-medium text-gray-900 sm:hidden">{Math.round(ring * 100)}% · </span>}
          {foot}
        </p>
      </div>
      {ring !== undefined && <Ring value={ring} />}
    </div>
  )
}

function Ring({ value }: { value: number }) {
  const size = 68
  const stroke = 7
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const len = Math.max(0, Math.min(1, value)) * c
  return (
    <span className="relative hidden shrink-0 sm:block">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="block -rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#F3F4F6" strokeWidth={stroke} />
        {len > 0 && (
          <circle
            className="nb-ring"
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={GREEN}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c - len}
            style={{ '--nb-c': `${c}px` } as CSSProperties}
          />
        )}
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[13px] font-medium tabular-nums text-gray-900">
        {Math.round(value * 100)}%
      </span>
    </span>
  )
}

// ─── Gráficos ────────────────────────────────────────────────────────────────────────

function Legend() {
  return (
    <div className="flex items-center gap-3 text-[12px] text-gray-500">
      <span className="inline-flex items-center gap-1.5">
        <span className="size-2 rounded-[3px]" style={{ background: INK }} aria-hidden /> Registros
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="size-2 rounded-[3px]" style={{ background: GREEN }} aria-hidden /> Ingresos
      </span>
    </div>
  )
}

function ChartCard({
  title,
  subtitle,
  right,
  index,
  children,
}: {
  title: string
  subtitle?: React.ReactNode
  right?: React.ReactNode
  index: number
  children: React.ReactNode
}) {
  return (
    <section className={cn(card, 'flex min-w-0 flex-col p-4 sm:p-5')} style={{ animationDelay: `${240 + index * 60}ms` }}>
      <header className="mb-4 flex flex-wrap items-start justify-between gap-2 sm:mb-5">
        <div>
          <h2 className="text-[14px] font-medium text-gray-900">{title}</h2>
          {subtitle && <p className="mt-0.5 text-[12px] text-gray-500">{subtitle}</p>}
        </div>
        {right}
      </header>
      {children}
    </section>
  )
}

/** Escala del eje: un tope "redondo" para que las guías caigan en números simples. */
function niceMax(n: number) {
  if (n <= 4) return 4
  const pow = 10 ** Math.floor(Math.log10(n))
  const step = [1, 2, 2.5, 5, 10].find(s => s * pow >= n / 4)! * pow
  return step * 4
}

type Col = { key: string; label: string; tip: string; values: number[] }

/** Columnas (una o dos series) con guías, eje y tooltip al pasar el mouse. */
function Columns({
  cols,
  colors,
  height = 176,
  labelEvery = 1,
  mobileMax = Infinity,
}: {
  cols: Col[]
  colors: string[]
  height?: number
  labelEvery?: number
  /** Cuántas columnas (las últimas) entran en un celular. */
  mobileMax?: number
}) {
  const [hover, setHover] = useState<number | null>(null)
  const hidden = (i: number) => i < cols.length - mobileMax && 'hidden sm:flex'
  const max = niceMax(Math.max(0, ...cols.flatMap(c => c.values)))
  const ticks = [0, 0.25, 0.5, 0.75, 1].map(t => Math.round(t * max))
  return (
    <div className="flex flex-1 flex-col">
      <div className="relative flex" style={{ height }}>
        <div
          className="flex w-8 shrink-0 flex-col-reverse justify-between pr-2 text-right text-[11px] tabular-nums text-gray-400"
          aria-hidden
        >
          {ticks.map(t => (
            <span key={t} className="-my-1.5 leading-3">
              {fmt.format(t)}
            </span>
          ))}
        </div>
        <div className="relative flex-1">
          {ticks.map(t => (
            <span
              key={t}
              className="absolute inset-x-0 border-t border-dashed border-gray-100"
              style={{ bottom: `${(t / max) * 100}%` }}
              aria-hidden
            />
          ))}
          <div className="absolute inset-0 flex items-end gap-[2px]" onMouseLeave={() => setHover(null)}>
            {cols.map((c, i) => (
              <div
                key={c.key}
                className={cn('relative flex h-full flex-1 items-end justify-center gap-[2px]', hidden(i))}
                onMouseEnter={() => setHover(i)}
                onClick={() => setHover(i)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                tabIndex={0}
                aria-label={`${c.tip}: ${c.values.map(v => fmt.format(v)).join(' y ')}`}
              >
                {hover === i && <span className="absolute inset-y-0 inset-x-[-1px] rounded-md bg-gray-100/70" aria-hidden />}
                {c.values.map((v, s) => (
                  <span
                    key={s}
                    className="nb-col relative w-full max-w-[18px] rounded-t-[4px]"
                    style={{
                      height: `${(v / max) * 100}%`,
                      minHeight: v ? 3 : 0,
                      background: colors[s],
                      animationDelay: `${Math.min(i, 30) * 12}ms`,
                      opacity: hover === null || hover === i ? 1 : 0.45,
                    }}
                  />
                ))}
                {hover === i && (
                  <span
                    role="tooltip"
                    className={cn(
                      'pointer-events-none absolute bottom-full z-10 mb-2 whitespace-nowrap rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-[12px] shadow-[0_8px_24px_-8px_rgba(16,24,40,0.25)]',
                      i < cols.length / 3 ? 'left-0' : i > (cols.length * 2) / 3 ? 'right-0' : 'left-1/2 -translate-x-1/2',
                    )}
                  >
                    <span className="block font-medium capitalize text-gray-900">{c.tip}</span>
                    {c.values.map((v, s) => (
                      <span key={s} className="mt-0.5 flex items-center gap-1.5 text-gray-600">
                        <span className="size-2 rounded-[3px]" style={{ background: colors[s] }} aria-hidden />
                        {colors.length > 1 ? (s === 0 ? 'Registros' : 'Ingresos') : 'Ingresos'}
                        <span className="ml-auto pl-3 font-medium tabular-nums text-gray-900">{fmt.format(v)}</span>
                      </span>
                    ))}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="ml-8 mt-2 flex gap-[2px] text-[11px] text-gray-400" aria-hidden>
        {cols.map((c, i) => (
          <span key={c.key} className={cn('flex min-w-0 flex-1 justify-center whitespace-nowrap', hidden(i))}>
            {(cols.length - 1 - i) % labelEvery === 0 ? c.label : ''}
          </span>
        ))}
      </div>
    </div>
  )
}

/** Días que entran en un celular sin que las barras queden finitas. */
const MOBILE_DAYS = 14

function DaysChart({ data }: { data: AccreditationSummary }) {
  // Desde el primer registro hasta hoy (o el último día con datos), con los días sin movimiento en cero.
  const cols = useMemo(() => {
    if (data.by_day.length === 0) return []
    const map = new Map(data.by_day.map(d => [d.day, d]))
    const first = data.by_day[0].day
    const lastData = data.by_day[data.by_day.length - 1].day
    const last = lastData > data.today ? lastData : data.today
    const start = shiftDay(last, -29) > first ? shiftDay(last, -29) : first
    const out: Col[] = []
    for (let d = start; d <= last; d = shiftDay(d, 1)) {
      const row = map.get(d)
      out.push({
        key: d,
        label: dayLabel(d),
        tip: `${dayLabel(d, { weekday: 'short', day: 'numeric', month: 'short' })}${d === data.today ? ' (hoy)' : ''}`,
        values: [row?.registered ?? 0, row?.checked_in ?? 0],
      })
    }
    return out
  }, [data])
  const every = cols.length > 20 ? 5 : cols.length > 10 ? 2 : 1
  return (
    <ChartCard
      title="Registros e ingresos por día"
      subtitle={
        cols.length > MOBILE_DAYS ? (
          <>
            Últimos <span className="sm:hidden">{MOBILE_DAYS}</span>
            <span className="hidden sm:inline">{cols.length}</span> días
          </>
        ) : cols.length === 1 ? (
          'Último día'
        ) : (
          `Últimos ${cols.length} días`
        )
      }
      right={<Legend />}
      index={0}
    >
      <Columns cols={cols} colors={[INK, GREEN]} labelEvery={every} mobileMax={MOBILE_DAYS} />
    </ChartCard>
  )
}

function HoursChart({ data }: { data: AccreditationSummary }) {
  const { day, counts } = data.hours
  // Solo las horas con movimiento y alrededores, para que las barras no queden finitas.
  const active = counts.map((n, h) => (n > 0 ? h : -1)).filter(h => h >= 0)
  const from = active.length ? Math.max(0, Math.min(...active) - 1) : 8
  const to = active.length ? Math.min(23, Math.max(...active) + 1) : 20
  const cols: Col[] = []
  for (let h = from; h <= to; h++)
    cols.push({
      key: String(h),
      label: `${h}`,
      tip: `${String(h).padStart(2, '0')}:00 a ${String(h + 1).padStart(2, '0')}:00`,
      values: [counts[h]],
    })
  const peak = active.length ? counts.indexOf(Math.max(...counts)) : null
  const subtitle = !day
    ? undefined
    : `${day === data.today ? 'Hoy' : dayLabel(day, { weekday: 'long', day: 'numeric', month: 'long' })}${peak !== null ? ` · pico a las ${String(peak).padStart(2, '0')}:00` : ''}`
  return (
    <ChartCard title="Ingresos por hora" subtitle={subtitle} index={1}>
      {active.length === 0 ? (
        <Empty icon={Clock} title="Sin ingresos todavía" text="Cuando acrediten a alguien, acá ves a qué hora entra más gente." />
      ) : (
        <Columns cols={cols} colors={[GREEN]} labelEvery={cols.length > 12 ? 3 : cols.length > 8 ? 2 : 1} />
      )}
    </ChartCard>
  )
}

// ─── Vacíos ──────────────────────────────────────────────────────────────────────────

const linkButton =
  'inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3.5 text-[13px] font-medium text-gray-700 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors hover:bg-gray-50 hover:text-gray-900 sm:h-9'

function Empty({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center rounded-xl bg-gray-50 px-5 py-8 text-center sm:py-10">
      <span className="flex size-10 items-center justify-center rounded-full bg-white text-gray-500 shadow-card">
        <Icon size={18} strokeWidth={1.75} aria-hidden />
      </span>
      <p className="mt-3 text-[14px] font-medium text-gray-900">{title}</p>
      <p className="mt-1 max-w-xs text-balance text-[13px] leading-snug text-gray-500">{text}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

/** Sin registros: en vez de gráficos vacíos, qué hacer para que empiecen a llegar. */
function NoAttendees({ slug, noQr, base }: { slug: string; noQr: boolean; base: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl(slug))
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      /* sin portapapeles */
    }
  }
  return (
    <section className={cn(card, 'flex flex-col items-center px-5 py-10 text-center sm:py-14')} style={{ animationDelay: '240ms' }}>
      <span className="flex size-12 items-center justify-center rounded-full bg-gray-100 text-gray-600">
        <UserPlus size={22} strokeWidth={1.75} aria-hidden />
      </span>
      <h2 className="mt-4 text-[17px] font-medium text-gray-900">Todavía no hay registrados</h2>
      <p className="mt-1.5 max-w-sm text-balance text-[13.5px] leading-relaxed text-gray-500">
        Compartí el link del formulario{noQr ? ' o importá tu lista desde un Excel' : ''}. Los registros y los ingresos van a aparecer acá.
      </p>
      <div className="mt-5 flex w-full max-w-xs flex-col gap-2 sm:w-auto sm:max-w-none sm:flex-row">
        <Btn className="h-11 sm:h-9" onClick={() => void copy()}>
          {copied ? <Check size={14} aria-hidden /> : <Copy size={14} strokeWidth={1.75} aria-hidden />}
          <span aria-live="polite">{copied ? 'Link copiado' : 'Copiar link del formulario'}</span>
        </Btn>
        {noQr ? (
          <Link href={`${base}/asistentes`} className={cn(linkButton, 'h-11')}>
            <FileSpreadsheet size={14} strokeWidth={1.75} aria-hidden /> Importar Excel
          </Link>
        ) : (
          <a href={publicUrl(slug)} target="_blank" rel="noreferrer" className={cn(linkButton, 'h-11')}>
            Ver formulario <ArrowUpRight size={13} aria-hidden />
          </a>
        )}
      </div>
    </section>
  )
}

// ─── Listas ──────────────────────────────────────────────────────────────────────────

function Recent({ data, base, noQr }: { data: AccreditationSummary; base: string; noQr: boolean }) {
  return (
    <ChartCard title="Últimos ingresos" index={2}>
      {data.recent.length === 0 ? (
        <Empty
          icon={UserCheck}
          title="Todavía no entró nadie"
          text="Las últimas personas acreditadas aparecen acá, con la hora de ingreso."
          action={
            <Link href={`${base}/escaner`} className={linkButton}>
              {noQr ? 'Abrir lista de asistencia' : 'Abrir escáner'}
            </Link>
          }
        />
      ) : (
        <ul className="-mx-2 divide-y divide-gray-100">
          {data.recent.map((r, i) => {
            const at = new Date(r.at)
            const day = r.at.slice(0, 10)
            return (
              <li
                key={`${r.at}-${i}`}
                className="nb-row flex items-center gap-3 px-2 py-2.5"
                style={{ animationDelay: `${300 + i * 40}ms` }}
              >
                <FaceAvatar seed={r.name} size={32} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium text-gray-900">{r.name}</span>
                  {r.organization && <span className="block truncate text-[12px] text-gray-500">{r.organization}</span>}
                </span>
                <span className="shrink-0 text-right text-[12px] tabular-nums text-gray-500">
                  {day === data.today ? 'Hoy' : dayLabel(day)}, {timeFmt.format(at)}
                </span>
              </li>
            )
          })}
        </ul>
      )}
      {data.recent.length > 0 && (
        <Link
          href={`${base}/asistentes`}
          className="mt-3 inline-flex min-h-10 sm:min-h-0 items-center gap-1 self-start text-[12.5px] font-medium text-gray-500 hover:text-gray-900"
        >
          Ver asistentes <ArrowUpRight size={13} aria-hidden />
        </Link>
      )}
    </ChartCard>
  )
}

