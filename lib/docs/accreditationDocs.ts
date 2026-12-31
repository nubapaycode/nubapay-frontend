import type { DocArticle, DocImage } from '@/lib/docs/organizerDocs'

/**
 * Documentación del panel de acreditaciones (`/documentacion/acreditaciones`), separada de la del panel de
 * venta. Las capturas viven en `public/documentacion/acreditaciones-*.jpg` y salen del panel real con los datos
 * de `mocks/accreditationData.ts` (`MOCK_ACCREDITATION=true`), a 2x.
 */

export type AccDocGroupKey = 'inicio' | 'operacion' | 'personal' | 'ajustes' | 'asistente'

/** Mismo orden y nombres que la barra lateral del panel de acreditaciones. */
export const ACC_DOC_GROUPS: { key: AccDocGroupKey; label: string }[] = [
  { key: 'inicio', label: 'Primeros pasos' },
  { key: 'operacion', label: 'Operación' },
  { key: 'personal', label: 'Personal y vehículos' },
  { key: 'ajustes', label: 'Configuración' },
  { key: 'asistente', label: 'Tu asistente' },
]

const W = 1470
const H = 746
/** Capturas más altas (1470 × 900), para que entre la tarjeta completa. */
const TALL = 900

function shot(name: string, alt: string): DocImage {
  return { src: `/documentacion/${name}.jpg`, alt, width: W, height: H }
}

function tall(name: string, alt: string): DocImage {
  return { src: `/documentacion/${name}.jpg`, alt, width: W, height: TALL }
}

/** Formulario público en el celular (390 × 844 a 3x). */
function phoneShot(name: string, alt: string): DocImage {
  return { src: `/documentacion/${name}.jpg`, alt, width: 1170, height: 2532, phone: true }
}

/** Coordenadas de la captura (px CSS) a porcentaje. */
function at(x: number, y: number, h = H) {
  return { x: Math.round((x / W) * 1000) / 10, y: Math.round((y / h) * 1000) / 10 }
}

function atTall(x: number, y: number) {
  return at(x, y, TALL)
}

const img = {
  eventos: shot('acreditaciones-eventos', 'Lista de eventos de acreditación con registrados y acreditados'),
  nuevo: shot('acreditaciones-nuevo', 'Panel para crear un evento de acreditación'),
  evento: shot('acreditaciones-evento', 'Configuración del evento con el link del formulario y la portada'),
  eventoRegistro: shot('acreditaciones-evento-registro', 'Redes, cupo y mensaje al registrarse'),
  formulario: shot('acreditaciones-formulario', 'Campos del formulario de acreditación'),
  campo: shot('acreditaciones-campo', 'Campo de opción múltiple abierto con sus opciones'),
  campoNuevo: shot('acreditaciones-campo-nuevo', 'Tipos de campo para sumar al formulario'),
  publico: phoneShot('acreditaciones-publico', 'Página pública del evento con la portada, la fecha, el lugar y las redes'),
  publicoForm: phoneShot('acreditaciones-publico-form', 'Formulario de acreditación completo en el celular'),
  publicoListo: phoneShot('acreditaciones-publico-listo', 'Acreditación confirmada con el QR para entrar'),
  resumen: shot('acreditaciones-resumen', 'Resumen con registrados, acreditados y los gráficos por día y por hora'),
  resumenAbajo: shot('acreditaciones-resumen-abajo', 'Últimos ingresos del evento'),
  asistentes: shot('acreditaciones-asistentes', 'Lista de asistentes con la asistencia, la búsqueda y los filtros'),
  asistente: shot('acreditaciones-asistente', 'Detalle de un asistente con su estado y sus respuestas'),
  escaner: shot('acreditaciones-escaner', 'Escáner de QR del evento de acreditación'),
  personal: shot('acreditaciones-personal', 'Empresas de la nómina con el estado de su documentación'),
  empresaNueva: tall('acreditaciones-empresa-nueva', 'Formulario para crear una empresa con sus días de entrada'),
  empresa: tall('acreditaciones-empresa', 'Ficha de una empresa con su personal'),
  persona: tall('acreditaciones-persona', 'Panel para agregar una persona con sus días de ingreso'),
  vehiculos: shot('acreditaciones-vehiculos', 'Vehículos autorizados de una empresa con su seguro'),
  documentacion: shot('acreditaciones-documentacion', 'Documentación de la empresa con su estado y vencimiento'),
  asistencia: shot('acreditaciones-asistencia', 'Asistencia del personal y los vehículos por día y etapa'),
  control: tall('acreditaciones-control', 'Control de acceso con una persona habilitada'),
  controlRechazo: tall('acreditaciones-control-rechazo', 'Control de acceso con una persona no habilitada y los motivos'),
  equipo: shot('acreditaciones-equipo', 'Equipo del evento con los permisos de cada integrante'),
  equipoInvitar: shot('acreditaciones-equipo-invitar', 'Panel para invitar un integrante con plantillas por puesto'),
} satisfies Record<string, DocImage>

