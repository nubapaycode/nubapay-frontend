'use client'

import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, Share2, Smartphone, Square, X } from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { cn } from '@/lib/utils'

import { capitalize, dayLabel, dayRange, fmtInt, fmtMoney, pct, weekdayDate } from './recapFormat'
import {
  endOf,
  eventDays,
  hourRange,
  hoursBeaten,
  isMultiDay,
  isRecapEligible,
  MIN_ORDERS_FOR_RECAP,
  nextTimeTips,
  nightPersona,
  nightTotal,
  peakIndex,
  peakShiftHours,
  presaleShare,
  readableAccent,
  recapChapters,
  revenueDelta,
  secondsPerOrderAtPeak,
  showComparison,
  showDelivered,
  showPresale,
} from './recapInsights'
import { hourCount, hourValue, kindOf, measuresArrivals, primaryAttendance, recapVolume, secondaryAttendance, vocab } from './recapKind'
import type { RecapHover, RecapScene } from './recapScene'
import type { ShareFormat } from './recapShare'
import type { EventRecapData, RecapChapterId } from './types'

const CHAPTER_MS: Record<RecapChapterId, number> = {
  intro: 5600,
  revenue: 7000,
  presale: 7000,
  orders: 6500,
  peak: 6500,
  products: 6500,
  tickets: 6000,
  parking: 6000,
  tips: 9000,
  final: 0,
}

/** Nombre de cada capítulo (en el menú de compartir y en los accesos del final): depende del tipo de evento. */
function chapterLabel(id: RecapChapterId, data: EventRecapData): string {
  const v = vocab(data)
  switch (id) {
    case 'intro': return isMultiDay(data) || measuresArrivals(data) ? 'El evento' : 'La noche'
    case 'revenue': return 'Recaudado'
    case 'presale': return v.presaleLabel
    case 'orders': return measuresArrivals(data) ? v.arrived : 'Pedidos'
    case 'peak': return 'Hora pico'
    case 'products': return v.rankingLabel
    case 'tickets': return 'Entradas'
    case 'parking': return 'Parking'
    case 'tips': return 'Para la próxima'
    case 'final': return 'Resumen'
  }
}

function canRender3D() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  try {
    const c = document.createElement('canvas')
    const gl = (c.getContext('webgl2', { failIfMajorPerformanceCaveat: true }) ??
      c.getContext('webgl', { failIfMajorPerformanceCaveat: true })) as WebGLRenderingContext | null
    if (!gl) return false
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : ''
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name)
  } catch {
    return false
  }
}

/** Número que cuenta desde cero cuando aparece. */
function CountUp({ value, format, ms = 1600 }: { value: number; format: (n: number) => string; ms?: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = format(value); return }
    let raf = 0
    const t0 = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / ms)
      el.textContent = format(Math.round(value * (1 - Math.pow(1 - t, 4))))
      if (t < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [value, format, ms])
  return <span ref={ref}>{format(0)}</span>
}

/**
 * Cierre del evento a pantalla completa. `backHref`: adónde vuelve la X de arriba (en el panel, al resumen del
 * evento); sin él no hay X (la vista previa).
 */
export function EventRecap({ data, accent: brandAccent, backHref }: { data: EventRecapData; accent?: string | null; backHref?: string }) {
  const accent = useMemo(() => readableAccent(brandAccent), [brandAccent])
  if (!isRecapEligible(data)) return <NotEnoughData data={data} accent={accent} backHref={backHref} />
  return <RecapPlayer data={data} accent={accent} backHref={backHref} />
}

function CloseLink({ href }: { href: string }) {
  return (
    <Link
      href={href}
      aria-label="Cerrar el cierre"
      className="grid size-10 place-items-center rounded-full bg-white/10 text-white/80 backdrop-blur transition hover:bg-white/15"
    >
      <X className="size-4" />
    </Link>
  )
}

