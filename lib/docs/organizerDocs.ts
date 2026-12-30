import { PICKUP_POINTS_ENABLED } from '@/lib/features'
/**
 * Contenido de la documentación del panel del organizador (`/documentacion`).
 *
 * Las capturas viven en `public/documentacion/` y salen del panel real con los datos de `mocks/`
 * (modo mock, ventana de 1470 × 746). Cada paso puede marcar un punto de la captura (`spot`, en % del
 * ancho y alto de la imagen) para señalar dónde se toca.
 */

export type DocGroupKey =
  | 'inicio'
  | 'operacion'
  | 'parking'
  | 'catalogo'
  | 'clientes'
  | 'cobros'
  | 'ajustes'
  | 'comprador'

/** Mismo orden y nombres que la barra lateral del panel. */
export const DOC_GROUPS: { key: DocGroupKey; label: string }[] = [
  { key: 'inicio', label: 'Primeros pasos' },
  { key: 'operacion', label: 'Operación' },
  { key: 'parking', label: 'Parking' },
  { key: 'catalogo', label: 'Catálogo' },
  { key: 'clientes', label: 'Clientes' },
  { key: 'cobros', label: 'Cobros' },
  { key: 'ajustes', label: 'Configuración' },
  { key: 'comprador', label: 'Tu comprador' },
]

export type DocImage = {
  src: string
  alt: string
  width: number
  height: number
  /** Captura de celular: se muestra angosta y centrada. */
  phone?: boolean
}

export type DocStep = {
  title: string
  body: string
  /** Captura del paso. Si ningún paso del artículo la tiene, se muestra como lista de pasos. */
  image?: DocImage
  /** Punto a señalar sobre la captura, en porcentaje (0–100). */
  spot?: { x: number; y: number }
}

/** Paso con captura: lo que necesita el recorrido interactivo. */
export type DocImageStep = DocStep & { image: DocImage }

/** Un artículo es ilustrado cuando todos sus pasos traen captura. */
export function isIllustrated(steps: DocStep[]): steps is DocImageStep[] {
  return steps.length > 0 && steps.every(s => s.image !== undefined)
}

export type DocArticle<G extends string = DocGroupKey> = {
  slug: string
  group: G
  title: string
  /** Una línea: qué resuelve la herramienta. */
  summary: string
  /** Segmento de la herramienta dentro del panel del evento (sin barra inicial). */
  toolPath?: string
  /** Dónde encontrarla en el menú. */
  location?: string
  /** Quién puede usarla. */
  access?: string
  steps: DocStep[]
  /** Lo que conviene saber antes de usarla. */
  notes?: string[]
  tips?: string[]
  /** Otros artículos relacionados (slugs). */
  related?: string[]
}

const W = 1470
const H = 746

function shot(name: string, alt: string): DocImage {
  return { src: `/documentacion/${name}.jpg`, alt, width: W, height: H }
}

/** Capturas del escáner: solo la tarjeta, recortada de la pantalla completa. */
function scan(name: string, alt: string): DocImage {
  return { src: `/documentacion/${name}.jpg`, alt, width: 720, height: 560 }
}

const img = {
  eventos: shot('eventos', 'Mis eventos en una tabla, con portada, fecha, lugar, recaudado y pedidos'),
  buscador: shot('buscador', 'Buscador rápido abierto con la lista de herramientas'),
  dashboard: shot('dashboard', 'Dashboard con lo recaudado, las cifras principales y el gráfico por hora'),
  dashboardPaneles: shot('dashboard-paneles', 'Torta de métodos de pago, ritmo en vivo, más vendidos y estado de los pedidos'),
  dashboardPeriodo: shot('dashboard-periodo', 'Selector de período del dashboard con el calendario abierto'),
  pedidos: shot('pedidos', 'Lista de pedidos con las tarjetas de resumen y los filtros'),
  pedidosDetalle: shot('pedidos-detalle', 'Panel lateral con el detalle de un pedido'),
  pedidosSeleccion: shot('pedidos-seleccion', 'Tres pedidos seleccionados con la barra de acciones'),
  arrepentimientos: shot('arrepentimientos', 'Solicitudes de arrepentimiento pendientes'),
  arrepentimientosDetalle: shot('arrepentimientos-detalle', 'Panel de una solicitud con los datos para el reembolso'),
  escaner: shot('escaner', 'Escáner listo para activar la cámara'),
  escanerCamara: scan('escaner-camara', 'Escáner con la cámara activa'),
  escanerElegir: scan('escaner-elegir', 'Escáner preguntando qué se entrega ahora'),
  escanerVerificado: scan('escaner-verificado', 'Pedido verificado en el escáner'),
  parking: shot('parking', 'Tipos de vehículo con su ocupación, precio y venta'),
  parkingReservas: shot('parking-reservas', 'Reservas de estacionamiento con patente, titular e ingreso'),
  parkingConfig: shot('parking-configuracion', 'Link de venta del parking con su QR y el mapa del estacionamiento'),
  catalogo: shot('catalogo', 'Catálogo con la lista de productos'),
  catalogoNuevo: shot('catalogo-nuevo', 'Menú Nuevo con las opciones Producto y Combo'),
  catalogoEditar: shot('catalogo-editar', 'Panel para editar un producto'),
  bloques: shot('bloques', 'Bloques destacados con banner y productos'),
  bloquesEditar: shot('bloques-editar', 'Panel para editar un bloque destacado'),
  tickets: shot('tickets', 'Tickets con cupo, precio y link de venta'),
  ticketsNuevo: shot('tickets-nuevo', 'Formulario de nuevo ticket con la vista previa'),
  puntos: { src: '/documentacion/puntos-retiro.jpg', alt: 'Puntos de retiro con sus productos asignados', width: W, height: 802 },
  compradores: shot('compradores', 'Tabla de compradores con teléfono, DNI, pedidos y total'),
  compradoresDetalle: shot('compradores-detalle', 'Panel con todos los datos de un comprador'),
  cortesias: shot('cortesias', 'Cortesías a nombre de cada persona con su estado'),
  cortesiasGenerar: shot('cortesias-generar', 'Formulario para generar un lote de cortesías'),
  avisos: shot('avisos', 'Avisos enviados con cuántos se entregaron'),
  avisosEditor: shot('avisos-editor', 'Editor de aviso con el formulario y la vista previa del mail'),
  pagos: shot('pagos', 'Lista de pagos con estado, pedido, medio y monto'),
  metodos: shot('metodos-pago', 'Métodos de pago disponibles'),
  metodosGuia: shot('metodos-guia', 'Guía paso a paso para conectar una pasarela'),
  comision: shot('comision', 'Comisión con el total a pagar, el gráfico por día y el cálculo'),
  config: shot('configuracion', 'Configuración general del evento por secciones'),
  tienda: shot('tienda', 'Configuración de la tienda con la portada y el enlace'),
  equipo: shot('equipo', 'Equipo con los permisos de cada integrante'),
  equipoInvitar: shot('equipo-invitar', 'Panel para invitar un integrante'),
  compradorCatalogo: { src: '/images/landing-v2/screen-1-catalogo.webp', alt: 'Catálogo público en el celular', width: 1179, height: 2394, phone: true },
  compradorCarrito: { src: '/images/landing-v2/screen-2-carrito.webp', alt: 'Carrito del comprador', width: 1179, height: 2394, phone: true },
  compradorCheckout: { src: '/images/landing-v2/screen-3-checkout.webp', alt: 'Confirmación del pedido con nombre, email y medio de pago', width: 1179, height: 2394, phone: true },
  compradorQr: { src: '/images/landing-v2/screen-4-qr.webp', alt: 'Código QR de retiro del comprador', width: 1179, height: 2394, phone: true },
} satisfies Record<string, DocImage>

