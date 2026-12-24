/*
 * Escena 3D del cierre del evento. Cada hora de la noche es una columna (alto = lo recaudado),
 * puestas en arco como la esfera de un reloj. Encima:
 *  - el contorno de cada columna es el evento anterior en la misma hora,
 *  - los puntos son los pedidos, flotando sobre la hora en que entraron,
 *  - el podio del centro son los tres productos más vendidos (con su foto encima, visible desde la toma cenital),
 *  - el aro del piso son las entradas que ingresaron sobre las vendidas,
 *  - el cilindro de la preventa es todo lo recaudado, lleno hasta donde llegó lo vendido antes de abrir.
 * En eventos de varias jornadas las columnas se agrupan por día, con un hueco entre jornadas.
 * Fuera de consumiciones (entradas, parking, acreditaciones) las columnas y los puntos son los ingresos por hora,
 * y el aro es el ingreso sobre lo vendido o registrado; un segundo aro, más afuera, es el parking de un evento
 * que además vende otra cosa.
 * Cada capítulo mueve la cámara y prende o apaga capas; nada es decorado sin dato atrás.
 *
 * Dos decisiones salen de la investigación sobre gráficos animados:
 *  - Para comparar alturas (capítulo Recaudado) las columnas se ponen en fila y la cámara va de frente con
 *    teleobjetivo: en perspectiva, lo lejano se ve más bajo y la comparación miente.
 *  - Una cosa a la vez (Heer y Robertson): primero se apaga lo que sobra, después se mueve la cámara y
 *    recién ahí aparece el dato nuevo.
 *
 * Se importa dinámicamente desde `EventRecap`, así three.js no pesa en el resto del panel.
 */
import gsap from 'gsap'

import { isMultiDay, peakIndex, weekdayOf } from './recapInsights'
import { hourCount, hourValue, measuresArrivals, primaryAttendance, recapVolume, secondaryAttendance } from './recapKind'
import type { EventRecapData, RecapChapterId } from './types'

type Three = typeof import('./three-recap')
type Vec = [number, number, number]

const BG = '#0a0a0f'
/** Radio del arco de columnas. */
const R = 10
const COL_W = 1.15
const COL_D = 1.15
const MAX_H = 6.2
/** Pasado este número cada punto representa más de un pedido. */
const MAX_DOTS = 4000

/** Capas de la escena: 0 apagada, 1 prendida. Se interpolan entre capítulos. */
type Layers = { ghost: number; spread: number; dots: number; peak: number; dim: number; podium: number; ring: number; line: number; presale: number; photos: number; ring2: number }
type Fx = Layers & { grow: number }

const LAYERS: Record<RecapChapterId, Layers> = {
  intro: { ghost: 0, spread: 0, dots: 0, peak: 0, dim: 0, podium: 0, ring: 0, line: 0, presale: 0, photos: 0, ring2: 0 },
  revenue: { ghost: 1, spread: 0, dots: 0, peak: 0, dim: 0, podium: 0, ring: 0, line: 1, presale: 0, photos: 0, ring2: 0 },
  presale: { ghost: 0, spread: 0, dots: 0, peak: 0, dim: 1, podium: 0, ring: 0, line: 0, presale: 1, photos: 0, ring2: 0 },
  orders: { ghost: 0, spread: 1, dots: 1, peak: 0, dim: 0, podium: 0, ring: 0, line: 0, presale: 0, photos: 0, ring2: 0 },
  peak: { ghost: 0, spread: 1, dots: 0.25, peak: 1, dim: 1, podium: 0, ring: 0, line: 0, presale: 0, photos: 0, ring2: 0 },
  products: { ghost: 0, spread: 1, dots: 0.15, peak: 0.35, dim: 0.4, podium: 1, ring: 0, line: 0, presale: 0, photos: 0, ring2: 0 },
  tickets: { ghost: 0, spread: 1, dots: 0.15, peak: 0.35, dim: 0.4, podium: 1, ring: 1, line: 0, presale: 0, photos: 1, ring2: 0 },
  parking: { ghost: 0, spread: 1, dots: 0.15, peak: 0.35, dim: 0.4, podium: 1, ring: 0.3, line: 0, presale: 0, photos: 1, ring2: 1 },
  tips: { ghost: 0, spread: 1, dots: 0.3, peak: 0.8, dim: 0.5, podium: 1, ring: 1, line: 0, presale: 0, photos: 0, ring2: 1 },
  final: { ghost: 0.55, spread: 1, dots: 0.5, peak: 0.6, dim: 0, podium: 1, ring: 1, line: 0, presale: 0, photos: 0, ring2: 1 },
}

export type RecapSceneOptions = {
  /** Color de acento (el de marca del organizador, ya legible sobre oscuro). */
  accent: string
  /** Contornos del evento anterior: solo si la comparación salió a favor. */
  showGhost: boolean
  /** Hover con mouse (solo escritorio): qué hora o producto quedó bajo el cursor, o null. */
  onHover?: (hit: RecapHover | null) => void
}