function RecapPlayer({ data, accent, backHref }: { data: EventRecapData; accent: string; backHref?: string }) {
  const chapters = useMemo(() => recapChapters(data), [data])
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [mode, setMode] = useState<'loading' | '3d' | '2d'>('loading')
  const [sharing, setSharing] = useState<ShareFormat | null>(null)
  const [hover, setHover] = useState<RecapHover | null>(null)
  const hostRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<RecapScene | null>(null)
  const chapter = chapters[index]
  const last = index === chapters.length - 1

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    let disposed = false
    /* Sin 3D (menos movimiento o sin GPU) el catch pasa a la versión plana sin bajar three.js */
    Promise.resolve()
      .then(() => {
        if (!canRender3D()) throw new Error('sin 3D')
        return import('./recapScene')
      })
      .then(({ createRecapScene }) => createRecapScene(host, data, { accent, showGhost: showComparison(data), onHover: setHover }))
      .then(scene => {
        if (disposed) { scene.dispose(); return }
        sceneRef.current = scene
        setMode('3d')
      })
      .catch(() => { if (!disposed) setMode('2d') })
    return () => {
      disposed = true
      sceneRef.current?.dispose()
      sceneRef.current = null
    }
  }, [data, accent])

  useEffect(() => {
    if (mode === '3d') sceneRef.current?.go(chapter)
  }, [chapter, mode])

  const next = useCallback(() => setIndex(i => Math.min(chapters.length - 1, i + 1)), [chapters.length])
  const prev = useCallback(() => setIndex(i => Math.max(0, i - 1)), [])
  const jump = useCallback((id: RecapChapterId) => { setIndex(chapters.indexOf(id)); setPaused(true) }, [chapters])
  const replay = useCallback(() => { setIndex(0); setPaused(false) }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') next()
      else if (e.key === 'ArrowLeft') prev()
      else if (e.key === 'Escape') setMenuOpen(false)
      else if (e.key === ' ') { e.preventDefault(); setPaused(p => !p) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [next, prev])

  const onStageClick = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button,a,[data-menu]')) return
    if (menuOpen) { setMenuOpen(false); return }
    if (last) return
    if (e.clientX < window.innerWidth * 0.3) prev()
    else next()
  }

  const share = async (format: ShareFormat) => {
    setSharing(format)
    try {
      const { composeShareImage, shareOrDownload } = await import('./recapShare')
      const file = await composeShareImage(data, chapter, format, accent)
      await shareOrDownload(file, `Cierre de ${data.event.name}`)
    } finally {
      setSharing(null)
      setMenuOpen(false)
    }
  }

  /* Mientras se mira algo con el mouse, la historia espera */
  const running = mode !== 'loading' && !paused && !menuOpen && !hover

  return (
    <div
      className="fixed inset-0 z-50 overflow-hidden bg-[#0a0a0f] text-white select-none"
      style={{ ['--accent' as string]: accent }}
      onClick={onStageClick}
    >
      <RecapStyles />

      <div ref={hostRef} className={cn('absolute inset-0', hover && 'cursor-default')} />
      {mode === '2d' && <FlatNight data={data} chapter={chapter} accent={accent} />}

      {/* Legibilidad del texto sobre la escena */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0a0a0f] via-[#0a0a0f]/60 via-30% to-transparent to-52% lg:bg-gradient-to-r lg:via-[#0a0a0f]/40 lg:via-50% lg:to-55%" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#0a0a0f]/80 to-transparent" />

      {/* Progreso */}
      <div className="absolute inset-x-0 top-0 flex gap-1.5 px-5 pt-5 lg:px-10 lg:pt-7">
        {chapters.map((id, i) => (
          <div key={id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/15">
            {i < index && <div className="h-full w-full bg-white/80" />}
            {i === index && (
              <div
                key={`${id}-${index}`}
                className="h-full w-full origin-left bg-white"
                style={
                  last
                    ? undefined
                    : { animation: `recap-fill ${CHAPTER_MS[id]}ms linear both`, animationPlayState: running ? 'running' : 'paused' }
                }
                onAnimationEnd={next}
              />
            )}
          </div>
        ))}
      </div>

      <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-3 px-5 pt-10 lg:px-10 lg:pt-12">
        <div className="flex min-w-0 items-center gap-3 text-sm leading-tight">
          {data.event.coverUrl && (
            // eslint-disable-next-line @next/next/no-img-element -- portada chica que también se dibuja en el canvas
            <img src={data.event.coverUrl} alt="" className="size-9 shrink-0 rounded-lg object-cover" />
          )}
          <div className="min-w-0">
            <div className="truncate text-white/90">{data.event.name}</div>
            <div className="text-white/45">Cierre del evento</div>
          </div>
        </div>
        <div className="relative flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => setMenuOpen(o => !o)}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-white/10 px-4 text-sm text-white/85 backdrop-blur transition hover:bg-white/15"
            aria-expanded={menuOpen}
            aria-haspopup="menu"
          >
            <Share2 className="size-4" />
            Compartir
          </button>
          {!last && (
            <button
              type="button"
              onClick={() => setPaused(p => !p)}
              className="grid size-10 place-items-center rounded-full bg-white/10 text-white/80 backdrop-blur transition hover:bg-white/15"
              aria-label={paused ? 'Seguir' : 'Pausar'}
            >
              {paused ? <Play className="size-4" /> : <Pause className="size-4" />}
            </button>
          )}
          {backHref && <CloseLink href={backHref} />}
          {menuOpen && (
            <div
              data-menu
              role="menu"
              className="absolute right-0 top-12 z-10 w-64 rounded-2xl border border-white/10 bg-[#15151c]/95 p-1.5 shadow-2xl backdrop-blur"
              style={{ animation: 'recap-pop 0.18s ease-out both' }}
            >
              <div className="px-3 pb-1.5 pt-2 text-xs text-white/45">Tarjeta de «{chapterLabel(chapter, data)}»</div>
              {([
                ['story', 'Historia', '9:16, para Instagram o WhatsApp', Smartphone],
                ['square', 'Cuadrada', '1:1, para el feed', Square],
              ] as const).map(([format, title, sub, Icon]) => (
                <button
                  key={format}
                  type="button"
                  role="menuitem"
                  disabled={sharing != null}
                  onClick={() => void share(format)}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-white/8 disabled:opacity-60"
                >
                  <Icon className="size-4 text-white/60" />
                  <span>
                    <span className="block text-sm text-white/90">{sharing === format ? 'Generando' : title}</span>
                    <span className="block text-xs text-white/45">{sub}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {mode === 'loading' && (
        <div className="absolute inset-0 grid place-items-center text-sm text-white/45">
          <span className="animate-pulse">Armando la noche</span>
        </div>
      )}

      {/* Texto del capítulo */}
      {mode !== 'loading' && (
        <div className="recap-text absolute inset-x-0 bottom-0 px-5 pb-24 lg:inset-y-0 lg:left-0 lg:right-auto lg:flex lg:w-[46%] lg:max-w-[620px] lg:flex-col lg:justify-center lg:px-14 lg:pb-0">
          <ChapterText key={chapter} id={chapter} data={data} chapters={chapters} onReplay={replay} onJump={jump} />
        </div>
      )}

      {hover && <HoverCard hit={hover} data={data} />}

      {/* Navegación */}
      {mode !== 'loading' && !last && (
        <div className="absolute bottom-6 right-5 flex gap-2 lg:bottom-10 lg:right-10">
          <button
            type="button"
            onClick={prev}
            disabled={index === 0}
            className="grid size-11 place-items-center rounded-full bg-white/10 text-white/80 backdrop-blur transition hover:bg-white/15 disabled:opacity-30"
            aria-label="Anterior"
          >
            <ChevronLeft className="size-5" />
          </button>
          <button
            type="button"
            onClick={next}
            className="grid size-11 place-items-center rounded-full bg-white text-[#0a0a0f] transition hover:bg-white/90"
            aria-label="Siguiente"
          >
            <ChevronRight className="size-5" />
          </button>
        </div>
      )}
    </div>
  )
}

function RecapStyles() {
  return (
    <style>{`
      @keyframes recap-fill { from { transform: scaleX(0) } to { transform: scaleX(1) } }
      @keyframes recap-in { from { opacity: 0; transform: translateY(14px) } to { opacity: 1; transform: none } }
      @keyframes recap-pop { from { opacity: 0; transform: translateY(-4px) scale(0.98) } to { opacity: 1; transform: none } }
      /* El texto entra después de que la cámara llega (una cosa a la vez) */
      .recap-in > * { animation: recap-in 0.7s cubic-bezier(0.2, 0.7, 0.2, 1) both; animation-delay: calc(var(--d, 0) * 110ms + 650ms) }
      @media (prefers-reduced-motion: reduce) { .recap-in > * { animation: none } }
    `}</style>
  )
}

const d = (n: number) => ({ ['--d' as string]: n })

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <div className="mb-3 text-sm text-white/50">{children}</div>
}

function Big({ children, className }: { children: React.ReactNode; className?: string }) {
  /* El interlineado va al final: tailwind-merge lo descarta si `className` cambia el tamaño del texto */
  return <div className={cn('text-[52px] font-medium tracking-[-0.03em] tabular-nums lg:text-[76px]', className, 'leading-[1.04]')}>{children}</div>
}

function Accent({ children }: { children: React.ReactNode }) {
  return <span className="text-[var(--accent)]">{children}</span>
}

function Legend({ children, swatch }: { children: React.ReactNode; swatch: 'outline' | 'dot' | 'accent' | 'ring' | 'ringWhite' }) {
  return (
    <div className="mt-6 flex items-center gap-2.5 text-sm text-white/45" style={d(3)}>
      {swatch === 'outline' && <span className="size-3 shrink-0 rounded-[3px] border border-white/60" />}
      {swatch === 'dot' && <span className="size-1.5 shrink-0 rounded-full bg-white/80" />}
      {swatch === 'accent' && <span className="size-3 shrink-0 rounded-[3px] bg-[var(--accent)]" />}
      {swatch === 'ring' && <span className="size-3 shrink-0 rounded-full border-2 border-[var(--accent)]" />}
      {swatch === 'ringWhite' && <span className="size-3 shrink-0 rounded-full border-2 border-white/80" />}
      <span>{children}</span>
    </div>
  )
}

function ChapterText({
  id,
  data,
  chapters,
  onReplay,
  onJump,
}: {
  id: RecapChapterId
  data: EventRecapData
  chapters: RecapChapterId[]
  onReplay: () => void
  onJump: (id: RecapChapterId) => void
}) {
  const peak = data.hours[peakIndex(data)]
  const avg = data.orderCount ? data.totalRevenue / data.orderCount : 0
  const star = data.topProducts[0]
  const first = data.hours[0]
  const lastHour = data.hours[data.hours.length - 1]
  const persona = nightPersona(data)
  const multi = isMultiDay(data)
  const days = eventDays(data)
  const night = nightTotal(data)
  const arrivals = measuresArrivals(data)
  const kind = kindOf(data)
  const v = vocab(data)
  const att = primaryAttendance(data)

  switch (id) {
    case 'intro':
      return (
        <div className="recap-in">
          <Eyebrow>{multi || kind === 'accreditation' ? 'Así fue el evento' : 'Así fue la noche'}</Eyebrow>
          <Big className="text-[44px] lg:text-[68px]">{data.event.name}</Big>
          <p className="mt-5 text-base text-white/70" style={d(1)}>
            {multi ? dayRange(days[0], days[days.length - 1]) : weekdayDate(data.event.startsAt)}
            {data.event.venue ? ` · ${data.event.venue}` : ''}
          </p>
          {first && lastHour && (
            <p className="mt-1 text-base text-white/45" style={d(1)}>
              {multi
                ? `${days.length} jornadas, ${data.hours.length} horas con las puertas abiertas`
                : `De ${first.start} a ${endOf(lastHour.start)}, ${data.hours.length} horas`}
            </p>
          )}
          <div className="mt-6 max-w-md" style={d(2)}>
            <span className="inline-flex h-7 items-center rounded-full border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-3 text-sm text-[var(--accent)]">
              Cierre del evento
            </span>
            {persona && <p className="mt-2 text-sm text-white/55">{persona.description}</p>}
          </div>
          <Legend swatch="accent">
            Cada columna es una hora{multi ? ', agrupadas por jornada' : ''}; el alto,{' '}
            {kind === 'parking' ? 'cuántos vehículos entraron' : arrivals ? 'cuánta gente entró' : 'lo que se vendió'}.
          </Legend>
        </div>
      )
    case 'revenue': {
      const c = data.comparison
      const delta = revenueDelta(data)
      const hb = hoursBeaten(data)
      const compare = showComparison(data) && c && delta != null
      return (
        <div className="recap-in">
          <Eyebrow>Recaudado</Eyebrow>
          <Big><CountUp value={data.totalRevenue} format={fmtMoney} /></Big>
          {compare && (
            <p className="mt-5 text-base text-white/70" style={d(1)}>
              <Accent>+{pct(delta)}</Accent> que {c.eventName}
              {hb && hb.won * 2 >= hb.of && <span className="text-white/45">, mejor en {hb.won} de {hb.of} horas</span>}
            </p>
          )}
          {compare ? (
            <Legend swatch="outline">Las columnas en fila, con el contorno de {c.eventName} en la misma hora.</Legend>
          ) : (
            <Legend swatch="accent">Las columnas en fila, para comparar las horas entre sí.</Legend>
          )}
        </div>
      )
    }
    case 'presale': {
      const p = data.presale
      if (!p) return null
      const money = data.totalRevenue > 0
      const bestDay = p.days.reduce((a, b) => ((money ? b.revenue > a.revenue : b.orders > a.orders) ? b : a), p.days[0])
      const noun = kind === 'tickets' ? 'entradas' : kind === 'parking' ? 'reservas' : kind === 'accreditation' ? 'registros' : 'pedidos de preventa'
      const verb = kind === 'accreditation' ? 'se registró' : kind === 'parking' ? 'se reservó' : 'vendió'
      return (
        <div className="recap-in">
          <Eyebrow>{kind === 'tickets' ? 'Venta de entradas' : kind === 'parking' ? 'Reservas de parking' : kind === 'accreditation' ? 'Registros' : 'Antes de abrir las puertas'}</Eyebrow>
          <Big>{money ? <CountUp value={arrivals ? data.totalRevenue : p.revenue} format={fmtMoney} /> : <CountUp value={recapVolume(data)} format={fmtInt} />}</Big>
          <p className="mt-5 text-base text-white/70" style={d(1)}>
            {arrivals ? (
              <>
                <Accent>El {pct(presaleShare(data))} {money ? 'se vendió' : 'se anotó'} antes de abrir</Accent>
                <span className="text-white/45">, {fmtInt(p.orders)} {noun}</span>
              </>
            ) : (
              <>
                <Accent>El {pct(presaleShare(data))} de lo recaudado</Accent>
                <span className="text-white/45">, en {fmtInt(p.orders)} {noun}</span>
              </>
            )}
          </p>
          <p className="mt-1 text-base text-white/45" style={d(2)}>
            {p.days.length === 1
              ? `Todo el ${dayLabel(p.days[0].date)}`
              : `Desde el ${dayLabel(p.days[0].date)}; el día que más ${verb} fue el ${dayLabel(bestDay.date)}`}
          </p>
          <Legend swatch="accent">
            {money
              ? `El cilindro entero es todo lo recaudado; lo lleno, ${arrivals ? 'lo vendido antes de abrir' : 'la preventa'}, un tramo por día.`
              : 'El cilindro entero son todos los registrados; lo lleno, los que se anotaron antes de abrir, un tramo por día.'}
          </Legend>
        </div>
      )
    }
    case 'orders':
      if (arrivals && att) {
        return (
          <div className="recap-in">
            <Eyebrow>{v.arrived}</Eyebrow>
            <Big><CountUp value={att.checkedIn} format={fmtInt} /></Big>
            <p className="mt-5 text-base text-white/70" style={d(1)}>
              De {fmtInt(att.sold)} {v.sold}
              {att.checkedIn / att.sold >= 0.8 && <span className="text-white/45"> · <Accent>{pct(att.checkedIn / att.sold)}</Accent></span>}
            </p>
            {att.capacity != null && att.capacity > 0 && att.sold / att.capacity >= 0.5 && (
              <p className="mt-1 text-base text-white/45" style={d(2)}>
                {kind === 'accreditation' ? 'Se registró' : kind === 'parking' ? 'Se reservó' : 'Se vendió'} el {pct(att.sold / att.capacity)}{' '}
                {kind === 'parking' ? 'de los lugares' : 'del cupo'}
              </p>
            )}
            <Legend swatch="dot">
              {att.checkedIn > 4000 ? `Los puntos son los ${v.units}` : `Cada punto es un ${v.unit}`}, arriba de la hora en que entró; el aro, qué parte vino.
            </Legend>
          </div>
        )
      }
      return (
        <div className="recap-in">
          <Eyebrow>Pedidos</Eyebrow>
          <Big><CountUp value={data.orderCount} format={fmtInt} /></Big>
          <dl className="mt-6 grid max-w-sm grid-cols-2 gap-x-6 gap-y-1 text-base" style={d(1)}>
            <dt className="text-white/45">Gasto por pedido</dt>
            <dt className="text-white/45">{showDelivered(data) ? 'Entregados' : ''}</dt>
            <dd className="text-white/85 tabular-nums">{fmtMoney(avg)}</dd>
            <dd className="text-white/85 tabular-nums">
              {showDelivered(data) && (
                <>
                  {fmtInt(data.deliveredOrders)} <span className="text-white/45">{pct(data.deliveredOrders / data.orderCount)}</span>
                </>
              )}
            </dd>
          </dl>
          <Legend swatch="dot">
            {data.orderCount > 4000 ? 'Los puntos son los pedidos' : 'Cada punto es un pedido'}, arriba de la hora en que entró
            {showPresale(data) ? '. Los de preventa no están: tienen su capítulo' : ''}.
          </Legend>
        </div>
      )
    case 'peak': {
      const spo = secondsPerOrderAtPeak(data)
      const shift = peakShiftHours(data)
      const pv = peak ? hourValue(data, peak) : 0
      return (
        <div className="recap-in">
          <Eyebrow>{v.peakLabel}</Eyebrow>
          <Big>{peak ? `${peak.start} a ${endOf(peak.start)}` : ''}</Big>
          {multi && peak?.day && (
            <p className="mt-2 text-xl text-white/80" style={d(1)}>{capitalize(dayLabel(peak.day))}</p>
          )}
          {peak && (
            <p className="mt-5 text-base text-white/70" style={d(1)}>
              {arrivals ? `Entraron ${fmtInt(pv)} ${v.units}` : `${fmtMoney(peak.revenue)} en ${fmtInt(peak.orders)} pedidos`}
              <span className="text-white/45">
                {night ? `, el ${pct(pv / night)} ${arrivals ? 'de los ingresos' : multi ? 'del evento' : 'de la noche'}` : ''}
              </span>
            </p>
          )}
          {spo && (
            <p className="mt-1 text-base text-white/70" style={d(2)}>
              Entró <Accent>{arrivals ? `un${kind === 'parking' ? '' : 'a'} ${v.unit}` : 'un pedido'} cada {spo} segundos</Accent>
            </p>
          )}
          {shift != null && shift !== 0 && data.comparison && (
            <p className="mt-1 text-base text-white/45" style={d(2)}>
              {Math.abs(shift) === 1 ? 'Una hora' : `${Math.abs(shift)} horas`} {shift > 0 ? 'más tarde' : 'antes'} que en {data.comparison.eventName}
            </p>
          )}
        </div>
      )
    }
    case 'products': {
      const totalQty = data.topProducts.reduce((a, p) => a + p.quantity, 0)
      return (
        <div className="recap-in">
          <Eyebrow>{v.rankingEyebrow}</Eyebrow>
          {star?.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element -- foto cargada por el organizador, de cualquier origen
            <img src={star.imageUrl} alt="" className="mb-5 size-20 rounded-2xl object-cover ring-1 ring-white/10 lg:size-24" />
          )}
          <Big className="text-[44px] lg:text-[64px]">{star?.name}</Big>
          {star && (
            <p className="mt-5 text-base text-white/70" style={d(1)}>
              {fmtInt(star.quantity)} {v.rankingQty}
              {star.revenue > 0 ? ` · ${fmtMoney(star.revenue)}` : totalQty > 0 && arrivals ? ` · el ${pct(star.quantity / (recapVolume(data) || totalQty))} del total` : ''}
            </p>
          )}
          <ol className="mt-6 space-y-1.5 text-base" style={d(2)}>
            {data.topProducts.slice(1, 3).map((p, i) => (
              <li key={p.name} className="flex items-center gap-3 text-white/60">
                <span className="w-4 text-white/35 tabular-nums">{i + 2}</span>
                {p.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- foto cargada por el organizador
                  <img src={p.imageUrl} alt="" className="size-7 rounded-md object-cover" />
                ) : kind === 'catalog' ? (
                  <span className="size-7 rounded-md bg-white/8" />
                ) : null}
                <span className="flex-1">{p.name}</span>
                <span className="tabular-nums text-white/45">{fmtInt(p.quantity)}</span>
              </li>
            ))}
          </ol>
        </div>
      )
    }
    case 'tickets': {
      const t = att!
      return (
        <div className="recap-in">
          <Eyebrow>Entradas</Eyebrow>
          <Big><CountUp value={(t.checkedIn / t.sold) * 100} format={n => `${Math.round(n)}%`} /></Big>
          <p className="mt-5 text-base text-white/70" style={d(1)}>
            Ingresaron {fmtInt(t.checkedIn)} de {fmtInt(t.sold)} entradas vendidas
          </p>
          {t.capacity != null && t.capacity > 0 && (
            <p className="mt-1 text-base text-white/45" style={d(2)}>
              Se vendió el {pct(t.sold / t.capacity)} del cupo
            </p>
          )}
          <Legend swatch="ring">El aro del piso es el ingreso.</Legend>
        </div>
      )
    }
    case 'parking': {
      const pk = secondaryAttendance(data)!
      return (
        <div className="recap-in">
          <Eyebrow>Parking</Eyebrow>
          <Big><CountUp value={(pk.checkedIn / pk.sold) * 100} format={n => `${Math.round(n)}%`} /></Big>
          <p className="mt-5 text-base text-white/70" style={d(1)}>
            Llegaron {fmtInt(pk.checkedIn)} de {fmtInt(pk.sold)} vehículos con reserva
          </p>
          {pk.capacity != null && pk.capacity > 0 && (
            <p className="mt-1 text-base text-white/45" style={d(2)}>
              Se reservó el {pct(pk.sold / pk.capacity)} de los lugares
            </p>
          )}
          <Legend swatch="ringWhite">El aro de afuera es el parking.</Legend>
        </div>
      )
    }
    case 'tips': {
      const tips = nextTimeTips(data)
      return (
        <div className="recap-in">
          <Eyebrow>Para la próxima</Eyebrow>
          <Big className="text-[32px] lg:text-[56px]">
            {tips.length === 1 ? 'Una cosa que sale de ' : `${tips.length === 2 ? 'Dos' : 'Tres'} cosas que salen de `}
            {multi || kind === 'accreditation' || kind === 'parking' ? 'este evento' : 'esta noche'}
          </Big>
          <ol className="mt-7 max-w-lg space-y-4" style={d(1)}>
            {tips.map((tip, i) => (
              <li key={tip} className="flex gap-4 text-base leading-snug text-white/80" style={{ animation: `recap-in 0.7s ${800 + i * 140}ms cubic-bezier(0.2,0.7,0.2,1) both` }}>
                <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-[var(--accent)] text-xs font-medium text-[#0a0a0f] tabular-nums">
                  {i + 1}
                </span>
                <span>{tip}</span>
              </li>
            ))}
          </ol>
        </div>
      )
    }
    case 'final':
      return (
        <div className="recap-in">
          <Eyebrow>Así cerró {data.event.name}</Eyebrow>
          <dl className="grid grid-cols-2 gap-x-8 gap-y-6">
            {finalStats(data).map(({ k, v }, i) => (
              <div key={k} style={{ animation: `recap-in 0.7s ${650 + i * 90}ms cubic-bezier(0.2,0.7,0.2,1) both` }}>
                <dt className="text-sm text-white/45">{k}</dt>
                <dd className="mt-1 text-2xl font-medium tracking-[-0.02em] tabular-nums lg:text-3xl">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="-mx-5 mt-7 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none] lg:mx-0 lg:mt-8 lg:flex-wrap lg:overflow-visible lg:px-0" style={d(5)}>
            {chapters.filter(c => c !== 'final').map(c => (
              <button
                key={c}
                type="button"
                onClick={() => onJump(c)}
                className="h-8 shrink-0 rounded-full border border-white/12 px-3 text-sm text-white/65 transition hover:border-white/25 hover:text-white"
              >
                {chapterLabel(c, data)}
              </button>
            ))}
          </div>
          <div className="mt-6" style={d(6)}>
            <button
              type="button"
              onClick={onReplay}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-[var(--accent)] px-5 text-[15px] font-medium text-[#0a0a0f] transition hover:brightness-95"
            >
              <RotateCcw className="size-4" />
              Ver de nuevo
            </button>
          </div>
        </div>
      )
  }
}

/** Las cuatro cifras del final, según el tipo de evento. */
function finalStats(data: EventRecapData): { k: string; v: string }[] {
  const peak = data.hours[peakIndex(data)]
  const when = peak ? (isMultiDay(data) && peak.day ? `${capitalize(dayLabel(peak.day, 'short'))} ${peak.start}` : `${peak.start} a ${endOf(peak.start)}`) : '-'
  const star = data.topProducts[0]?.name ?? '-'
  const att = primaryAttendance(data)
  const came = att ? `${fmtInt(att.checkedIn)} · ${pct(att.checkedIn / att.sold)}` : '-'
  switch (kindOf(data)) {
    case 'catalog':
      return [
        { k: 'Recaudado', v: fmtMoney(data.totalRevenue) },
        { k: 'Pedidos', v: fmtInt(data.orderCount) },
        { k: 'Hora pico', v: when },
        { k: 'Producto estrella', v: star },
      ]
    case 'tickets':
      return [
        { k: 'Recaudado', v: fmtMoney(data.totalRevenue) },
        { k: 'Entradas vendidas', v: fmtInt(att?.sold ?? 0) },
        { k: 'Ingresaron', v: came },
        { k: 'Hora de más ingresos', v: when },
      ]
    case 'parking':
      return [
        { k: 'Recaudado', v: fmtMoney(data.totalRevenue) },
        { k: 'Reservas', v: fmtInt(att?.sold ?? 0) },
        { k: 'Llegaron', v: came },
        { k: 'Hora de más ingresos', v: when },
      ]
    case 'accreditation':
      return [
        { k: 'Registrados', v: fmtInt(att?.sold ?? 0) },
        { k: 'Asistieron', v: came },
        { k: 'Hora de más ingresos', v: when },
        { k: 'Más acreditados', v: star },
      ]
  }
}

/** Última posición del mouse: el detalle del hover aparece ahí aunque el cursor ya esté quieto. */
const lastPointer = { x: -1, y: -1 }
if (typeof window !== 'undefined') {
  window.addEventListener('pointermove', e => { lastPointer.x = e.clientX; lastPointer.y = e.clientY }, { passive: true })
}

/** Detalle de lo que está bajo el mouse: sigue al cursor sin re-renderizar en cada movimiento. */
function HoverCard({ hit, data }: { hit: RecapHover; data: EventRecapData }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const move = (e: { clientX: number; clientY: number }) => {
      const w = el.offsetWidth
      const h = el.offsetHeight
      const x = Math.min(window.innerWidth - w - 12, e.clientX + 18)
      const y = Math.min(window.innerHeight - h - 12, Math.max(12, e.clientY - h / 2))
      el.style.transform = `translate(${x}px, ${y}px)`
      el.style.opacity = '1'
    }
    if (lastPointer.x >= 0) move({ clientX: lastPointer.x, clientY: lastPointer.y })
    window.addEventListener('pointermove', move)
    return () => window.removeEventListener('pointermove', move)
  }, [])

  let body: React.ReactNode = null
  if (hit.kind === 'hour') {
    const hour = data.hours[hit.index]
    if (!hour) return null
    const isPeak = hit.index === peakIndex(data)
    const night = nightTotal(data)
    const arrivals = measuresArrivals(data)
    const share = night ? hourValue(data, hour) / night : 0
    body = (
      <>
        <div className="flex items-center justify-between gap-4 text-xs text-white/50">
          <span>{hourRange(data, hour)}</span>
          {isPeak && <span className="text-[var(--accent)]">Hora pico</span>}
        </div>
        <div className="mt-1.5 text-xl font-medium tracking-[-0.02em] tabular-nums">
          {arrivals ? `${fmtInt(hourCount(data, hour))} ${vocab(data).units}` : fmtMoney(hour.revenue)}
        </div>
        <dl className="mt-2.5 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-[13px]">
          {arrivals ? (
            hour.revenue > 0 && (
              <>
                <dt className="text-white/45">Venta en puerta</dt>
                <dd className="text-right tabular-nums text-white/80">{fmtMoney(hour.revenue)}</dd>
              </>
            )
          ) : (
            <>
              <dt className="text-white/45">Pedidos</dt>
              <dd className="text-right tabular-nums text-white/80">{fmtInt(hour.orders)}</dd>
            </>
          )}
          <dt className="text-white/45">{arrivals ? 'De los ingresos' : isMultiDay(data) ? 'Del evento' : 'De la noche'}</dt>
          <dd className="text-right tabular-nums text-white/80">{pct(share)}</dd>
          {showComparison(data) && hour.prevRevenue != null && data.comparison && (
            <>
              <dt className="text-white/45">{data.comparison.eventName}</dt>
              <dd className="text-right tabular-nums text-white/80">{fmtMoney(hour.prevRevenue)}</dd>
            </>
          )}
        </dl>
      </>
    )
  } else if (hit.kind === 'presale') {
    const day = data.presale?.days[hit.index]
    if (!day) return null
    body = (
      <>
        <div className="flex items-center justify-between gap-4 text-xs text-white/50">
          <span>{capitalize(dayLabel(day.date))}</span>
          <span>{vocab(data).presaleLabel}</span>
        </div>
        {data.totalRevenue > 0 ? (
          <>
            <div className="mt-1.5 text-xl font-medium tracking-[-0.02em] tabular-nums">{fmtMoney(day.revenue)}</div>
            <dl className="mt-2.5 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-[13px]">
              <dt className="text-white/45">{kindOf(data) === 'tickets' ? 'Entradas' : kindOf(data) === 'parking' ? 'Reservas' : 'Pedidos'}</dt>
              <dd className="text-right tabular-nums text-white/80">{fmtInt(day.orders)}</dd>
              <dt className="text-white/45">De lo recaudado</dt>
              <dd className="text-right tabular-nums text-white/80">{pct(day.revenue / data.totalRevenue)}</dd>
            </dl>
          </>
        ) : (
          <>
            <div className="mt-1.5 text-xl font-medium tracking-[-0.02em] tabular-nums">{fmtInt(day.orders)} registros</div>
            <dl className="mt-2.5 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-[13px]">
              <dt className="text-white/45">De los registrados</dt>
              <dd className="text-right tabular-nums text-white/80">{pct(recapVolume(data) ? day.orders / recapVolume(data) : 0)}</dd>
            </dl>
          </>
        )}
      </>
    )
  } else {
    const p = data.topProducts[hit.index]
    if (!p) return null
    body = (
      <div className="flex gap-3">
        {p.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- foto cargada por el organizador
          <img src={p.imageUrl} alt="" className="size-16 shrink-0 rounded-xl object-cover" />
        )}
        <div className="min-w-0">
          <div className="text-xs text-white/50">{hit.index === 0 ? vocab(data).rankingEyebrow : `Puesto ${hit.index + 1}`}</div>
          <div className="mt-0.5 truncate text-base font-medium">{p.name}</div>
          <div className="mt-1.5 text-[13px] text-white/70 tabular-nums">
            {fmtInt(p.quantity)} {vocab(data).rankingQty}
            {p.revenue > 0 ? ` · ${fmtMoney(p.revenue)}` : ''}
          </div>
          {data.totalRevenue > 0 && p.revenue > 0 ? (
            <div className="text-[13px] text-white/45 tabular-nums">{pct(p.revenue / data.totalRevenue)} de lo recaudado</div>
          ) : recapVolume(data) > 0 ? (
            <div className="text-[13px] text-white/45 tabular-nums">{pct(p.quantity / recapVolume(data))} del total</div>
          ) : null}
        </div>
      </div>
    )
  }

  return (
    <div
      ref={ref}
      role="status"
      className="pointer-events-none fixed left-0 top-0 z-20 w-64 rounded-2xl border border-white/10 bg-[#15151c]/90 p-3.5 opacity-0 shadow-2xl backdrop-blur transition-opacity duration-150"
    >
      {body}
    </div>
  )
}

/** Sin 3D (menos movimiento o sin aceleración): las mismas columnas, planas y quietas. */
function FlatNight({ data, chapter, accent }: { data: EventRecapData; chapter: RecapChapterId; accent: string }) {
  const ghost = showComparison(data) && (chapter === 'revenue' || chapter === 'final')
  const max = Math.max(1, ...data.hours.map(h => Math.max(hourValue(data, h), ghost ? (h.prevRevenue ?? 0) : 0)))
  const pk = peakIndex(data)
  return (
    <div className="absolute inset-x-0 top-[18%] bottom-[46%] flex items-end justify-center gap-[1.2%] px-[8%] lg:top-[22%] lg:bottom-[22%] lg:left-[46%] lg:px-[6%]">
      {data.hours.map((h, i) => (
        <div
          key={`${h.day ?? ''}-${h.start}`}
          className={cn('relative flex h-full flex-1 flex-col justify-end', i > 0 && h.day !== data.hours[i - 1].day && 'ml-[1.5%]')}
        >
          {ghost && h.prevRevenue != null && (
            <div className="absolute inset-x-[-4%] bottom-6 rounded-[3px] border border-white/35" style={{ height: `calc((100% - 24px) * ${h.prevRevenue / max})` }} />
          )}
          <div
            className="rounded-t-[4px]"
            style={{
              height: `calc((100% - 24px) * ${hourValue(data, h) / max})`,
              background: i === pk && chapter !== 'intro' ? accent : '#2a2a33',
              borderTop: `2px solid ${i === pk ? accent : 'rgba(255,255,255,0.7)'}`,
            }}
          />
          <div className="mt-2 h-4 whitespace-nowrap text-center text-xs tabular-nums" style={{ color: i === pk ? accent : 'rgba(255,255,255,0.45)' }}>
            {data.hours.length > 12 ? (i === 0 || h.day !== data.hours[i - 1].day) && h.day ? capitalize(dayLabel(h.day, 'short')) : '' : `${h.start.slice(0, 2)} h`}
          </div>
        </div>
      ))}
    </div>
  )
}

/** Eventos con muy pocos pedidos: sin cierre animado, que con esos números no dice nada. */
function NotEnoughData({ data, accent, backHref }: { data: EventRecapData; accent: string; backHref?: string }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[#0a0a0f] px-6 text-white">
      {backHref && (
        <div className="absolute right-5 top-10 lg:right-10 lg:top-12">
          <CloseLink href={backHref} />
        </div>
      )}
      <div className="max-w-sm text-center">
        <div className="text-sm text-white/45">{data.event.name}</div>
        <h1 className="mt-3 text-2xl font-medium tracking-[-0.02em]">Este evento no tiene cierre</h1>
        <p className="mt-3 text-base text-white/60">
          El cierre se arma con {MIN_ORDERS_FOR_RECAP} {measuresArrivals(data) ? vocab(data).sold : 'pedidos'} o más, y este evento
          tuvo {fmtInt(recapVolume(data))}. Los números siguen en el resumen del evento.
        </p>
        <div className="mx-auto mt-6 h-[3px] w-16 rounded-full" style={{ background: accent }} />
      </div>
    </div>
  )
}