/** Convierte coordenadas de la captura (px) a porcentaje. */
function at(x: number, y: number, w = W, h = H) {
  return { x: Math.round((x / w) * 1000) / 10, y: Math.round((y / h) * 1000) / 10 }
}

/** Coordenadas sobre las capturas recortadas del escáner. */
function atScan(x: number, y: number) {
  return at(x, y, 720, 560)
}

const ALL_DOC_ARTICLES: DocArticle[] = [
  // ── Primeros pasos ────────────────────────────────────────────────────────
  {
    slug: 'primeros-pasos',
    group: 'inicio',
    title: 'Primeros pasos',
    summary: 'De cero a vender: creá el evento, cargá lo que vendés, conectá los cobros y compartí el link.',
    location: 'Mis eventos',
    access: 'Dueño del evento',
    steps: [
      {
        title: 'Creá tu evento',
        body: 'En Mis eventos tocá “Nuevo evento”. Poné el nombre, el lugar y la fecha de inicio. Cada evento tiene su propio panel, con métricas, catálogo, pedidos y escáner.',
        image: img.eventos,
        spot: at(1289, 118),
      },
      {
        title: 'Cargá lo que vas a vender',
        body: 'En Catálogo → Productos y combos tocá “Nuevo”. Si vendés entradas, cargalas en Tickets; si vendés estacionamiento, en Parking.',
        image: img.catalogoNuevo,
        spot: at(1377, 120),
      },
      {
        title: 'Conectá cómo vas a cobrar',
        body: 'En Cobros → Métodos de pago conectá Mercado Pago, Sipago o Mobbex, o activá el efectivo. Hasta que no haya un medio activo, la tienda no puede cobrar.',
        image: img.metodos,
        spot: at(411, 164),
      },
      {
        title: 'Subí la portada y elegí el link',
        body: 'En Configuración → Tienda subí la portada y elegí el texto del enlace. Sin portada no se pueden compartir los links.',
        image: img.tienda,
        spot: at(1170, 317),
      },
      {
        title: 'Sumá a tu equipo',
        body: 'En Equipo invitá por email a quienes van a escanear, despachar o cobrar, cada uno solo con las herramientas que necesita.',
        image: img.equipo,
        spot: at(1361, 118),
      },
    ],
    tips: [
      'Con ⌘K (o Ctrl+K) abrís el buscador desde cualquier pantalla del panel.',
      'Antes del evento, hacé una compra de prueba con el link para ver el recorrido completo de tu comprador.',
    ],
    related: ['mis-eventos', 'catalogo', 'metodos-pago', 'tienda', 'equipo'],
  },
  {
    slug: 'mis-eventos',
    group: 'inicio',
    title: 'Mis eventos',
    summary: 'Todos tus eventos en una tabla, con lo recaudado y los pedidos de cada uno.',
    toolPath: 'mis-eventos',
    location: 'Selector de evento → Mis eventos',
    access: 'Todos; los números solo los ve el dueño',
    steps: [
      {
        title: 'Mirá tus eventos de un vistazo',
        body: 'Cada fila muestra la portada, el estado, la fecha, el lugar, lo recaudado y la cantidad de pedidos. El evento en el que estás tiene la etiqueta “Estás acá”.',
        image: img.eventos,
        spot: at(560, 229),
      },
      {
        title: 'Abrí uno',
        body: 'Tocá cualquier fila para entrar al panel de ese evento.',
        image: img.eventos,
        spot: at(1000, 298),
      },
      {
        title: 'Ocultalo o eliminalo',
        body: 'Con el menú ··· de cada fila sacás un evento de la lista sin borrarlo, o lo eliminás si sos el dueño. Los ocultos quedan en la pestaña “Ocultos”.',
        image: img.eventos,
        spot: at(1321, 229),
      },
      {
        title: 'Creá uno nuevo',
        body: '“Nuevo evento” abre un panel con nombre, lugar, fecha y hora de inicio y descripción. El evento se crea como borrador.',
        image: img.eventos,
        spot: at(1289, 118),
      },
    ],
    notes: [
      'Lo recaudado no incluye el costo de servicio, y solo cuenta pedidos cobrados: el efectivo suma cuando se escanea el QR.',
      'En los eventos donde sos parte del equipo dice “Equipo” y los números quedan en blanco.',
      'Eliminar un evento no se puede deshacer. Si solo querés sacarlo de la vista, usá “Ocultar de la lista”.',
    ],
    related: ['primeros-pasos', 'configuracion'],
  },
  {
    slug: 'buscador',
    group: 'inicio',
    title: 'Buscador rápido',
    summary: 'Saltá a cualquier herramienta o pedido sin usar el menú.',
    location: 'Barra superior → Buscar (⌘K)',
    access: 'Todo el equipo',
    steps: [
      {
        title: 'Abrilo con ⌘K',
        body: 'Apretá ⌘K en Mac o Ctrl+K en Windows, o tocá “Buscar pedido, cliente o herramienta” en la barra de arriba.',
        image: img.buscador,
        spot: at(735, 118),
      },
      {
        title: 'Escribí y elegí',
        body: 'Buscá un pedido por número, nombre o email, o una herramienta por su nombre. Movete con las flechas y abrí con Enter.',
        image: img.buscador,
        spot: at(518, 256),
      },
    ],
    notes: ['Solo aparecen las herramientas que tu usuario tiene permitidas.'],
  },

  // ── Operación ─────────────────────────────────────────────────────────────
  {
    slug: 'dashboard',
    group: 'operacion',
    title: 'Dashboard',
    summary: 'Lo recaudado, cómo te pagan y cuántos pedidos entran en la última hora.',
    toolPath: 'resumen',
    location: 'Dashboard',
    access: 'Permiso “Dashboard”',
    steps: [
      {
        title: 'Leé las cifras principales',
        body: 'Arriba está lo recaudado en el período y cuatro tarjetas: recaudado, pedidos, gasto por pedido y lo que falta retirar. Las curvas chicas muestran la tendencia.',
        image: img.dashboard,
        spot: at(437, 288),
      },
      {
        title: 'Elegí el período',
        body: 'Hoy, los últimos 7 o 30 días, todo el evento o un rango en el calendario. Atajos de teclado: H, S, M y T.',
        image: img.dashboardPeriodo,
        spot: at(666, 400),
      },
      {
        title: 'Comparalo con otro evento',
        body: '“Comparar con…” suma a cada cifra el cambio contra otro de tus eventos.',
        image: img.dashboard,
        spot: at(548, 184),
      },
      {
        title: 'Mirá cómo te pagan',
        body: 'La torta de métodos de pago muestra cuánto entró por cada medio. Tocá un medio para filtrar todo el tablero; volvé a tocarlo para quitar el filtro.',
        image: img.dashboardPaneles,
        spot: at(408, 326),
      },
      {
        title: 'Seguí el ritmo en vivo',
        body: '“Ritmo en vivo” muestra los pedidos y lo recaudado en la última hora, minuto a minuto. No depende del período elegido.',
        image: img.dashboardPaneles,
        spot: at(1255, 300),
      },
      {
        title: 'Revisá productos y estados',
        body: '“Más vendidos” ordena los productos por unidades y “Estado de los pedidos” cuenta cuántos faltan retirar, cuántos se entregaron y cuántos se cancelaron.',
        image: img.dashboardPaneles,
        spot: at(1255, 580),
      },
      {
        title: 'Ocultá los montos',
        body: 'Con el ojo de arriba a la derecha tapás las cifras de dinero, por ejemplo si proyectás la pantalla. Queda así la próxima vez que entres.',
        image: img.dashboard,
        spot: at(1424, 120),
      },
    ],
    notes: [
      'El período y los filtros quedan en la dirección de la página: si la compartís con tu equipo, ven lo mismo que vos.',
      'Con el botón de tabla, al lado del gráfico, ves los mismos números en filas.',
    ],
    related: ['pedidos', 'pagos', 'comision'],
  },
  {
    slug: 'pedidos',
    group: 'operacion',
    title: 'Pedidos',
    summary: 'Todos los pedidos del evento, con su estado de pago y de retiro, actualizados solos.',
    toolPath: 'pedidos',
    location: 'Pedidos → Pedidos',
    access: 'Permiso “Pedidos”',
    steps: [
      {
        title: 'Mirá el resumen',
        body: 'Las tarjetas de arriba muestran los pedidos por estado, lo cobrado, cuánto se retiró y lo que falta entregar. Se recalculan con los filtros que apliques.',
        image: img.pedidos,
        spot: at(600, 140),
      },
      {
        title: 'Buscá y filtrá',
        body: 'Escribí el número, el cliente o un producto (con “/” vas directo al buscador). Filtrá por estado, medio de pago o categoría, o sumá los pedidos sin pagar.',
        image: img.pedidos,
        spot: at(900, 216),
      },
      {
        title: 'Abrí el detalle',
        body: 'Tocá un pedido para ver cuándo se pagó, qué falta retirar, los datos del cliente y el medio de pago. Desde ahí copiás el enlace del pedido o reenviás el QR. Con ↑ y ↓ pasás al anterior o al siguiente.',
        image: img.pedidosDetalle,
        spot: at(1354, 40),
      },
      {
        title: 'Trabajá con varios a la vez',
        body: 'Marcá varios pedidos para exportarlos en CSV, copiar los emails de los clientes o cancelarlos juntos.',
        image: img.pedidosSeleccion,
        spot: at(790, 664),
      },
      {
        title: 'Exportá la lista',
        body: '“Exportar” descarga un CSV con los pedidos y los filtros aplicados, para abrirlo en Excel o Google Sheets.',
        image: img.pedidos,
        spot: at(1345, 216),
      },
    ],
    notes: [
      'La lista se actualiza sola, sin recargar la página.',
      'Cancelar un pedido es permanente: el QR deja de servir para retirar.',
    ],
    related: ['escaner', 'arrepentimientos', 'pagos'],
  },
  {
    slug: 'arrepentimientos',
    group: 'operacion',
    title: 'Arrepentimientos',
    summary: 'Las solicitudes de compradores que se arrepintieron: cancelá el QR, devolvé el pago y marcalas como gestionadas.',
    toolPath: 'arrepentimientos',
    location: 'Pedidos → Arrepentimientos',
    access: 'Permiso “Pedidos”',
    steps: [
      {
        title: 'Revisá las pendientes',
        body: 'Cada solicitud muestra al comprador, lo que dice haber comprado, cuántos pedidos tiene ese email y cuándo llegó. “Sin coincidencias” avisa que no hay pedidos con ese email. Las pestañas separan Pendientes, Gestionadas y Todas.',
        image: img.arrepentimientos,
        spot: at(380, 114),
      },
      {
        title: 'Compartí el formulario',
        body: 'El comprador llega desde el botón de arrepentimiento de tu tienda. Si te escribe por fuera, mandale el link con “Copiar link del formulario”.',
        image: img.arrepentimientos,
        spot: at(1280, 118),
      },
      {
        title: 'Abrí la solicitud',
        body: 'Tocá una fila y se abre el panel con los datos para el reembolso (alias, WhatsApp y email, listos para copiar), lo que dice haber comprado y los pedidos hechos con ese email.',
        image: img.arrepentimientosDetalle,
        spot: at(1236, 320),
      },
      {
        title: 'Cancelá el QR',
        body: 'En el pedido que corresponda tocá “Cancelar QR” y confirmá. El pedido pasa a Cancelado, el QR deja de funcionar y el comprador recibe un aviso por email.',
        image: img.arrepentimientosDetalle,
        spot: at(1376, 604),
      },
      {
        title: 'Devolvé el pago y marcala',
        body: 'Cancelar el QR no devuelve el dinero: el reembolso lo hacés vos, a la cuenta que indicó el comprador. Cuando termines, tocá “Marcar como gestionada”.',
        image: img.arrepentimientosDetalle,
        spot: at(1236, 166),
      },
    ],
    notes: [
      'Cancelar un QR no se puede deshacer. Los pedidos ya entregados no se pueden cancelar.',
      'Si no aparece ningún pedido, el comprador usó otro email al comprar: el panel ofrece buscarlo en Pedidos por su nombre.',
      'Cada persona puede enviar hasta 3 solicitudes por evento cada 24 horas.',
    ],
    tips: ['Escribile por WhatsApp apenas llegue la solicitud. Así sabe que la recibiste y no la manda de nuevo.'],
    related: ['pedidos', 'pagos'],
  },
  {
    slug: 'escaner',
    group: 'operacion',
    title: 'Escáner',
    summary: 'Validá el QR del comprador y registrá lo que entregás, en el momento.',
    toolPath: 'escaner',
    location: 'Escáner (en el celular, botón central de la barra inferior)',
    access: 'Permiso “Escáner”',
    steps: [
      {
        title: 'Activá la cámara',
        body: 'Tocá “Activar cámara”. La primera vez el navegador pide permiso para usarla. Si tenés un lector de QR físico, usá “Usar lector físico”.',
        image: img.escaner,
        spot: at(866, 326),
      },
      {
        title: 'Apuntá al QR del comprador',
        body: 'Centrá el código en el recuadro. El panel lo lee solo y trae el pedido.',
        image: img.escanerCamara,
        spot: atScan(360, 240),
      },
      {
        title: 'Elegí qué entregás ahora',
        body: 'Con + y − marcá cuántas unidades de cada producto entregás. Si en tu barra solo despachás bebidas, marcá solo esas: el resto queda pendiente.',
        image: img.escanerElegir,
        spot: atScan(482, 105),
      },
      {
        title: 'Confirmá la entrega',
        body: 'Tocá “Marcar entregados”. El botón dice cuántas unidades vas a registrar.',
        image: img.escanerElegir,
        spot: atScan(360, 236),
      },
      {
        title: 'Listo, al siguiente',
        body: '“Pedido verificado” confirma la entrega. Tocá “Escanear otro” para seguir con la fila.',
        image: img.escanerVerificado,
        spot: atScan(360, 182),
      },
    ],
    notes: [
      'Si quedan productos sin entregar, el mismo QR se puede volver a escanear más tarde.',
      'Si el QR ya se usó completo, el escáner lo avisa y no deja entregar dos veces.',
      'Con pago en efectivo, primero pide confirmar que recibiste el dinero.',
      'Las entradas y los lugares de parking se marcan como “ingresaron”, no como entregados.',
    ],
    related: ['pedidos', 'tickets', 'parking-reservas'],
  },

  // ── Parking ───────────────────────────────────────────────────────────────
  {
    slug: 'parking',
    group: 'parking',
    title: 'Vehículos',
    summary: 'Los tipos de vehículo que vendés, con su precio, sus lugares y cuántos ya entraron.',
    toolPath: 'parking',
    location: 'Parking → Vehículos',
    access: 'Permiso “Catálogo”',
    steps: [
      {
        title: 'Mirá la ocupación',
        body: 'La tarjeta de arriba suma los lugares vendidos, lo recaudado y cuántos vehículos ya ingresaron.',
        image: img.parking,
        spot: at(344, 156),
      },
      {
        title: 'Creá un tipo de vehículo',
        body: 'Tocá “Nuevo vehículo”, elegí el ícono y cargá nombre, precio y lugares. Si dejás los lugares vacíos, se vende sin límite. En “Espacios por vehículo” podés definir cuántos lugares ocupa cada uno (por ejemplo, 2 para un camión o 0 si no ocupa).',
        image: img.parking,
        spot: at(1362, 300),
      },
      {
        title: 'Seguí cada tipo',
        body: 'Cada fila muestra cuántos se vendieron sobre el total, lo recaudado y cuántos entraron, con una barrita de ocupación. Arrastrá las filas para cambiar el orden en que se muestran.',
        image: img.parking,
        spot: at(870, 394),
      },
      {
        title: 'Pausá la venta',
        body: 'El interruptor abre o cierra la venta de un tipo de vehículo sin borrarlo.',
        image: img.parking,
        spot: at(1284, 396),
      },
    ],
    notes: [
      'Cada vehículo se reserva una sola vez. Al comprar se pide la patente, que no se puede repetir.',
      'Si un tipo no tiene límite de lugares, el panel te avisa para que lo definas y no vendas de más.',
    ],
    related: ['parking-reservas', 'parking-configuracion', 'escaner'],
  },
  {
    slug: 'parking-reservas',
    group: 'parking',
    title: 'Reservas de parking',
    summary: 'Quién reservó, con qué patente y si ya entró al estacionamiento.',
    toolPath: 'reservas-parking',
    location: 'Parking → Reservas',
    access: 'Permiso “Pedidos”',
    steps: [
      {
        title: 'Buscá una reserva',
        body: 'Escribí la patente, el DNI, el nombre o el número de pedido.',
        image: img.parkingReservas,
        spot: at(600, 120),
      },
      {
        title: 'Filtrá por ingreso',
        body: 'Todas, Por ingresar o Ingresaron, cada una con su cantidad.',
        image: img.parkingReservas,
        spot: at(1210, 120),
      },
      {
        title: 'Revisá cada vehículo',
        body: 'Cada fila tiene la patente, el tipo de vehículo, el titular con su DNI, el pedido y la hora de ingreso.',
        image: img.parkingReservas,
        spot: at(1360, 224),
      },
    ],
    notes: ['El ingreso se registra al escanear el QR de la reserva en la entrada.'],
    related: ['parking', 'escaner'],
  },
  {
    slug: 'parking-configuracion',
    group: 'parking',
    title: 'Configuración de parking',
    summary: 'El link donde se reservan los lugares y la ubicación del estacionamiento.',
    toolPath: 'parking-configuracion',
    location: 'Parking → Configuración',
    access: 'Permiso “Catálogo”',
    steps: [
      {
        title: 'Compartí el link de venta',
        body: 'Copialo, abrilo o descargá el QR para imprimirlo en el lugar.',
        image: img.parkingConfig,
        spot: at(983, 248),
      },
      {
        title: 'Descargá el QR',
        body: 'El QR lleva directo a la página de reserva.',
        image: img.parkingConfig,
        spot: at(700, 298),
      },
      {
        title: 'Marcá dónde queda',
        body: 'El mapa es el que ve el comprador al reservar. Con “Cambiar ubicación” pegás el link de Google Maps del estacionamiento.',
        image: img.parkingConfig,
        spot: at(1107, 717),
      },
    ],
    notes: ['El link de parking necesita que el evento tenga portada. Subila en Configuración → Tienda.'],
    related: ['parking', 'tienda'],
  },

  // ── Catálogo ──────────────────────────────────────────────────────────────
  {
    slug: 'catalogo',
    group: 'catalogo',
    title: 'Productos y combos',
    summary: 'Lo que se vende en la tienda: productos, combos, categorías y promociones.',
    toolPath: 'productos',
    location: 'Catálogo → Productos y combos',
    access: 'Permiso “Catálogo”',
    steps: [
      {
        title: 'Creá un producto o un combo',
        body: 'Tocá “Nuevo”. Un producto se vende suelto; un combo agrupa varios productos con un solo precio.',
        image: img.catalogoNuevo,
        spot: at(1300, 180),
      },
      {
        title: 'Completá sus datos',
        body: 'Foto (JPG, PNG, WebP o HEIC de hasta 5 MB), nombre, precio, categoría y una descripción opcional. Tocá cualquier producto de la lista para editarlo.',
        image: img.catalogoEditar,
        spot: at(1100, 150),
      },
      {
        title: 'Pausalo o activalo',
        body: 'El interruptor de cada fila lo muestra u oculta en la tienda al instante, sin borrarlo, por ejemplo cuando algo se agota.',
        image: img.catalogo,
        spot: at(1395, 338),
      },
      {
        title: 'Ordená el catálogo',
        body: 'Arrastrá las filas: tus compradores ven los productos en ese mismo orden.',
        image: img.catalogo,
        spot: at(496, 404),
      },
      {
        title: 'Organizá por categorías',
        body: 'Con “Categorías” creás, editás y eliminás las secciones del menú, por ejemplo Cervezas, Comidas o Postres.',
        image: img.catalogo,
        spot: at(1245, 120),
      },
    ],
    notes: [
      'Promociones: con el botón de promoción de cada fila cargás un precio promocional con etiqueta y fechas de inicio y fin.',
      'En los combos, el panel calcula cuánto ahorra el cliente contra comprar los productos por separado.',
      'Marcá varios productos para pausarlos, activarlos o eliminarlos juntos.',
    ],
    related: ['bloques', 'tickets', 'tienda'],
  },
  {
    slug: 'bloques',
    group: 'catalogo',
    title: 'Bloques destacados',
    summary: 'Secciones con banner propio arriba del catálogo, con productos elegidos a mano.',
    toolPath: 'bloques',
    location: 'Catálogo → Bloques destacados',
    access: 'Permiso “Catálogo”',
    steps: [
      {
        title: 'Creá un bloque',
        body: 'Tocá “Nuevo bloque”, poné un título, subí un banner (1200 × 525 px) y elegí los productos.',
        image: img.bloques,
        spot: at(1368, 120),
      },
      {
        title: 'Elegí sus productos',
        body: 'La lista está agrupada por categoría y tiene buscador. Marcá una categoría entera o productos sueltos.',
        image: img.bloquesEditar,
        spot: at(1215, 580),
      },
      {
        title: 'Ordenalos',
        body: 'Los bloques aparecen en la tienda en este orden. Arrastralos o usá las flechas.',
        image: img.bloques,
        spot: at(662, 317),
      },
      {
        title: 'Mostralo u ocultalo',
        body: 'Con el interruptor sacás un bloque de la tienda sin borrarlo.',
        image: img.bloques,
        spot: at(1401, 222),
      },
    ],
    tips: ['Poné en un bloque lo que más te conviene vender, como los combos o lo que tiene más stock.'],
    related: ['catalogo'],
  },
  {
    slug: 'tickets',
    group: 'catalogo',
    title: 'Tickets',
    summary: 'Las entradas del evento, cada una con su precio y su cupo.',
    toolPath: 'tickets',
    location: 'Catálogo → Tickets',
    access: 'Permiso “Catálogo”',
    steps: [
      {
        title: 'Creá un ticket',
        body: 'Tocá “Nuevo ticket” y cargá nombre, precio, cupo y una descripción. Arriba del formulario ves cómo queda en la tienda.',
        image: img.ticketsNuevo,
        spot: at(732, 230),
      },
      {
        title: 'Compartí el link de tickets',
        body: 'Los tickets se venden en su propio link. Copialo, abrilo o descargá su QR.',
        image: img.tickets,
        spot: at(1240, 204),
      },
      {
        title: 'Seguí cada cupo',
        body: 'La barra muestra cuánto del cupo se vendió. Cuando quedan pocos lo avisa; al agotarse, deja de venderse solo.',
        image: img.tickets,
        spot: at(506, 400),
      },
      {
        title: 'Pausá la venta',
        body: 'El interruptor abre o cierra un ticket cuando quieras, por ejemplo para terminar una preventa.',
        image: img.tickets,
        spot: at(761, 404),
      },
      {
        title: 'Mirá el total',
        body: 'Arriba ves cuántos tickets se vendieron, cuánto recaudaron y cuántas personas ya ingresaron.',
        image: img.tickets,
        spot: at(495, 275),
      },
    ],
    notes: [
      'El link de tickets necesita que el evento tenga portada. Subila en Configuración → Tienda.',
      '“Ingresaron” cuenta las entradas ya escaneadas en la puerta.',
    ],
    related: ['escaner', 'cortesias', 'tienda'],
  },
  {
    slug: 'puntos-retiro',
    group: 'catalogo',
    title: 'Puntos de retiro',
    summary: 'Dónde se entrega cada producto: barras, cantinas o mostradores.',
    toolPath: 'puntos-de-retiro',
    location: 'Catálogo → Puntos de retiro',
    access: 'Permiso “Puntos de retiro”',
    steps: [
      {
        title: 'Creá un punto',
        body: 'Tocá “Nuevo punto”, poné el nombre y una descripción que ayude a encontrarlo.',
        image: img.puntos,
        spot: at(1367, 126, W, 802),
      },
      {
        title: 'Asigná lo que falta',
        body: 'El aviso de arriba lista los productos que no están en ningún punto. Con “Asignar a…” los mandás a un punto de una vez.',
        image: img.puntos,
        spot: at(1362, 205, W, 802),
      },
      {
        title: 'Editá sus productos',
        body: 'Con “Editar” elegís qué productos se entregan en ese punto.',
        image: img.puntos,
        spot: at(346, 533, W, 802),
      },
      {
        title: 'Abrilo o cerralo',
        body: 'El interruptor desactiva un punto sin perder su configuración.',
        image: img.puntos,
        spot: at(633, 330, W, 802),
      },
    ],
    notes: ['En Configuración → General podés hacer que el email de confirmación diga en qué punto retira el comprador.'],
    related: ['escaner', 'configuracion'],
  },

  // ── Clientes ──────────────────────────────────────────────────────────────
  {
    slug: 'compradores',
    group: 'clientes',
    title: 'Compradores',
    summary: 'Las personas que compraron, una por email, con todos sus datos.',
    toolPath: 'clientes',
    location: 'Clientes → Compradores',
    access: 'Permiso “Pedidos”',
    steps: [
      {
        title: 'Buscá a alguien',
        body: 'Escribí el email, el nombre, el teléfono o el DNI.',
        image: img.compradores,
        spot: at(490, 121),
      },
      {
        title: 'Abrí su ficha',
        body: 'Tocá una fila para ver lo que pagó, sus pedidos y unidades, el contacto, los datos personales y las fechas de sus compras. Con ↑ y ↓ pasás al siguiente.',
        image: img.compradoresDetalle,
        spot: at(1235, 185),
      },
      {
        title: 'Escribile o mirá sus pedidos',
        body: 'Copiá el email o el teléfono, o abrí el chat de WhatsApp. “Ver pedidos” abre Pedidos filtrado por ese comprador.',
        image: img.compradoresDetalle,
        spot: at(1360, 40),
      },
      {
        title: 'Exportá la lista',
        body: '“Exportar” descarga un CSV con todos los compradores.',
        image: img.compradores,
        spot: at(1383, 121),
      },
    ],
    related: ['pedidos', 'avisos'],
  },
  {
    slug: 'cortesias',
    group: 'clientes',
    title: 'Cortesías',
    summary: 'Regalá entradas, lugares de parking o productos del catálogo, en lote o a nombre de alguien.',
    toolPath: 'cortesias',
    location: 'Clientes → Cortesías',
    access: 'Permiso “Cortesías”',
    steps: [
      {
        title: 'Generá un lote',
        body: '“Generar cortesías” crea varios QR de una vez y descarga un solo PDF, con un QR por página.',
        image: img.cortesias,
        spot: at(1330, 118),
      },
      {
        title: 'Elegí qué y cuántas',
        body: 'Parking, Entrada o Producto, el tipo y la cantidad (con atajos de 10, 25, 50 y 100). En un lote de productos, cada QR vale por una unidad. “Para quién” sale impreso en cada PDF.',
        image: img.cortesiasGenerar,
        spot: at(1088, 341),
      },
      {
        title: 'O regalá a nombre de alguien',
        body: '“A nombre de alguien” crea una cortesía con nombre y email: a esa persona le llega el QR por mail. Si son productos, podés sumar varios con su cantidad en el mismo QR.',
        image: img.cortesias,
        spot: at(1159, 118),
      },
      {
        title: 'Seguí su uso',
        body: 'Las pestañas Lotes y A nombre muestran qué se regaló, a quién y si ya se usó.',
        image: img.cortesias,
        spot: at(430, 113),
      },
    ],
    notes: [
      'Los productos regalados cuentan para su tope de venta, igual que los vendidos. También podés regalar uno pausado.',
      'Los combos se regalan como cualquier producto y se entregan enteros con un solo escaneo.',
    ],
    related: ['tickets', 'parking', 'catalogo'],
  },
  {
    slug: 'avisos',
    group: 'clientes',
    title: 'Avisos',
    summary: 'Mandale un email a tus compradores: cambios de horario, ingreso o promos.',
    toolPath: 'avisos',
    location: 'Clientes → Avisos',
    access: 'Permiso “Pedidos”',
    steps: [
      {
        title: 'Escribí un aviso nuevo',
        body: 'Tocá “Nuevo aviso”. Se abre el editor a pantalla completa.',
        image: img.avisos,
        spot: at(1345, 118),
      },
      {
        title: 'Elegí a quién',
        body: 'A todos, o solo a quienes compraron un producto, una categoría o un ticket. Debajo ves cuántos lo van a recibir.',
        image: img.avisosEditor,
        spot: at(258, 135),
      },
      {
        title: 'Armá el mensaje',
        body: 'Asunto, título y texto. Podés saludar por el nombre, elegir el color, mostrar la portada y sumar un botón. A la derecha ves el mail como le va a llegar.',
        image: img.avisosEditor,
        spot: at(994, 450),
      },
      {
        title: 'Probalo y envialo',
        body: '“Enviarme una prueba” te lo manda a vos. Cuando esté listo, tocá “Enviar” y confirmá.',
        image: img.avisosEditor,
        spot: at(1342, 28),
      },
      {
        title: 'Mirá cómo llegó',
        body: 'La lista muestra cuántos se entregaron y cuántos fallaron en cada aviso.',
        image: img.avisos,
        spot: at(888, 220),
      },
    ],
    notes: [
      'Solo lo reciben los pedidos pagos que tienen email.',
      'Enviar no se puede deshacer. Si cerrás el editor sin enviar, el borrador queda guardado hasta que recargues la página.',
    ],
    related: ['compradores'],
  },

  // ── Cobros ────────────────────────────────────────────────────────────────
  {
    slug: 'pagos',
    group: 'cobros',
    title: 'Pagos',
    summary: 'Cada cobro del evento, con su estado y el pedido al que pertenece.',
    toolPath: 'pagos',
    location: 'Cobros → Pagos',
    access: 'Permiso “Pagos”',
    steps: [
      {
        title: 'Filtrá y ordená',
        body: 'Filtrá por estado (aprobado, pendiente o rechazado) y por medio de pago, buscá por pedido o cliente, y ordená por fecha o monto.',
        image: img.pagos,
        spot: at(1147, 118),
      },
      {
        title: 'Ir al pedido',
        body: 'Tocá el número para abrir el pedido de ese pago.',
        image: img.pagos,
        spot: at(466, 208),
      },
    ],
    notes: ['Un pago en efectivo queda pendiente hasta que tu equipo confirma el cobro al escanear el QR.'],
    related: ['metodos-pago', 'comision', 'pedidos'],
  },
  {
    slug: 'metodos-pago',
    group: 'cobros',
    title: 'Métodos de pago',
    summary: 'Conectá las pasarelas con las que vas a cobrar este evento.',
    toolPath: 'metodos-pago',
    location: 'Cobros → Métodos de pago',
    access: 'Solo el dueño del evento',
    steps: [
      {
        title: 'Elegí una pasarela',
        body: 'Mercado Pago, Sipago y Mobbex depositan los cobros directo en tu cuenta. Tocá una para conectarla.',
        image: img.metodos,
        spot: at(387, 245),
      },
      {
        title: 'Seguí la guía',
        body: 'Al tocarla se abre una guía que te lleva a crear las credenciales en la pasarela y pegarlas en el panel.',
        image: img.metodosGuia,
        spot: at(1373, 341),
      },
      {
        title: 'Activá el efectivo si lo usás',
        body: 'Con efectivo, el comprador paga al retirar y tu equipo confirma el cobro al escanear su QR.',
        image: img.metodos,
        spot: at(1405, 413),
      },
    ],
    notes: ['“Tarjeta en el sitio” permite pagar con tarjeta sin salir de la tienda. Necesita Mercado Pago conectado con su clave pública.'],
    related: ['pagos'],
  },
  {
    slug: 'comision',
    group: 'cobros',
    title: 'Comisión',
    summary: 'Cuánto le debés a Nubapay en el período, día por día, y de dónde sale ese número.',
    toolPath: 'comision',
    location: 'Cobros → Comisión',
    access: 'Solo el dueño del evento',
    steps: [
      {
        title: 'Mirá el total',
        body: 'Arriba está el total a pagar, partido en comisión y costo de servicio, con los pedidos pagos del período.',
        image: img.comision,
        spot: at(410, 185),
      },
      {
        title: 'Elegí el período',
        body: 'Hoy, 7 días, 30 días, todo el evento o un rango propio.',
        image: img.comision,
        spot: at(1335, 143),
      },
      {
        title: 'Seguilo por día',
        body: 'El gráfico muestra cuánto se debe cada día. Pasá el mouse por una barra para ver el detalle.',
        image: img.comision,
        spot: at(690, 600),
      },
      {
        title: 'Entendé el cálculo',
        body: '“Cómo se calcula” separa lo vendido, la comisión con su porcentaje y el costo de servicio.',
        image: img.comision,
        spot: at(1270, 560),
      },
    ],
    notes: [
      'La comisión usa la tasa que tenía cada pedido al venderse. Si cambió durante el evento, el detalle muestra cada tasa por separado.',
      'El costo de servicio lo pagan los compradores y se le debe a Nubapay.',
      'Los pedidos cancelados no se cuentan.',
    ],
    related: ['pagos', 'dashboard'],
  },

  // ── Configuración ─────────────────────────────────────────────────────────
  {
    slug: 'configuracion',
    group: 'ajustes',
    title: 'General',
    summary: 'Nombre, descripción, fechas y venta del evento.',
    toolPath: 'configuracion',
    location: 'Configuración → General',
    access: 'Solo el dueño del evento',
    steps: [
      {
        title: 'Editá el evento',
        body: 'El nombre y la descripción se ven en la tienda, los emails y los QR.',
        image: img.config,
        spot: at(1008, 165),
      },
      {
        title: 'Poné las fechas',
        body: 'Inicio y fin, con hora. Debajo se ve cuánto dura el evento.',
        image: img.config,
        spot: at(855, 512),
      },
      {
        title: 'Abrí o cerrá la venta',
        body: 'Con “Evento activo” apagado, la tienda se ve pero no acepta pedidos nuevos. También podés cerrar la compra unas horas antes del inicio.',
        image: img.config,
        spot: at(1288, 674),
      },
    ],
    notes: ['Cuando cambiás algo aparece abajo la barra para guardar o descartar.'],
    related: ['tienda', 'mis-eventos'],
  },
  {
    slug: 'tienda',
    group: 'ajustes',
    title: 'Tienda',
    summary: 'La portada, el enlace público y los links para compartir.',
    toolPath: 'tienda',
    location: 'Configuración → Tienda',
    access: 'Solo el dueño del evento',
    steps: [
      {
        title: 'Subí la portada',
        body: 'Es la imagen de arriba de todo en tu tienda, tus tickets y tu parking. Medida recomendada: 1600 × 600 px. Podés arrastrarla.',
        image: img.tienda,
        spot: at(1170, 317),
      },
      {
        title: 'Elegí el enlace',
        body: 'El texto de tu dirección pública: minúsculas, números y guiones. Se corrige solo mientras escribís.',
        image: img.tienda,
        spot: at(1098, 523),
      },
      {
        title: 'Compartí cada link',
        body: 'Catálogo, Tickets y Parking tienen su link con “Copiar”, “Abrir” y “QR”. El QR se descarga en PNG listo para imprimir.',
        image: img.tienda,
        spot: at(1279, 693),
      },
    ],
    notes: ['Si cambiás el enlace, los links y QR que ya compartiste dejan de funcionar.'],
    related: ['catalogo', 'tickets', 'comprador'],
  },
  {
    slug: 'equipo',
    group: 'ajustes',
    title: 'Equipo',
    summary: 'Invitá integrantes por email; entran solo a las herramientas que les des.',
    toolPath: 'equipo',
    location: 'Equipo',
    access: 'Solo el dueño del evento',
    steps: [
      {
        title: 'Mirá quién puede qué',
        body: 'La tabla muestra cada integrante con su rol y un tilde en cada herramienta a la que tiene acceso. Filtrá por rol o por herramienta.',
        image: img.equipo,
        spot: at(1150, 232),
      },
      {
        title: 'Invitá a alguien',
        body: 'Tocá “Invitar integrante”. Si ya usa Nubapay se suma directo; si es nuevo, le llega el acceso por email.',
        image: img.equipo,
        spot: at(1361, 118),
      },
      {
        title: 'Elegí un puesto',
        body: 'Acreditación, Barra, Producción o Administración completan el rol y las herramientas. Después podés ajustarlas una por una.',
        image: img.equipoInvitar,
        spot: at(1120, 250),
      },
      {
        title: 'Ajustá sus herramientas',
        body: 'Cada interruptor da acceso a una herramienta. Tiene que haber al menos una.',
        image: img.equipoInvitar,
        spot: at(1391, 642),
      },
      {
        title: 'Editá o quitá',
        body: 'Tocá un integrante para cambiar su rol y herramientas, reenviarle el acceso o quitarlo del equipo.',
        image: img.equipo,
        spot: at(400, 232),
      },
    ],
    notes: ['Equipo, Configuración, Métodos de pago y Comisión solo los ve el dueño del evento.'],
    related: ['escaner', 'primeros-pasos'],
  },
  {
    slug: 'dominio-propio',
    group: 'ajustes',
    title: 'Dominio propio',
    summary: 'Conectá tu dominio (por ejemplo pedidos.tumarca.com) para que tu catálogo salga bajo tu propia dirección.',
    toolPath: 'marca',
    location: 'Mi cuenta → Marca y dominios',
    access: 'Solo el dueño, en cuentas con marca blanca',
    steps: [
      {
        title: 'Entrá a Marca y dominios',
        body: 'En Mi cuenta (desde la card del perfil) tocá “Marca y dominios” y bajá hasta la sección “Tu propio dominio”. Si no ves esa opción, tu cuenta todavía no tiene la marca blanca habilitada.',
      },
      {
        title: 'Escribí tu dirección web',
        body: 'En “Dirección web” ingresá el dominio completo, por ejemplo pedidos.tumarca.com, y tocá “Agregar”. Recomendamos un subdominio (pedidos., entradas., tienda.) para no tocar el sitio principal de tu marca.',
      },
      {
        title: 'Copiá los registros DNS',
        body: 'Te mostramos los registros que tenés que cargar: un CNAME apuntando a cname.vercel-dns.com (si usás un dominio sin subdominio, un registro A con la IP que ves en pantalla y un CNAME para www) y un registro TXT con tu código de verificación. Copialos antes de cerrar la página: el código TXT no se vuelve a mostrar.',
      },
      {
        title: 'Cargalos en tu proveedor de dominio',
        body: 'Entrá al panel de donde compraste el dominio (por ejemplo GoDaddy, Namecheap o Cloudflare), abrí la zona de DNS y creá cada registro con el tipo, el nombre y el valor exactos. En Cloudflare dejá el CNAME en “Solo DNS” (nube gris).',
      },
      {
        title: 'Verificá el dominio',
        body: 'Volvé a Nubapay y tocá “Verificar”. Si los registros ya se propagaron, el dominio pasa de Pendiente a Activo. La propagación puede tardar hasta 48 horas: si falla, esperá y probá de nuevo.',
      },
      {
        title: 'Compartí tu nueva dirección',
        body: 'Cuando el dominio está Activo, el catálogo, los tickets y el botón de arrepentimiento también se abren desde tu dominio, y los links que copiás en el panel ya usan esa dirección.',
      },
    ],
    notes: [
      'El código TXT se muestra una sola vez, al agregar el dominio. Si lo perdés, eliminá el dominio y agregalo de nuevo para generar uno nuevo.',
      'Mientras el dominio no figure Activo, tu catálogo no se abre desde ahí: seguí compartiendo tu dirección de Nubapay.',
      'Eliminar un dominio no se puede deshacer y deja de funcionar al instante. Antes de borrarlo, cambiá los QR y links impresos.',
      'No necesitás dominio propio para vender: tu catálogo funciona desde el primer momento en tu dirección de Nubapay.',
    ],
    tips: ['Si no sabés dónde cargar los DNS, pedile a quien administra tu dominio que cree los tres registros que te mostramos.'],
    related: ['tienda', 'configuracion'],
  },

  // ── Comprador ─────────────────────────────────────────────────────────────
  {
    slug: 'comprador',
    group: 'comprador',
    title: 'Lo que ve tu comprador',
    summary: 'El recorrido desde que abre tu link hasta que retira con su QR, sin descargar nada ni crear cuenta.',
    location: 'Tu link público',
    access: 'Cualquier persona con el link',
    steps: [
      {
        title: 'Abre el catálogo',
        body: 'Ve tu portada, los bloques destacados y los productos por categoría. Puede buscar y filtrar por precio.',
        image: img.compradorCatalogo,
      },
      {
        title: 'Arma su carrito',
        body: 'Suma productos y ajusta cantidades. El carrito le sugiere otros productos para agregar.',
        image: img.compradorCarrito,
      },
      {
        title: 'Confirma y paga',
        body: 'Deja su nombre y su email y elige cómo pagar entre los medios que activaste.',
        image: img.compradorCheckout,
      },
      {
        title: 'Retira con su QR',
        body: 'Al pagar ve su código QR de retiro. Lo muestra en la barra o en la entrada y tu equipo lo escanea. Las entradas compradas por el link de tickets le llegan además por email.',
        image: img.compradorQr,
      },
    ],
    notes: ['Si el pedido tiene productos de distintos puntos de retiro, el mismo QR sirve en cada uno.'],
    related: ['tienda', 'escaner'],
  },

]