export const ACC_DOC_ARTICLES: DocArticle<AccDocGroupKey>[] = [
  {
    slug: 'primeros-pasos',
    group: 'inicio',
    title: 'Primeros pasos',
    summary:
      'Un formulario propio para que la gente se registre y reciba su QR, y una nómina de empresas, personal y vehículos para controlar quién entra al predio.',
    location: 'Acreditaciones → Eventos',
    access: 'Cuentas con el módulo de acreditaciones',
    steps: [
      {
        title: 'Creá el evento',
        body: 'En Acreditaciones tocá “Nuevo evento”, ponele nombre y, si querés, la fecha. Cada evento tiene su propio formulario, su lista de asistentes y su control de acceso.',
        image: img.eventos,
        spot: at(1314, 98),
      },
      {
        title: 'Armá el formulario',
        body: 'En Configuración → Formulario elegí qué datos pedís. Nombre y email van siempre, porque el QR llega por email. Podés sumar cargo, días de asistencia, perfil o lo que necesites.',
        image: img.formulario,
        spot: at(1201, 118),
      },
      {
        title: 'Compartí el link',
        body: 'En Configuración → Evento copiá el link del formulario y mandalo por mail, WhatsApp o redes. Quien se registra recibe su QR al instante.',
        image: img.evento,
        spot: at(1264, 263),
      },
      {
        title: 'Seguí los registros',
        body: 'En Resumen ves cuántos se registraron, cuántos entraron y a qué hora llegó más gente. En Asistentes tenés la lista completa con sus respuestas.',
        image: img.resumen,
        spot: at(352, 207),
      },
      {
        title: 'Acreditá en la puerta',
        body: 'Con el Escáner tu equipo lee el QR de cada asistente desde el celular. Al escanearlo queda acreditado y aparece en Asistentes y en Resumen.',
        image: img.escaner,
        spot: at(869, 327),
      },
      {
        title: 'Controlá al personal y los vehículos',
        body: 'Si trabajan empresas en el armado, el evento o el desarme, cargalas en Personal y vehículos. En la puerta, Control de acceso busca por DNI o patente y te dice si puede entrar hoy.',
        image: img.control,
        spot: atTall(685, 758),
      },
    ],
    notes: [
      'El panel de acreditaciones aparece cuando Nubapay activa el módulo en tu cuenta. Si no lo ves, pedilo a soporte.',
      'Hay dos listas distintas: los asistentes se registran solos con el formulario y entran con QR; el personal y los vehículos de las empresas los cargás vos y se controlan por DNI o patente.',
      'El registro es gratis para el asistente: el QR es un pedido sin cargo del evento, por eso se lee con el mismo escáner de siempre.',
    ],
    tips: [
      'Antes de compartir el link, registrate vos para ver el mail y el QR que le llega a la gente.',
      'A quien solo escanea QR en la puerta le alcanza el permiso de Escáner. Si además revisa DNI y patentes, sumale Control de acceso.',
    ],
    related: ['eventos', 'formulario', 'registro', 'asistentes', 'personal', 'control'],
  },
  {
    slug: 'eventos',
    group: 'inicio',
    title: 'Eventos de acreditación',
    summary: 'Todos tus eventos de acreditación en una lista, con cuántos se registraron y cuántos ya entraron.',
    location: 'Acreditaciones → Eventos',
    access: 'Dueño de la cuenta',
    steps: [
      {
        title: 'Mirá tus eventos',
        body: 'Cada fila muestra la portada, si el registro está abierto o cerrado, la fecha, el lugar, los registrados y los acreditados con el porcentaje. Tocá un evento para entrar a su panel.',
        image: img.eventos,
        spot: at(503, 209),
      },
      {
        title: 'Seguí la asistencia',
        body: 'La barra verde muestra qué parte de los registrados ya pasó por la puerta. Cuando el evento termina, queda la asistencia final.',
        image: img.eventos,
        spot: at(1234, 218),
      },
      {
        title: 'Copiá el link sin entrar',
        body: 'El botón de copiar de cada fila copia el link del formulario, así lo pegás donde quieras sin abrir el evento.',
        image: img.eventos,
        spot: at(1348, 222),
      },
      {
        title: 'Elegí lista o grilla',
        body: 'Con los botones de vista cambiás entre la lista y la grilla de tarjetas con portada. El panel recuerda la que elegiste en este navegador.',
        image: img.eventos,
        spot: at(1205, 98),
      },
      {
        title: 'Creá un evento',
        body: 'Tocá “Nuevo evento”, poné el nombre y la fecha (opcional) y tocá “Crear evento”. Se abre su configuración para que cargues la portada, el lugar y las redes.',
        image: img.nuevo,
        spot: at(1228, 175),
      },
    ],
    notes: [
      'Un evento nuevo arranca con nombre, apellido, organización y email en el formulario. El celular también está, pero oculto hasta que lo actives.',
      '“Registro cerrado” quiere decir que el formulario no acepta registros nuevos: lo cerraste vos, se llenó el cupo o el evento terminó.',
    ],
    related: ['primeros-pasos', 'evento', 'formulario'],
  },
  {
    slug: 'resumen',
    group: 'operacion',
    toolPath: 'resumen',
    title: 'Resumen',
    summary: 'Cuántos se registraron, cuántos entraron, en qué días y a qué hora.',
    location: 'Operación → Resumen',
    access: 'Dueño y equipo con permiso de Asistentes',
    steps: [
      {
        title: 'Las cifras principales',
        body: 'Registrados (con lo que queda del cupo), acreditados con el porcentaje de asistencia y registros de los últimos 7 días.',
        image: img.resumen,
        spot: at(352, 207),
      },
      {
        title: 'Registros e ingresos por día',
        body: 'Las barras negras son los registros de cada día y las verdes, la gente que entró. Si los registros bajan, es momento de volver a difundir el link.',
        image: img.resumen,
        spot: at(411, 339),
      },
      {
        title: 'Ingresos por hora',
        body: 'Cuánta gente entró en cada hora de hoy (o del último día con ingresos) y cuál fue el pico, para saber en qué horario reforzar la puerta.',
        image: img.resumen,
        spot: at(1085, 339),
      },
      {
        title: 'Últimos ingresos',
        body: 'Más abajo ves las últimas personas que pasaron por la puerta y a qué hora.',
        image: img.resumenAbajo,
        spot: at(375, 226),
      },
    ],
    notes: ['Los números se actualizan con el botón “Actualizar”. Las fechas y horas están en hora de Argentina.'],
    related: ['asistentes', 'escaner'],
  },
  {
    slug: 'asistentes',
    group: 'operacion',
    toolPath: 'asistentes',
    title: 'Asistentes',
    summary: 'La lista de registrados con sus respuestas: buscá, filtrá, exportá y reenviá el QR.',
    location: 'Operación → Asistentes',
    access: 'Dueño y equipo con permiso de Asistentes',
    steps: [
      {
        title: 'Cuántos entraron',
        body: 'Arriba tenés los registrados, los acreditados y el porcentaje de asistencia, con cuántos faltan para el 100%.',
        image: img.asistentes,
        spot: at(1376, 214),
      },
      {
        title: 'Buscá a alguien',
        body: 'Buscá por nombre, email, organización, celular o número de registro. Con “Sin acreditar” ves quién todavía no llegó.',
        image: img.asistentes,
        spot: at(728, 325),
      },
      {
        title: 'Filtrá por sus respuestas',
        body: 'Cada pregunta de opción o casilla del formulario se vuelve un filtro: por ejemplo, solo la prensa o solo quienes vienen el sábado.',
        image: img.asistentes,
        spot: at(337, 379),
      },
      {
        title: 'Exportá la lista',
        body: '“Exportar CSV” descarga la lista con los filtros que tengas puestos. Se abre en Excel o Google Sheets.',
        image: img.asistentes,
        spot: at(1372, 98),
      },
      {
        title: 'Abrí el detalle',
        body: 'Tocá una persona para ver si entró y cuándo, sus datos de contacto y sus respuestas. Desde ahí reenviás el QR, descargás su PDF o la das de baja.',
        image: img.asistente,
        spot: at(1100, 260),
      },
    ],
    notes: [
      'Dar de baja a alguien desactiva su QR. Si quiere, puede volver a registrarse con el formulario.',
      'Si la persona dejó su celular, desde el detalle abrís un chat de WhatsApp con un toque.',
      'Con “Agregar asistente” cargás a una persona a mano, con los campos de tu evento. Solo el nombre es obligatorio (si es una empresa, dejá el apellido vacío) y, si le ponés un email, elegís si le llega el QR o la confirmación.',
      '¿Te falta un dato, como mesa o sector? Al agregar a la persona tocá “Agregar dato”: queda como campo del evento y no se pregunta en el formulario.',
      'En la tabla solo ves las columnas que alguien tiene cargadas.',
      'En un evento sin QR aparece “Importar Excel”: descargás el modelo, completás una persona por fila (solo el nombre es obligatorio; si es una empresa, dejá el apellido vacío) y, antes de importar, ves cuántas entran, cuáles están repetidas, qué filas tienen errores y qué columnas nuevas se crean. No se les manda ningún email.',
      'Si tu Excel tiene otras columnas (mesa, sector, talle), se crean solas al importar y se ven en la Lista de asistencia. No se preguntan en el formulario: desde Formulario las podés renombrar, ocultar, borrar o empezar a preguntar.',
    ],
    related: ['resumen', 'formulario', 'escaner'],
  },
  {
    slug: 'escaner',
    group: 'operacion',
    toolPath: 'escaner',
    title: 'Escáner de acreditaciones',
    summary: 'Leé el QR de cada asistente en la puerta para acreditarlo.',
    location: 'Operación → Escáner',
    access: 'Dueño y equipo con permiso de Escáner',
    steps: [
      {
        title: 'Activá la cámara',
        body: 'Tocá “Activar cámara” y apuntá al QR del asistente, en su celular o impreso. Al leerlo te muestra a quién pertenece y queda acreditado.',
        image: img.escaner,
        spot: at(869, 327),
      },
      {
        title: 'O usá un lector físico',
        body: 'Con una pistola lectora de QR, tocá “Usar lector físico” y escaneá. Cada lectura se valida sola, sin tocar la pantalla.',
        image: img.escaner,
        spot: at(869, 384),
      },
    ],
    notes: [
      'Es el mismo escáner que en un evento con venta, porque el QR de acreditación es un pedido sin cargo.',
      'Si el QR ya se usó o la persona se dio de baja, el escáner lo avisa en pantalla.',
      'En un evento sin QR, esta sección es la Lista de asistencia: escribís el nombre, el DNI (completo o una parte) u otro dato, como el representante o la organización, ves todos los datos que cargó esa persona (los del formulario y las columnas importadas) y tocás “Acreditar”. Queda registrada la hora de ingreso; si te equivocaste, tocá “Deshacer”. Al acreditar aparece “Con invitados”, para marcar si vino acompañado: es solo informativo, no cambia el cupo ni el porcentaje, y sale en el CSV de Asistentes. Si la lista tiene una columna de representantes, aparece también “Representante”, para elegir a uno o varios de los que entraron en su lugar.',
    ],
    tips: ['Para el personal y los vehículos de las empresas no hay QR: se controlan por DNI o patente en Control de acceso.'],
    related: ['asistentes', 'control'],
  },
  {
    slug: 'control',
    group: 'operacion',
    toolPath: 'control',
    title: 'Control de acceso',
    summary: 'Buscá por DNI, patente, nombre o empresa en la puerta y sabé al instante si esa persona o ese vehículo puede entrar hoy.',
    location: 'Operación → Control de acceso',
    access: 'Dueño y equipo con permiso de Control de acceso',
    steps: [
      {
        title: 'Buscá por DNI, patente, nombre o empresa',
        body: 'Escribí el DNI de la persona o la patente del vehículo (también busca por nombre). Empieza a buscar con 3 caracteres. Arriba a la derecha figura el día que usa el control.',
        image: img.control,
        spot: atTall(869, 176),
      },
      {
        title: 'Leé el resultado',
        body: 'Verde es habilitado. Amarillo es habilitado con observaciones: puede entrar, pero tiene algún documento vencido. Rojo es no habilitado.',
        image: img.control,
        spot: atTall(642, 256),
      },
      {
        title: 'Registrá el ingreso',
        body: 'Revisá la empresa, el seguro, los días de entrada y la documentación, y tocá “Registrar ingreso”. Queda en Últimos registros y cuenta para la asistencia.',
        image: img.control,
        spot: atTall(685, 758),
      },
      {
        title: 'Cuando no está habilitado',
        body: 'El resultado dice el motivo: el ingreso está bloqueado o hoy no es uno de sus días. “No permitir ingreso” deja registrado el rechazo; “Dejar pasar igual” registra el ingreso si lo autorizás vos.',
        image: img.controlRechazo,
        spot: atTall(869, 595),
      },
    ],
    notes: [
      'No habilitado: la persona o el vehículo está bloqueado, o la entrada no vale hoy. Con observaciones: venció algún documento. En “Documentos subidos” ves cuáles hay y si son de empresa o individuales.',
      'Cada resultado muestra al responsable de la empresa y su teléfono, para llamarlo si surge un problema en la puerta.',
    ],
    tips: ['Funciona igual desde el celular, así que podés poner a alguien del equipo con este permiso en cada acceso al predio.'],
    related: ['empresa', 'asistencia', 'equipo'],
  },
  {
    slug: 'personal',
    group: 'personal',
    toolPath: 'personal',
    title: 'Personal y vehículos',
    summary: 'La nómina de empresas que trabajan en el evento, con su personal, sus vehículos y la documentación de cada una.',
    location: 'Operación → Personal y vehículos → Empresas',
    access: 'Dueño y equipo con permiso de Personal y vehículos',
    steps: [
      {
        title: 'El estado de la nómina',
        body: 'Arriba ves cuántas empresas cargaste, cuánto personal y cuántos vehículos están autorizados a entrar.',
        image: img.personal,
        spot: at(740, 190),
      },
      {
        title: 'Encontrá una empresa',
        body: 'Buscá por empresa, CUIT, nombre, DNI o patente. “Con documentos subidos” muestra las empresas que ya cargaron archivos.',
        image: img.personal,
        spot: at(925, 333),
      },
      {
        title: 'Creá una empresa',
        body: 'Tocá “Nueva empresa” y cargá la razón social, el CUIT, la tarea, el tipo de personal (en relación de dependencia o autónomo) y si hace trabajos de riesgo o es un puesto gastronómico.',
        image: img.empresaNueva,
        spot: atTall(1012, 311),
      },
      {
        title: 'Marcá los días de entrada',
        body: 'Elegí qué días entra en el armado, el evento y el desarme. Se copian a cada persona y vehículo que cargues. Sin días marcados, la entrada vale todos los días.',
        image: img.empresaNueva,
        spot: atTall(1010, 630),
      },
    ],
    notes: [
      'Los documentos que se piden dependen de lo que marques: relación de dependencia (CAT, 931, ART, seguro de vida), autónomo (constancia de AFIP, comprobante de pago, accidentes personales), trabajos de riesgo (seguridad e higiene, aviso de obra, capacitación, EPP) y gastronomía (responsabilidad civil, habilitación, libreta sanitaria).',
      'Cargá también al responsable en el predio: su nombre y su teléfono aparecen en Control de acceso.',
    ],
    related: ['empresa', 'control', 'asistencia'],
  },
  {
    slug: 'empresa',
    group: 'personal',
    toolPath: 'personal',
    title: 'Ficha de la empresa',
    summary: 'Personal, vehículos y documentación de una empresa, con los días en que puede entrar cada uno.',
    location: 'Personal y vehículos → Empresas → una empresa',
    access: 'Dueño y equipo con permiso de Personal y vehículos',
    steps: [
      {
        title: 'El resumen de la empresa',
        body: 'Arriba están el personal cargado, los vehículos, cuánta documentación presentó y los días en que vale la entrada. Si hay alguien bloqueado, aparece un aviso.',
        image: img.empresa,
        spot: atTall(1257, 194),
      },
      {
        title: 'Cargá al personal',
        body: 'En Personal tocá “Agregar persona”, o “Cargar desde archivo” para leer con AI a todas las que figuran en una póliza, una nómina o un Excel: revisá los nombres y DNI y confirmá. Si el archivo trae la fecha de nacimiento, la edad o el vencimiento del DNI o del carnet, también se guardan en la ficha. Quedan pendientes hasta que Nubapay los apruebe. Cada fila muestra el DNI, el seguro, los días de entrada y los documentos subidos.',
        image: img.empresa,
        spot: atTall(1306, 510),
      },
      {
        title: 'Completá los datos de cada persona',
        body: 'Apellido y nombre, DNI, puesto y aseguradora. Los días vienen de la empresa; cambialos solo si esa persona entra otros días. “Bloquear ingreso” le impide entrar aunque tenga todo en orden.',
        image: img.persona,
        spot: atTall(1067, 489),
      },
      {
        title: 'Autorizá los vehículos',
        body: 'En Vehículos cargá la patente, la marca y el modelo, el color y el seguro, o tocá “Cargar desde archivo” para leerlos de una póliza o un Excel. En la puerta se buscan por patente.',
        image: img.vehiculos,
        spot: at(1305, 296),
      },
      {
        title: 'Subí la documentación',
        body: 'En Documentación subí cada archivo y, si vence, su fecha. Lo que subís acá vale para todo el personal; si una persona tiene un documento propio, subilo desde su ficha.',
        image: img.documentacion,
        spot: at(1272, 383),
      },
    ],
    notes: [
      'Un documento vencido no impide la entrada. En Control de acceso aparece como observación y lo decide quien está en la puerta.',
      'En la pestaña Datos editás la razón social, el responsable y los días. Desde el menú de tres puntos podés eliminar la empresa con todo su personal y sus vehículos.',
      'Además de los documentos pedidos, podés adjuntar otros archivos para revisar, como un plano o una póliza extra. Esos archivos no cambian si la persona está habilitada.',
    ],
    related: ['personal', 'control', 'asistencia'],
  },
  {
    slug: 'asistencia',
    group: 'personal',
    toolPath: 'asistencia-personal',
    title: 'Asistencia del personal',
    summary: 'Quién del personal y qué vehículos ya entraron, por día y por etapa, según lo registrado en Control de acceso.',
    location: 'Personal y vehículos → Asistencia',
    access: 'Dueño y equipo con permiso de Personal y vehículos',
    steps: [
      {
        title: 'Las cifras',
        body: 'Cuántos asistieron del total y cuántos faltan, con el personal y los vehículos por separado.',
        image: img.asistencia,
        spot: at(479, 126),
      },
      {
        title: 'Filtrá por etapa, día, tipo o empresa',
        body: 'Podés elegir una etapa (armado, evento o desarme), un día, solo personas o solo vehículos, o una empresa. Las cifras de arriba se recalculan con el filtro.',
        image: img.asistencia,
        spot: at(725, 275),
      },
      {
        title: 'Encontrá a quién falta',
        body: 'Con “No asistieron” ves quién no pasó por la puerta. Cada fila muestra el último ingreso y cuántas veces entró.',
        image: img.asistencia,
        spot: at(632, 342),
      },
    ],
    notes: ['Cuenta como asistencia un ingreso registrado en Control de acceso. Los rechazos no cuentan.'],
    related: ['control', 'personal'],
  },
  {
    slug: 'formulario',
    group: 'ajustes',
    toolPath: 'formulario',
    title: 'Formulario de registro',
    summary: 'Qué datos le pedís a cada persona que se acredita: campos fijos, preguntas propias, opciones y orden.',
    location: 'Configuración → Formulario',
    access: 'Dueño y equipo con permiso de Administración',
    steps: [
      {
        title: 'Revisá los campos fijos',
        body: 'Nombre y email siempre se piden (tienen un candado): el QR llega a ese email. Apellido, Organización y Celular se pueden ocultar con el ojo o hacer opcionales, y a todos les podés cambiar el título.',
        image: img.formulario,
        spot: at(1165, 245),
      },
      {
        title: 'Ocultá lo que no uses',
        body: 'El ojo saca el campo del formulario sin borrarlo. Las flechas cambian el orden y el tacho borra las preguntas propias.',
        image: img.formulario,
        spot: at(1164, 395),
      },
      {
        title: 'Editá una pregunta',
        body: 'Tocá un campo para abrirlo. Ahí cambiás el título, sumás un texto de ayuda, agregás o quitás opciones y elegís si es obligatorio o si permite marcar varias.',
        image: img.campo,
        spot: at(558, 556),
      },
      {
        title: 'Sumá campos',
        body: 'Con “Agregar campo” elegís el tipo: texto corto o largo, opción única, opción múltiple, casilla (para aceptar términos), número o fecha.',
        image: img.campoNuevo,
        spot: at(962, 514),
      },
      {
        title: 'Mirá la vista previa y guardá',
        body: '“Vista previa” abre el formulario como lo ve la gente. Cuando termines, guardá con la barra de abajo.',
        image: img.formulario,
        spot: at(1201, 118),
      },
    ],
    notes: [
      'Si ya hay registrados y borrás o cambiás un campo, sus respuestas anteriores pueden dejar de verse en la lista.',
      'Los campos de opción y de casilla aparecen como filtros en Asistentes, por ejemplo para ver solo un perfil o un día.',
      'Si tu cuenta tiene WhatsApp activo, quien cargue su celular puede elegir recibir el QR también por WhatsApp.',
    ],
    tips: ['Una pregunta de opción múltiple con los días del evento te ayuda a saber cuánta gente esperar cada día.'],
    related: ['registro', 'asistentes', 'evento'],
  },
  {
    slug: 'evento',
    group: 'ajustes',
    toolPath: 'evento',
    title: 'Configuración del evento',
    summary: 'El link del formulario, la portada, la fecha, el lugar, las redes, el cupo y el mensaje que ve la gente al registrarse.',
    location: 'Configuración → Evento',
    access: 'Dueño y equipo con permiso de Administración',
    steps: [
      {
        title: 'Abrí o cerrá el registro',
        body: '“Recibir registros” prende o apaga el formulario. Con el registro cerrado, la página muestra un aviso y no acepta registros nuevos. Los QR que ya se mandaron siguen valiendo.',
        image: img.evento,
        spot: at(1288, 190),
      },
      {
        title: 'Compartí el link',
        body: 'Copiá el link o abrilo para ver el formulario como lo ve la gente. “Ver formulario”, arriba a la derecha en todo el panel, lo abre también.',
        image: img.evento,
        spot: at(1264, 263),
      },
      {
        title: 'Elegí el identificador',
        body: 'Es el final del link (por ejemplo, /acreditacion/expo-industria-2026). Cambialo antes de compartirlo, porque si lo cambiás después el link viejo deja de funcionar.',
        image: img.evento,
        spot: at(1062, 387),
      },
      {
        title: 'Subí la portada y contá de qué se trata',
        body: 'La portada y la descripción son lo primero que ve la gente al abrir el formulario. Más abajo cargás cuándo empieza y termina, el lugar, la dirección y el link de Google Maps.',
        image: img.evento,
        spot: at(1009, 546),
      },
      {
        title: 'Sumá las redes, el cupo y el mensaje final',
        body: 'Las redes salen como botones en la página. Si ponés cupo, el formulario se cierra solo al llenarse. El mensaje al registrarse aparece junto al QR: usalo para decir cómo llegar o a qué hora conviene venir.',
        image: img.eventoRegistro,
        spot: at(810, 417),
      },
    ],
    notes: [
      'Los cambios se guardan con la barra que aparece abajo al editar.',
      'Con “Acreditar sin QR”, quien se registra recibe un email de confirmación sin QR, el formulario suma el DNI (opcional) y la Lista de asistencia reemplaza al Escáner.',
      'Si tu cuenta tiene WhatsApp activo y mostrás el campo Celular, la gente puede pedir el QR también por WhatsApp. Si no, el QR llega por email.',
      'En “Avisos por SMS” elegís hasta 5 celulares, cada cuántos minutos (10 o más), qué días y en qué horario: reciben un SMS con el porcentaje de asistencia. Después del último día se apaga solo.',
      'Al final de la página está “Eliminar evento”: borra el evento, el formulario y todos los registros, y no se puede deshacer.',
    ],
    related: ['formulario', 'registro', 'eventos'],
  },
  {
    slug: 'equipo',
    group: 'ajustes',
    toolPath: 'equipo',
    title: 'Equipo de acreditación',
    summary: 'Invitá a quienes trabajan en la puerta y en la organización, cada uno con las secciones que necesita.',
    location: 'Configuración → Equipo',
    access: 'Dueño y equipo con permiso de Administración',
    steps: [
      {
        title: 'Los permisos de cada uno',
        body: 'La tabla muestra qué puede usar cada integrante: Escáner, Asistentes (lista y resumen), Control de acceso, Administración (formulario, evento y equipo) y Personal y vehículos.',
        image: img.equipo,
        spot: at(1193, 183),
      },
      {
        title: 'Invitá a alguien',
        body: 'Tocá “Invitar integrante”, poné su nombre y email y elegí un puesto: Acreditación (escanea QR), Control de acceso (DNI y patentes) o Administración (todo). Después ajustás cada herramienta.',
        image: img.equipoInvitar,
        spot: at(1333, 258),
      },
    ],
    notes: [
      'Si es nuevo en Nubapay, le llega un mail con el acceso. Al entrar ve solo las secciones que le diste.',
      'Es el mismo equipo que en un evento con venta, así que quien ya trabaja con vos entra con su cuenta de siempre.',
    ],
    related: ['control', 'escaner'],
  },
  {
    slug: 'registro',
    group: 'asistente',
    title: 'Lo que ve el asistente',
    summary: 'El recorrido de quien se acredita: abre el link, completa el formulario y recibe su QR.',
    location: 'El link del formulario',
    access: 'Cualquier persona con el link',
    steps: [
      {
        title: 'Abre el link',
        body: 'Ve la portada, el nombre del evento, la fecha, el lugar con el link al mapa, la descripción y los botones de tus redes.',
        image: img.publico,
      },
      {
        title: 'Completa sus datos',
        body: 'Completa los campos que armaste en Formulario. Si mostrás el celular y tu cuenta tiene WhatsApp, puede pedir el QR también por ahí.',
        image: img.publicoForm,
      },
      {
        title: 'Recibe su QR',
        body: 'Al confirmar ve su QR en pantalla, puede descargarlo en PDF y le llega por email. Abajo aparece el mensaje que escribiste en Evento.',
        image: img.publicoListo,
      },
    ],
    notes: [
      'Con el registro cerrado o el cupo lleno, la página muestra un aviso en lugar del formulario.',
      'Si alguien perdió el mail, desde Asistentes le reenviás el QR o descargás su PDF.',
    ],
    related: ['formulario', 'evento', 'escaner'],
  },
]