export type RecapHover = { kind: 'hour' | 'product' | 'presale'; index: number }

export type RecapScene = {
  go: (id: RecapChapterId) => void
  /** Dibuja un frame y devuelve el canvas: hay que copiarlo en el mismo tick (no se preserva el buffer). */
  capture: () => HTMLCanvasElement
  dispose: () => void
}

export async function createRecapScene(host: HTMLElement, data: EventRecapData, opts: RecapSceneOptions): Promise<RecapScene> {
  const [T] = await Promise.all([import('./three-recap') as Promise<Three>, document.fonts.ready])
  const font = getComputedStyle(host).fontFamily
  const ACCENT = opts.accent

  const small = window.matchMedia('(max-width: 900px)').matches
  const dpr = Math.min(window.devicePixelRatio, small ? 1.5 : 2)
  const renderer = new T.WebGLRenderer({ antialias: dpr < 2, powerPreference: 'default' })
  renderer.setPixelRatio(dpr)
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.1
  const canvas = renderer.domElement
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'

  const disposables: { dispose: () => void }[] = []
  const keep = <X extends { dispose: () => void }>(x: X) => { disposables.push(x); return x }

  const scene = new T.Scene()
  scene.background = new T.Color(BG)
  const fog = new T.Fog(BG, 24, 52)
  scene.fog = fog
  const camera = new T.PerspectiveCamera(36, 1, 0.1, 200)

  scene.add(new T.AmbientLight('#ffffff', 0.6))
  const key = new T.DirectionalLight('#ffffff', 2.4)
  key.position.set(7, 16, 12)
  scene.add(key)
  const rim = new T.DirectionalLight('#9fb4ff', 0.9)
  rim.position.set(-10, 7, -14)
  scene.add(rim)
  /* Relleno desde el centro del arco: ilumina las caras que miran a la cámara */
  const fill = new T.DirectionalLight('#dfe3ff', 0.9)
  fill.position.set(0, 4, 6)
  scene.add(fill)

  /* ── Texto en texturas (etiquetas del piso) ── */
  const label = (text: string, color: string, w = 256, h = 96, size = 46) => {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const ctx = c.getContext('2d')!
    ctx.font = `400 ${size}px ${font}`
    ctx.fillStyle = color
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, w / 2, h / 2)
    const tex = keep(new T.CanvasTexture(c))
    tex.colorSpace = T.SRGBColorSpace
    tex.anisotropy = 4
    return keep(new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }))
  }
  /** Plano acostado en el piso, con el texto leyéndose desde el centro hacia afuera. */
  const floorLabel = (mat: InstanceType<Three['MeshBasicMaterial']>, w: number, h: number) => {
    const m = new T.Mesh(keep(new T.PlaneGeometry(w, h)), mat)
    m.rotation.x = -Math.PI / 2
    m.position.y = 0.01
    return m
  }

  /* ── Piso y guías ── */
  const floor = new T.Mesh(keep(new T.CircleGeometry(90, 96)), keep(new T.MeshStandardMaterial({ color: '#0d0d13', roughness: 0.95 })))
  floor.rotation.x = -Math.PI / 2
  scene.add(floor)
  const guideMat = keep(new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.07, depthWrite: false }))
  for (const r of [R - 1.35, R + 1.35, 4.4]) {
    const g = new T.Mesh(keep(new T.RingGeometry(r - 0.02, r + 0.02, 180)), guideMat)
    g.rotation.x = -Math.PI / 2
    g.position.y = 0.004
    scene.add(g)
  }

  const upper = (t: string) => (t ? `${t[0].toUpperCase()}${t.slice(1)}` : t)

  /* ── Columnas por hora ── */
  const hours = data.hours
  const n = Math.max(1, hours.length)
  const peakIdx = peakIndex(data)
  /* Lo que mide cada columna: venta en consumiciones, ingresos en el resto (ver recapKind) */
  const val = (h: (typeof hours)[number]) => hourValue(data, h)
  const maxRev = Math.max(1, ...hours.map(h => Math.max(val(h), opts.showGhost ? (h.prevRevenue ?? 0) : 0)))
  const maxOrders = Math.max(1, ...hours.map(h => hourCount(data, h)))
  const multiDay = isMultiDay(data)
  /* Posición de cada hora en "ranuras": entre una jornada y la siguiente queda un hueco */
  const DAY_GAP = 1.2
  const slots: number[] = []
  hours.forEach((h, i) => slots.push(i === 0 ? 0 : slots[i - 1] + 1 + (multiDay && h.day !== hours[i - 1].day ? DAY_GAP : 0)))
  const lastSlot = Math.max(1, slots[slots.length - 1] ?? 0)
  /* Con muchas horas el arco se abre más (sin cerrarse delante de la cámara) */
  const span = T.MathUtils.degToRad(Math.min(multiDay ? 240 : 210, Math.max(60, lastSlot * 27 + 27)))
  const angleOf = (i: number) => (n === 1 ? 0 : -span / 2 + (span * slots[i]) / lastSlot)
  const heightOf = (v: number) => 0.18 + (v / maxRev) * MAX_H
  /* Fila para comparar: mismo plano, misma distancia a la cámara */
  const gap = n === 1 ? 0 : Math.min(1.75, Math.max(lastSlot < 12 ? 1.3 : 0, 15 / lastSlot))
  const lineZ = -2
  /* Columnas más finas si no entran: lo que limita es el hueco en el arco o en la fila */
  const arcStep = n === 1 ? 9 : (R * span) / lastSlot
  const colScale = Math.min(1, arcStep / 1.55, n === 1 ? 1 : gap / 1.5)
  const CW = COL_W * colScale
  const CD = COL_D * colScale

  const accent = new T.Color(ACCENT)
  const colTint = new T.Color('#3b3b48')
  const accentTint = colTint.clone().lerp(accent, 0.45)
  const colMat = keep(new T.MeshStandardMaterial({ color: colTint, roughness: 0.5, metalness: 0 }))
  const peakMat = keep(new T.MeshStandardMaterial({ color: colTint, roughness: 0.45, metalness: 0, emissive: accent, emissiveIntensity: 0 }))
  const capMat = keep(new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75 }))
  const peakCapMat = keep(new T.MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.9 }))
  const ghostMat = keep(new T.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }))
  const capGeo = keep(new T.PlaneGeometry(CW * 0.9, CD * 0.9))

  type Col = {
    group: InstanceType<Three['Group']>
    body: InstanceType<Three['Mesh']>
    mat: InstanceType<Three['MeshStandardMaterial']>
    cap: InstanceType<Three['Mesh']>
    h: number
    arc: Vec
    line: Vec
    angle: number
  }
  const cols: Col[] = hours.map((hour, i) => {
    const a = angleOf(i)
    const arc: Vec = [R * Math.sin(a), 0, -R * Math.cos(a)]
    const line: Vec = [(slots[i] - lastSlot / 2) * gap, 0, lineZ]
    const h = heightOf(val(hour))
    const group = new T.Group()
    group.position.set(...arc)
    group.rotation.y = -a
    scene.add(group)

    const geo = keep(new T.RoundedBoxGeometry(CW, h, CD, 3, 0.07 * colScale))
    geo.translate(0, h / 2, 0)
    /* Material propio para poder iluminar la columna en el hover sin tocar las demás */
    const mat = i === peakIdx ? peakMat : keep(colMat.clone())
    const body = new T.Mesh(geo, mat)
    body.userData.hit = { kind: 'hour', index: i } satisfies RecapHover
    body.scale.y = 0.001
    group.add(body)

    const cap = new T.Mesh(capGeo, i === peakIdx ? peakCapMat : capMat)
    cap.rotation.x = -Math.PI / 2
    group.add(cap)

    if (opts.showGhost && hour.prevRevenue != null && hour.prevRevenue > 0) {
      const hp = heightOf(hour.prevRevenue)
      const box = new T.BoxGeometry(CW * 1.06, hp, CD * 1.06)
      box.translate(0, hp / 2, 0)
      group.add(new T.LineSegments(keep(new T.EdgesGeometry(box)), ghostMat))
      box.dispose()
    }

    /* En varias jornadas, la primera hora de cada día lleva el día; con muchas horas, solo esas llevan etiqueta */
    const opensDay = multiDay && hour.day && (i === 0 || hour.day !== hours[i - 1].day)
    const crowded = multiDay && n > 14
    if (opensDay || !crowded) {
      const color = i === peakIdx ? ACCENT : opensDay ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.6)'
      const text = opensDay ? `${upper(weekdayOf(hour.day!, 'short'))} ${hour.start.slice(0, 2)} h` : `${hour.start.slice(0, 2)} h`
      const tag = opensDay ? floorLabel(label(text, color, 384, 96, 46), 3.3, 0.82) : floorLabel(label(text, color), 2.2, 0.82)
      tag.position.z = 1.9
      group.add(tag)
    }
    return { group, body, mat, cap, h, arc, line, angle: a }
  })

  /* ── Preventa: el cilindro entero es todo lo recaudado; lo lleno, lo vendido antes de abrir, un tramo por día ── */
  const PRE_H = MAX_H
  const PRE_R = 1.35
  /* Sin plata (acreditaciones) el cilindro son los registros en vez de lo recaudado */
  const byMoney = data.totalRevenue > 0
  const preBase = byMoney ? data.totalRevenue : recapVolume(data)
  const preDays = data.presale && preBase > 0 ? data.presale.days : []
  const preOutlineMat = keep(new T.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }))
  const preShellMat = keep(new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }))
  const preOutline = (() => {
    const g = new T.CylinderGeometry(PRE_R, PRE_R, PRE_H, 48, 1, true)
    g.translate(0, PRE_H / 2, 0)
    /* Con 10° de umbral, de un cilindro abierto quedan solo los dos círculos de los bordes */
    const lines = new T.LineSegments(keep(new T.EdgesGeometry(g, 10)), preOutlineMat)
    /* Y una piel apenas visible para que se lea el volumen entero */
    lines.add(new T.Mesh(keep(g), preShellMat))
    return lines
  })()
  if (preDays.length) scene.add(preOutline)
  let acc = 0
  /* Etiquetas sin pisarse: un día con tramo muy fino se queda sin etiqueta (el hover lo muestra igual) */
  let lastTagY = -Infinity
  const preSegs = preDays.map((day, i) => {
    const h = Math.max(0.06, ((byMoney ? day.revenue : day.orders) / preBase) * PRE_H)
    const y0 = acc
    acc += h
    /* Más cerca de la fecha, más color: el último día queda en el acento pleno */
    const t = preDays.length === 1 ? 1 : 0.12 + (0.88 * i) / (preDays.length - 1)
    const mat = keep(new T.MeshStandardMaterial({ color: colTint.clone().lerp(accent, t), roughness: 0.45, metalness: 0, emissive: accent, emissiveIntensity: 0.12 * t, transparent: true, opacity: 1 }))
    const geo = keep(new T.CylinderGeometry(PRE_R - 0.04, PRE_R - 0.04, Math.max(0.02, h - 0.05), 48))
    geo.translate(0, h / 2, 0)
    const mesh = new T.Mesh(geo, mat)
    mesh.userData.hit = { kind: 'presale', index: i } satisfies RecapHover
    mesh.position.y = y0
    mesh.scale.y = 0.001
    mesh.visible = false
    scene.add(mesh)
    /* Etiqueta del día, de pie a la derecha del tramo */
    const d = new Date(`${day.date}T12:00:00Z`)
    const tagMat = label(`${upper(weekdayOf(day.date, 'short'))} ${d.getUTCDate()}`, 'rgba(255,255,255,0.8)', 256, 64, 34)
    tagMat.opacity = 0
    const tag = new T.Mesh(keep(new T.PlaneGeometry(2.2, 0.55)), tagMat)
    const tagY = y0 + h / 2
    const isLast = i === preDays.length - 1
    if (tagY - lastTagY >= 0.5 || (isLast && tagY - lastTagY >= 0.25)) {
      tag.position.set(PRE_R + 1.35, Math.max(tagY, lastTagY + 0.5), 0)
      lastTagY = tag.position.y
      scene.add(tag)
    }
    return { mesh, mat, tag, y0, h, emissive: 0.12 * t }
  })
  const presaleGlow = new Float32Array(preSegs.length)

  const peakLight = new T.PointLight(ACCENT, 0, 9, 1.6)
  scene.add(peakLight)

  /* ── Pedidos como puntos sobre su hora (posición relativa a su columna, que se mueve) ── */
  const dotTotal = hours.reduce((acc, h) => acc + hourCount(data, h), 0)
  const perDot = Math.max(1, dotTotal / MAX_DOTS)
  const counts = hours.map(h => Math.round(hourCount(data, h) / perDot))
  const total = counts.reduce((a, b) => a + b, 0)
  const owner = new Uint16Array(total)
  const baseOff = new Float32Array(total * 2)
  const targetOff = new Float32Array(total * 3)
  const colors = new Float32Array(total * 3)
  const white = new T.Color('#ffffff')
  let k = 0
  counts.forEach((count, i) => {
    const cloud = 0.5 + (hourCount(data, hours[i]) / maxOrders) * 3.4
    const tint = i === peakIdx ? accent : white
    for (let j = 0; j < count; j++, k++) {
      owner[k] = i
      const r1 = Math.sqrt(Math.random()) * 0.32
      const t1 = Math.random() * Math.PI * 2
      baseOff.set([r1 * Math.cos(t1), r1 * Math.sin(t1)], k * 2)
      const r2 = Math.sqrt(Math.random()) * 0.72
      const t2 = Math.random() * Math.PI * 2
      /* Más denso abajo, como humo que sube */
      targetOff.set([r2 * Math.cos(t2), 0.35 + Math.pow(Math.random(), 1.6) * cloud, r2 * Math.sin(t2)], k * 3)
      colors.set([tint.r, tint.g, tint.b], k * 3)
    }
  })
  const dotGeo = keep(new T.BufferGeometry())
  const dotPos = new T.BufferAttribute(new Float32Array(total * 3), 3)
  dotGeo.setAttribute('position', dotPos)
  dotGeo.setAttribute('color', new T.BufferAttribute(colors, 3))
  const dotTex = (() => {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const ctx = c.getContext('2d')!
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(0.45, 'rgba(255,255,255,0.9)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 64, 64)
    return keep(new T.CanvasTexture(c))
  })()
  const dotMat = keep(new T.PointsMaterial({ size: 0.09, map: dotTex, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, sizeAttenuation: true }))
  const dots = new T.Points(dotGeo, dotMat)
  dots.frustumCulled = false
  scene.add(dots)

  /* ── Podio de productos ── */
  const loader = new T.TextureLoader()
  loader.setCrossOrigin('anonymous')
  let disposedScene = false
  const top = data.topProducts.slice(0, 3)
  const maxQty = Math.max(1, ...top.map(p => p.quantity))
  const podiumX = [0, -2.3, 2.3]
  const podMat = keep(new T.MeshStandardMaterial({ color: '#2d2d37', roughness: 0.5, metalness: 0 }))
  const podTopMat = keep(new T.MeshStandardMaterial({ color: accent.clone().multiplyScalar(0.75), roughness: 0.4, metalness: 0.1, emissive: accent, emissiveIntensity: 0.35 }))
  const podium = top.map((p, i) => {
    const h = 0.45 + (p.quantity / maxQty) * 2.7
    const geo = keep(new T.CylinderGeometry(0.88, 0.88, h, 64))
    geo.translate(0, h / 2, 0)
    const mat = i === 0 ? podTopMat : keep(podMat.clone())
    const mesh = new T.Mesh(geo, mat)
    mesh.userData.hit = { kind: 'product', index: i } satisfies RecapHover
    mesh.position.set(podiumX[i], 0, 0.9)
    mesh.scale.y = 0.001
    scene.add(mesh)
    /* La foto del producto, si está cargada, va sobre la tapa del cilindro (recortada al centro) */
    const photoMat = keep(new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }))
    if (p.imageUrl) {
      loader.load(p.imageUrl, tex => {
        if (disposedScene) { tex.dispose(); return }
        keep(tex)
        tex.colorSpace = T.SRGBColorSpace
        const img = tex.image as { width: number; height: number }
        const r = Math.min(img.width, img.height)
        tex.repeat.set(r / img.width, r / img.height)
        tex.offset.set((1 - tex.repeat.x) / 2, (1 - tex.repeat.y) / 2)
        photoMat.map = tex
        photoMat.needsUpdate = true
        const disc = new T.Mesh(keep(new T.CircleGeometry(0.76, 48)), photoMat)
        disc.rotation.x = -Math.PI / 2
        disc.position.y = h + 0.004
        disc.renderOrder = 2
        mesh.add(disc)
      })
    }
    const tag = floorLabel(label(String(i + 1), i === 0 ? ACCENT : 'rgba(255,255,255,0.55)', 128, 128, 72), 0.7, 0.7)
    tag.position.set(podiumX[i], 0.01, 2.35)
    tag.material.opacity = 0
    scene.add(tag)
    return { mesh, mat, tag, photoMat, emissive: i === 0 ? 0.35 : 0 }
  })

  /* ── Aros del piso: ingresaron sobre vendidas (o registradas); el segundo, más afuera, es el parking ── */
  const makeRing = (att: ReturnType<typeof primaryAttendance>, r: number, color: string, width: number) => {
    const ratio = att && att.sold > 0 ? Math.min(1, att.checkedIn / att.sold) : 0
    const bgMat = keep(new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }))
    const mat = keep(new T.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false }))
    const bg = new T.Mesh(keep(new T.RingGeometry(r - width * 0.75, r + width * 0.75, 220)), bgMat)
    bg.rotation.x = -Math.PI / 2
    bg.position.y = 0.006
    const mesh = new T.Mesh(new T.RingGeometry(r - width, r + width, 220, 1, Math.PI / 2, 0.0001), mat)
    mesh.rotation.x = -Math.PI / 2
    mesh.position.y = 0.008
    if (att) scene.add(bg, mesh)
    return { att, r, width, ratio, bgMat, mat, mesh, shown: -1 }
  }
  const rings = [
    makeRing(primaryAttendance(data), R + 2.6, ACCENT, 0.13),
    makeRing(secondaryAttendance(data), R + 3.6, '#ffffff', 0.09),
  ]

  /* ── Estado animable ── */
  const fx: Fx = { grow: 0, ...LAYERS.intro }
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 }
  const cam = { px: 0, py: 22, pz: 38, tx: 0, ty: 2, tz: -3, fov: 36, spin: 0, spinning: false }
  let aspect = 1

  const ease = (t: number) => 1 - Math.pow(1 - t, 3)
  const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
  const clamp01 = (t: number) => Math.min(1, Math.max(0, t))
  let lastDots = ''
  /* Hover: cuánto está iluminado cada objeto (se interpola para que entre y salga suave) */
  const hourGlow = new Float32Array(n)
  const productGlow = new Float32Array(podium.length)
  let hovered: RecapHover | null = null

  const apply = () => {
    const ln = easeInOut(clamp01(fx.line))
    cols.forEach((c, i) => {
      c.group.position.set(
        c.arc[0] + (c.line[0] - c.arc[0]) * ln,
        0,
        c.arc[2] + (c.line[2] - c.arc[2]) * ln,
      )
      c.group.rotation.y = -c.angle * (1 - ln)
      /* Crecen en orden, como pasa la noche */
      const s = ease(clamp01((fx.grow - (n === 1 ? 0 : (i / (n - 1)) * 0.6)) / 0.4))
      c.body.scale.y = Math.max(0.001, s)
      c.cap.position.y = c.h * s + 0.003
      c.cap.visible = s > 0.01
    })
    cols.forEach((c, i) => {
      const target = hovered?.kind === 'hour' && hovered.index === i ? 1 : 0
      hourGlow[i] += (target - hourGlow[i]) * 0.18
      const g = hourGlow[i]
      c.body.scale.x = c.body.scale.z = 1 + 0.06 * g
      if (c.mat !== peakMat) {
        c.mat.emissive.copy(white)
        c.mat.emissiveIntensity = 0.16 * g
      }
    })
    podium.forEach((p, i) => {
      const target = hovered?.kind === 'product' && hovered.index === i ? 1 : 0
      productGlow[i] += (target - productGlow[i]) * 0.18
      const g = productGlow[i]
      if (i > 0) p.mat.emissive.copy(white)
      p.mat.emissiveIntensity = p.emissive + (i === 0 ? 0.3 : 0.14) * g
      p.mesh.scale.x = p.mesh.scale.z = 1 + 0.05 * g
    })
    preSegs.forEach((p, i) => {
      const target = hovered?.kind === 'presale' && hovered.index === i ? 1 : 0
      presaleGlow[i] += (target - presaleGlow[i]) * 0.18
      p.mat.emissiveIntensity = p.emissive + 0.35 * presaleGlow[i]
      p.mesh.scale.x = p.mesh.scale.z = 1 + 0.05 * presaleGlow[i]
    })
    ghostMat.opacity = 0.7 * fx.ghost
    capMat.opacity = 0.75 - 0.5 * fx.dim
    const peakHover = hourGlow[peakIdx] ?? 0
    peakMat.emissiveIntensity = 0.55 * fx.peak + 0.3 * peakHover
    peakMat.color.copy(colTint).lerp(accentTint, fx.peak)
    peakLight.intensity = 26 * fx.peak
    const pc = cols[peakIdx]
    if (pc) {
      const gp = pc.group.position
      peakLight.position.set(gp.x * (0.82 + 0.18 * ln), pc.h * 0.7, gp.z * (0.82 + 0.18 * ln) + 1.8 * ln)
    }

    dotMat.opacity = 0.85 * fx.dots
    const sig = `${fx.spread.toFixed(4)}|${fx.grow.toFixed(4)}|${ln.toFixed(4)}`
    if (sig !== lastDots && fx.dots > 0.001) {
      lastDots = sig
      const arr = dotPos.array as Float32Array
      const sp = ease(clamp01(fx.spread))
      for (let j = 0; j < total; j++) {
        const c = cols[owner[j]]
        const gp = c.group.position
        const bx = baseOff[j * 2]
        const bz = baseOff[j * 2 + 1]
        arr[j * 3] = gp.x + bx + (targetOff[j * 3] - bx) * sp
        arr[j * 3 + 1] = c.h + targetOff[j * 3 + 1] * sp
        arr[j * 3 + 2] = gp.z + bz + (targetOff[j * 3 + 2] - bz) * sp
      }
      dotPos.needsUpdate = true
    }

    podium.forEach((p, i) => {
      const s = ease(clamp01((fx.podium - i * 0.15) / 0.7))
      p.mesh.scale.y = Math.max(0.001, s)
      p.mesh.visible = s > 0.005
      p.tag.material.opacity = s
      /* Las fotos solo en Entradas: es la toma cenital, la única desde la que se ven de frente */
      p.photoMat.opacity = clamp01((s - 0.6) / 0.4) * clamp01(fx.photos)
    })

    preOutlineMat.opacity = 0.45 * clamp01(fx.presale * 2)
    preShellMat.opacity = 0.05 * clamp01(fx.presale * 2)
    preSegs.forEach((p, i) => {
      /* Se llena de abajo hacia arriba, día por día */
      const s = ease(clamp01((fx.presale - (preSegs.length === 1 ? 0 : (i / (preSegs.length - 1)) * 0.5)) / 0.5))
      p.mesh.scale.y = Math.max(0.001, s)
      p.mesh.visible = s > 0.005
      p.mat.opacity = clamp01(s * 3)
      p.tag.material.opacity = clamp01((s - 0.5) * 2)
      p.tag.visible = s > 0.5
    })

    rings.forEach((rg, i) => {
      if (!rg.att) return
      const v = i === 0 ? fx.ring : fx.ring2
      rg.bgMat.opacity = 0.08 * clamp01(v * 3)
      rg.mat.opacity = (i === 0 ? 0.95 : 0.8) * clamp01(v * 3)
      const shown = Math.round(ease(clamp01(v)) * rg.ratio * 400) / 400
      if (shown !== rg.shown) {
        rg.shown = shown
        rg.mesh.geometry.dispose()
        rg.mesh.geometry = new T.RingGeometry(rg.r - rg.width, rg.r + rg.width, 220, 1, Math.PI / 2, Math.max(0.0001, shown * Math.PI * 2))
      }
    })
  }

  /* ── Cámara ── */
  type Pose = { p: Vec; t: Vec; fov?: number }
  const poseFor = (id: RecapChapterId): Pose => {
    switch (id) {
      case 'intro': return { p: [0, 12.5, 24], t: [0, 2, -3.5] }
      /* De frente y con teleobjetivo: la fila se ve sin distorsión de perspectiva */
      case 'revenue': {
        /* Con muchas horas la fila es más larga: la cámara se aleja lo justo para que entre entera */
        const k = Math.max(1, (lastSlot * gap) / 12.5)
        return { p: [0, 2.7 + 4.8 * k, lineZ + 42 * k], t: [0, 2.7, lineZ], fov: 19 }
      }
      /* De frente al cilindro del centro; el arco queda atrás, apagado */
      case 'presale': return { p: [0, 4.6, 15], t: [0, PRE_H * 0.45, 0] }
      case 'orders': return { p: [-17, 12, 15], t: [0, 3.4, -5] }
      case 'peak': {
        const c = cols[peakIdx]
        if (!c) return poseFor('intro')
        const len = Math.hypot(c.arc[0], c.arc[2]) || 1
        const u = [c.arc[0] / len, c.arc[2] / len]
        const side = [-u[1], u[0]]
        return {
          p: [c.arc[0] - u[0] * 13 + side[0] * 4.5, c.h * 0.5 + 3, c.arc[2] - u[1] * 13 + side[1] * 4.5],
          t: [c.arc[0], c.h * 0.5, c.arc[2]],
        }
      }
      case 'products': return { p: [0, 6.5, 15], t: [0, 1.8, -1] }
      case 'tickets': return { p: [0, 31, 12], t: [0, 0, -1.5] }
      case 'parking': return { p: [0, 34, 12], t: [0, 0, -1.5] }
      case 'tips': return { p: [11, 10, 20], t: [0, 2.6, -4] }
      case 'final': return { p: [0, 14, 26], t: [0, 2, -3.5] }
    }
  }

  let timeline: gsap.core.Timeline | null = null
  const go = (id: RecapChapterId) => {
    const pose = poseFor(id)
    const target: Layers = { ...LAYERS[id], ghost: opts.showGhost ? LAYERS[id].ghost : 0 }
    /* Con ingresos, el capítulo de los puntos ya es el del aro: se cuentan las personas y se ve qué parte vino */
    if (measuresArrivals(data) && id === 'orders') target.ring = 1
    timeline?.kill()
    gsap.killTweensOf(cam)
    /* Una cosa a la vez: se apaga lo que sobra, se mueve la cámara y después aparece lo nuevo */
    const down: Partial<Layers> = {}
    const up: Partial<Layers> = {}
    for (const key of Object.keys(target) as (keyof Layers)[]) {
      if (target[key] < fx[key]) down[key] = target[key]
      else if (target[key] > fx[key]) up[key] = target[key]
    }
    const hasDown = Object.keys(down).length > 0
    const camAt = hasDown ? 0.45 : 0
    const camDur = fx.grow === 0 ? 2.6 : 1.5
    timeline = gsap.timeline()
    if (hasDown) timeline.to(fx, { ...down, duration: down.line != null ? 0.9 : 0.6, ease: 'power2.inOut' }, 0)
    timeline.to(
      cam,
      { px: pose.p[0], py: pose.p[1], pz: pose.p[2], tx: pose.t[0], ty: pose.t[1], tz: pose.t[2], fov: pose.fov ?? 36, duration: camDur, ease: 'power3.inOut' },
      camAt,
    )
    if (Object.keys(up).length > 0) {
      timeline.to(fx, { ...up, duration: up.line != null ? 1.1 : 1, ease: 'power2.out' }, camAt + camDur * 0.75)
    }
    cam.spinning = id === 'final'
    if (!cam.spinning) gsap.to(cam, { spin: 0, duration: 1.5, ease: 'power3.inOut' })
    if (fx.grow < 1) gsap.to(fx, { grow: 1, duration: 2.8, delay: 0.3, ease: 'power1.inOut' })
  }

  const fit = () => {
    const w = host.clientWidth || 1
    const h = host.clientHeight || 1
    renderer.setSize(w, h, false)
    aspect = w / h
    camera.aspect = aspect
    /* El texto va a la izquierda en pantallas anchas y abajo en las angostas: la escena se corre al lado libre */
    if (aspect > 1.15) camera.setViewOffset(w, h, -w * 0.2, 0, w, h)
    else camera.setViewOffset(w, h, 0, h * 0.24, w, h)
  }

  const origin = new T.Vector3()
  const eye = new T.Vector3()
  const tick = (time: number, delta: number) => {
    pointer.x += (pointer.tx - pointer.x) * 0.05
    pointer.y += (pointer.ty - pointer.y) * 0.05
    if (cam.spinning) cam.spin += (delta / 1000) * 0.06
    /* Más lejos en pantallas angostas para que entre todo el arco */
    const far = aspect < 1 ? 1.55 + (1 - aspect) * 1.8 : 1
    /* Con teleobjetivo el vaivén y el mouse se amplifican: se atenúan en proporción */
    const calm = cam.fov / 36
    const yaw = cam.spin + (Math.sin(time * 0.22) * 0.05 + pointer.x * 0.09) * calm
    origin.set(cam.tx, cam.ty, cam.tz)
    const dx = (cam.px - cam.tx) * far
    const dz = (cam.pz - cam.tz) * far
    eye.set(
      cam.tx + dx * Math.cos(yaw) - dz * Math.sin(yaw),
      cam.ty + (cam.py - cam.ty) * far - pointer.y * 0.9 * calm,
      cam.tz + dx * Math.sin(yaw) + dz * Math.cos(yaw),
    )
    camera.position.copy(eye)
    camera.lookAt(origin)
    if (camera.fov !== cam.fov) {
      camera.fov = cam.fov
      camera.updateProjectionMatrix()
    }
    /* La niebla acompaña a la cámara: lo que mira siempre queda nítido */
    const dist = eye.distanceTo(origin)
    fog.near = dist + 6
    fog.far = dist + 36
    if (pointerDirty) {
      pointerDirty = false
      updateHover()
    }
    apply()
    renderer.render(scene, camera)
  }

  /* ── Hover con mouse: rayo desde el cursor contra las columnas y el podio visibles ── */
  const raycaster = new T.Raycaster()
  const ndc = new T.Vector2()
  let pointerInside = false
  let pointerDirty = false
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches && !!opts.onHover
  const updateHover = () => {
    let hit: RecapHover | null = null
    if (pointerInside) {
      raycaster.setFromCamera(ndc, camera)
      const targets = [
        ...cols.filter(c => c.body.scale.y > 0.2).map(c => c.body),
        ...(fx.podium > 0.6 ? podium.map(p => p.mesh) : []),
        ...(fx.presale > 0.6 ? preSegs.map(p => p.mesh) : []),
      ]
      const first = raycaster.intersectObjects(targets, false)[0]
      hit = (first?.object.userData.hit as RecapHover | undefined) ?? null
    }
    if (hit?.kind !== hovered?.kind || hit?.index !== hovered?.index) {
      hovered = hit
      opts.onHover?.(hit)
    }
  }
  const onHoverMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    const rect = canvas.getBoundingClientRect()
    /* Encima de un botón o del texto no hay hover de la escena */
    const top = document.elementFromPoint(e.clientX, e.clientY)
    pointerInside = !!top && !top.closest('button,a,[data-menu],.recap-text')
    ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
    pointerDirty = true
  }
  const onHoverLeave = () => {
    pointerInside = false
    pointerDirty = true
  }

  const onPointer = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    pointer.tx = (e.clientX / window.innerWidth) * 2 - 1
    pointer.ty = (e.clientY / window.innerHeight) * 2 - 1
  }

  host.appendChild(canvas)
  const ro = new ResizeObserver(fit)
  ro.observe(host)
  fit()
  apply()
  await renderer.compileAsync(scene, camera)
  window.addEventListener('pointermove', onPointer)
  if (canHover) {
    window.addEventListener('pointermove', onHoverMove)
    document.addEventListener('pointerleave', onHoverLeave)
  }
  gsap.ticker.add(tick)

  return {
    go,
    capture: () => {
      renderer.render(scene, camera)
      return canvas
    },
    dispose: () => {
      gsap.ticker.remove(tick)
      timeline?.kill()
      gsap.killTweensOf([cam, fx])
      disposedScene = true
      window.removeEventListener('pointermove', onPointer)
      window.removeEventListener('pointermove', onHoverMove)
      document.removeEventListener('pointerleave', onHoverLeave)
      ro.disconnect()
      rings.forEach(rg => rg.mesh.geometry.dispose())
      disposables.forEach(d => d.dispose())
      renderer.dispose()
      canvas.remove()
    },
  }
}