/** Guías de herramientas apagadas en `lib/features.ts`: no se listan ni se enlazan. */
const HIDDEN_DOC_SLUGS = new Set<string>(PICKUP_POINTS_ENABLED ? [] : ['puntos-retiro'])

export const DOC_ARTICLES: DocArticle[] = ALL_DOC_ARTICLES.filter(a => !HIDDEN_DOC_SLUGS.has(a.slug)).map(a => ({
  ...a,
  related: a.related?.filter(s => !HIDDEN_DOC_SLUGS.has(s)),
  steps: PICKUP_POINTS_ENABLED ? a.steps : a.steps.filter(st => st.title !== 'Avisá el punto de retiro'),
}))

/** Guías que cambiaron de nombre: la dirección vieja redirige a la nueva. */
export const DOC_SLUG_ALIASES: Record<string, string> = { 'link-catalogo': 'tienda' }

export function getDocArticle(slug: string): DocArticle | undefined {
  return DOC_ARTICLES.find(a => a.slug === slug)
}

/** Artículo anterior y siguiente en el orden de la navegación. */
export function getAdjacentArticles(slug: string): { prev?: DocArticle; next?: DocArticle } {
  const i = DOC_ARTICLES.findIndex(a => a.slug === slug)
  if (i === -1) return {}
  return { prev: DOC_ARTICLES[i - 1], next: DOC_ARTICLES[i + 1] }
}
