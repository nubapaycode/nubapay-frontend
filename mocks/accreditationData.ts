/**
 * Datos de prueba del panel de acreditaciones (`/acreditaciones`), para desarrollo sin backend y para
 * sacar las capturas de `/documentacion`. Se activan con `MOCK_ACCREDITATION=true` (el usuario demo suma
 * el módulo `accreditation`).
 */

export const MOCK_ACC_EVENT_ID = 'bbbbbbbb-0000-0000-0000-000000000002'
export const MOCK_ACC_SLUG = 'expo-industria-2026'

/** Hoy en los datos: segundo día del evento. */
const TODAY = '2026-12-13'

const fields = [
  { key: 'first_name', type: 'text', label: 'Nombre', required: true, builtin: true },
  { key: 'last_name', type: 'text', label: 'Apellido', required: true, builtin: true },
  { key: 'organization', type: 'text', label: 'Organización', required: true, builtin: true },
  { key: 'email', type: 'text', label: 'Email', required: true, builtin: true },
  { key: 'phone', type: 'text', label: 'Celular', required: false, builtin: true },
  { key: 'cargo', type: 'text', label: 'Cargo', required: true, help: 'Como querés que figure en tu credencial' },
  { key: 'perfil', type: 'choice', label: 'Perfil', required: true, options: ['Expositor', 'Visitante profesional', 'Prensa', 'Proveedor'] },
  { key: 'dias', type: 'choice', label: '¿Qué días vas a asistir?', required: true, multiple: true, options: ['Viernes 12', 'Sábado 13', 'Domingo 14'] },
  { key: 'terminos', type: 'checkbox', label: 'Acepto los términos y la política de privacidad', required: true },
]

const socials = {
  website: 'https://expoindustria.com.ar',
  instagram: '@expoindustria',
  linkedin: 'linkedin.com/company/expoindustria',
  whatsapp: '+54 9 11 5555 0101',
}

export const mockAccEvent = {
  id: MOCK_ACC_EVENT_ID,
  name: 'Expo Industria 2026',
  slug: MOCK_ACC_SLUG,
  description:
    'Tres días de exposición de maquinaria, automatización y servicios para la industria. Acreditate gratis y recibí tu QR para entrar sin hacer fila.',
  cover_image_url: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1600&q=80',
  starts_at: '2026-12-12T10:00:00-03:00',
  ends_at: '2026-12-14T20:00:00-03:00',
  status: 'active',
  is_active: true,
  accepting: true,
  venue: 'Centro de Convenciones',
  counts: { registered: 1248, checked_in: 812 },
  created_at: '2026-10-02T12:00:00-03:00',
  capacity: 1500,
  whatsapp_enabled: true,
  membership: 'owner',
  tools: null,
  config: {
    accepting: true,
    fields,
    venue: 'Centro de Convenciones',
    address: 'Av. Figueroa Alcorta 2099, CABA',
    maps_url: 'https://maps.app.goo.gl/expo',
    socials,
    success_message: '¡Listo! Te esperamos. Mostrá el QR en la entrada, desde el celular o impreso.',
  },
}

export const mockAccEvents = [
  mockAccEvent,
  {
    ...mockAccEvent,
    id: 'bbbbbbbb-0000-0000-0000-000000000003',
    name: 'Congreso de Innovación Educativa',
    slug: 'congreso-innovacion-educativa',
    cover_image_url: 'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?w=1200&q=80',
    starts_at: '2027-03-18T09:00:00-03:00',
    venue: 'Auditorio Belgrano',
    counts: { registered: 342, checked_in: 0 },
  },
  {
    ...mockAccEvent,
    id: 'bbbbbbbb-0000-0000-0000-000000000004',
    name: 'Jornada de Seguridad Industrial',
    slug: 'jornada-seguridad-industrial',
    cover_image_url: 'https://images.unsplash.com/photo-1475721027785-f74eccf877e2?w=1200&q=80',
    starts_at: '2026-11-06T09:00:00-03:00',
    venue: 'Hotel Panamericano',
    status: 'finished',
    accepting: false,
    counts: { registered: 186, checked_in: 171 },
  },
  {
    ...mockAccEvent,
    id: 'bbbbbbbb-0000-0000-0000-000000000005',
    name: 'Encuentro de Proveedores 2027',
    slug: 'encuentro-proveedores-2027',
    cover_image_url: null,
    starts_at: null,
    venue: null,
    status: 'draft',
    accepting: false,
    counts: { registered: 0, checked_in: 0 },
  },
]

// ── Asistentes ────────────────────────────────────────────────────────────────

const people: [string, string, string, string, string][] = [
  ['Lucía', 'Fernández', 'Grupo Techint', 'Jefa de compras', 'Visitante profesional'],
  ['Martín', 'Rodríguez', 'Siemens Argentina', 'Gerente comercial', 'Expositor'],
  ['Camila', 'González', 'La Nación', 'Periodista', 'Prensa'],
  ['Santiago', 'López', 'Metalúrgica Del Sur', 'Director', 'Visitante profesional'],
  ['Valentina', 'Martínez', 'ABB', 'Ingeniera de ventas', 'Expositor'],
  ['Joaquín', 'Pérez', 'Arcor', 'Responsable de planta', 'Visitante profesional'],
  ['Sofía', 'Gómez', 'Festo', 'Marketing', 'Expositor'],
  ['Tomás', 'Díaz', 'Logística Andina', 'Socio gerente', 'Proveedor'],
  ['Florencia', 'Sánchez', 'Infobae', 'Fotógrafa', 'Prensa'],
  ['Matías', 'Romero', 'Ternium', 'Ingeniero de procesos', 'Visitante profesional'],
  ['Agustina', 'Torres', 'Schneider Electric', 'Key account', 'Expositor'],
  ['Nicolás', 'Álvarez', 'Pampa Energía', 'Analista', 'Visitante profesional'],
  ['Julieta', 'Ruiz', 'Bosch', 'Product manager', 'Expositor'],
  ['Federico', 'Castro', 'Transportes Ríos', 'Dueño', 'Proveedor'],
]

export const mockAttendees = people.map(([first, last, org, cargo, perfil], i) => {
  const checked = i % 3 !== 2
  const hour = 10 + (i % 6)
  const min = String((i * 7) % 60).padStart(2, '0')
  return {
    id: `reg-${i + 1}`,
    order_id: `acc0000${i}-0000-4000-8000-00000000000${i % 10}`,
    order_number: 1248 - i,
    first_name: first,
    last_name: last,
    organization: org,
    email: `${first.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')}.${last.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')}@${org.split(' ')[0].toLowerCase()}.com`,
    phone: i % 2 === 0 ? `+54 9 11 ${4100 + i * 13} ${2200 + i * 31}` : null,
    answers: {
      cargo,
      perfil,
      dias: i % 4 === 0 ? ['Viernes 12', 'Sábado 13', 'Domingo 14'] : i % 4 === 1 ? ['Sábado 13'] : ['Viernes 12', 'Sábado 13'],
      terminos: true,
    },
    whatsapp: i % 4 === 0,
    checked_in: checked,
    checked_in_at: checked ? `2026-12-${i % 2 ? '12' : '13'}T${hour}:${min}:00-03:00` : null,
    cancelled: false,
    created_at: `2026-${i < 5 ? '12-0' + (i + 2) : '11-' + (10 + i)}T${hour}:${min}:00-03:00`,
  }
})

export const mockAccSummary = {
  today: TODAY,
  counts: { registered: 1248, checked_in: 812, cancelled: 14, whatsapp: 386 },
  capacity: 1500,
  by_day: [
    { day: '2026-12-07', registered: 58, checked_in: 0 },
    { day: '2026-12-08', registered: 74, checked_in: 0 },
    { day: '2026-12-09', registered: 91, checked_in: 0 },
    { day: '2026-12-10', registered: 132, checked_in: 0 },
    { day: '2026-12-11', registered: 168, checked_in: 0 },
    { day: '2026-12-12', registered: 96, checked_in: 437 },
    { day: '2026-12-13', registered: 41, checked_in: 375 },
  ],
  hours: {
    day: TODAY,
    counts: [0, 0, 0, 0, 0, 0, 0, 0, 0, 12, 96, 84, 61, 38, 44, 52, 41, 28, 13, 6, 0, 0, 0, 0],
  },
  organizations: [
    { name: 'Siemens Argentina', registered: 64, checked_in: 51 },
    { name: 'Grupo Techint', registered: 58, checked_in: 40 },
    { name: 'ABB', registered: 41, checked_in: 33 },
    { name: 'Schneider Electric', registered: 37, checked_in: 22 },
    { name: 'Arcor', registered: 29, checked_in: 18 },
  ],
  organizations_total: 214,
  recent: mockAttendees
    .filter(a => a.checked_in)
    .slice(0, 6)
    .map((a, i) => ({ name: `${a.first_name} ${a.last_name}`, organization: a.organization, at: `${TODAY}T13:${String(52 - i * 4).padStart(2, '0')}:00-03:00` })),
}

export const mockPublicAccreditation = {
  event: {
    name: mockAccEvent.name,
    slug: mockAccEvent.slug,
    description: mockAccEvent.description,
    cover_image_url: mockAccEvent.cover_image_url,
    starts_at: mockAccEvent.starts_at,
    ends_at: mockAccEvent.ends_at,
    status: 'active',
    venue: mockAccEvent.config.venue,
    address: mockAccEvent.config.address,
    maps_url: mockAccEvent.config.maps_url,
    socials,
    success_message: mockAccEvent.config.success_message,
  },
  fields,
  accepting: true,
  full: false,
  whatsapp_available: true,
}

// ── Nómina: empresas, personal y vehículos ───────────────────────────────────

const SETUP = { '2026-12-10': ['setup'], '2026-12-11': ['setup'] }
const EVENT = { '2026-12-12': ['event'], '2026-12-13': ['event'], '2026-12-14': ['event'] }
const TEARDOWN = { '2026-12-15': ['teardown'] }
const ALL_DAYS = { ...SETUP, ...EVENT, ...TEARDOWN }

const DOCS: Record<string, { key: string; label: string }[]> = {
  employee: [
    { key: 'cat', label: 'Clave de alta temprana (CAT)' },
    { key: 'f931', label: 'Último formulario 931 (presentación y comprobante de pago)' },
    { key: 'art', label: 'ART con cláusula de no repetición' },
    { key: 'life_insurance', label: 'Seguro de vida obligatorio (con accidente in itinere)' },
  ],
  autonomous: [
    { key: 'afip', label: 'Constancia de inscripción en AFIP' },
    { key: 'payment_receipt', label: 'Último comprobante de pago' },
    { key: 'ap_insurance', label: 'Seguro de accidentes personales con cláusula de no repetición' },
  ],
  risk: [
    { key: 'hs_program', label: 'Programa de seguridad e higiene firmado por un profesional' },
    { key: 'work_notice', label: 'Aviso de inicio de obra' },
    { key: 'hs_training', label: 'Certificado de capacitación en seguridad e higiene (no mayor a 1 año)' },
    { key: 'epp', label: 'Entrega de elementos de protección personal (no mayor a 6 meses)' },
  ],
  gastronomic: [
    { key: 'rc_insurance', label: 'Seguro de responsabilidad civil del puesto' },
    { key: 'stall_permit', label: 'Habilitación del puesto' },
    { key: 'food_handler', label: 'Libreta sanitaria o carnet de manipulación de alimentos' },
  ],
}

type DocState = 'missing' | 'loaded' | 'expired'

function contractorDocs(kind: string, risk: boolean, gastro: boolean, states: Record<string, DocState> = {}) {
  const groups = [kind, ...(risk ? ['risk'] : []), ...(gastro ? ['gastronomic'] : [])]
  return groups.flatMap(group =>
    DOCS[group].map(d => {
      const state = states[d.key] ?? 'loaded'
      return {
        ...d,
        group,
        state,
        has_file: state !== 'missing',
        file_name: state === 'missing' ? null : `${d.key}.pdf`,
        note: null,
        expires_on: d.key === 'art' || d.key === 'ap_insurance' ? (state === 'expired' ? '2026-11-30' : '2027-06-30') : null,
      }
    }),
  )
}

function summary(docs: { state: string }[]) {
  const loaded = docs.filter(d => d.state === 'loaded').length
  return { total: docs.length, loaded, complete: docs.length > 0 && loaded === docs.length }
}

type ContractorSeed = {
  id: string
  business_name: string
  cuit: string
  task: string
  kind: 'employee' | 'autonomous'
  risk_work?: boolean
  gastronomic?: boolean
  manager: [string, string, string]
  days: Record<string, string[]>
  states?: Record<string, DocState>
  people: number
  vehicles: number
}

const SEEDS: ContractorSeed[] = [
  { id: 'ctr-1', business_name: 'Sonido Patagonia SRL', cuit: '30-71234567-8', task: 'Sonido e iluminación', kind: 'employee', risk_work: true,
    manager: ['Gustavo Herrera', '+54 9 11 4455 7788', 'gustavo@sonidopatagonia.com'], days: ALL_DAYS, people: 8, vehicles: 3 },
  { id: 'ctr-2', business_name: 'Montajes del Plata SA', cuit: '30-70987654-3', task: 'Armado de stands', kind: 'employee', risk_work: true,
    manager: ['Rubén Acosta', '+54 9 11 6123 4400', 'racosta@montajesdelplata.com'], days: { ...SETUP, ...TEARDOWN }, states: { epp: 'expired' }, people: 14, vehicles: 4 },
  { id: 'ctr-3', business_name: 'Sabores Urbanos', cuit: '20-28456123-9', task: 'Catering', kind: 'autonomous', gastronomic: true,
    manager: ['Carla Benítez', '+54 9 11 3011 9922', 'carla@saboresurbanos.com'], days: EVENT, states: { food_handler: 'missing' }, people: 6, vehicles: 1 },
  { id: 'ctr-4', business_name: 'Custodia Integral SA', cuit: '30-69874512-1', task: 'Seguridad', kind: 'employee',
    manager: ['Hernán Molina', '+54 9 11 5222 1010', 'hmolina@custodiaintegral.com'], days: ALL_DAYS, people: 12, vehicles: 2 },
  { id: 'ctr-5', business_name: 'Limpieza Total', cuit: '30-71555222-4', task: 'Limpieza', kind: 'employee',
    manager: ['Silvia Ortiz', '+54 9 11 4777 3030', 'silvia@limpiezatotal.com'], days: ALL_DAYS, states: { f931: 'missing' }, people: 9, vehicles: 1 },
  { id: 'ctr-6', business_name: 'Pantallas LED Norte', cuit: '30-71888999-2', task: 'Pantallas y streaming', kind: 'employee', risk_work: true,
    manager: ['Diego Vera', '+54 9 11 6000 4545', 'dvera@ledsnorte.com'], days: { ...SETUP, ...EVENT }, people: 5, vehicles: 2 },
]

const NAMES = [
  ['Pablo Ibarra', 'Técnico de sonido'], ['Marcos Quiroga', 'Iluminador'], ['Leandro Sosa', 'Rigger'], ['Emiliano Paz', 'Técnico de sonido'],
  ['Ariel Benítez', 'Asistente'], ['Cristian Luna', 'Chofer'], ['Gonzalo Ferreyra', 'Jefe de escenario'], ['Ramiro Godoy', 'Asistente'],
  ['Brenda Ojeda', 'Supervisora'], ['Iván Medina', 'Montajista'], ['Franco Cabrera', 'Montajista'], ['Lorena Ríos', 'Coordinadora'],
  ['Walter Núñez', 'Electricista'], ['Daniela Moyano', 'Montajista'],
]

const BRANDS = [
  ['Mercedes-Benz Sprinter', 'Blanco'], ['Ford Transit', 'Gris'], ['Iveco Daily', 'Blanco'], ['Renault Kangoo', 'Rojo'], ['Toyota Hilux', 'Negro'],
]

function makePeople(seed: ContractorSeed, docs: ReturnType<typeof contractorDocs>) {
  return Array.from({ length: seed.people }, (_, i) => {
    const [full_name, role] = NAMES[(i + seed.id.length * 3 + Number(seed.id.slice(-1))) % NAMES.length]
    const personDocs = docs.map(d => ({ ...d, source: d.state === 'missing' ? null : 'contractor' }))
    return {
      id: `${seed.id}-p${i + 1}`,
      contractor_id: seed.id,
      full_name,
      dni: String(28_456_000 + i * 731_219 + Number(seed.id.slice(-1)) * 1_002_003),
      role,
      insurance_type: seed.kind === 'employee' ? 'ART' : 'AP',
      insurer: seed.kind === 'employee' ? (i === 3 ? null : 'Prevención ART') : 'Federación Patronal',
      day_phases: seed.days,
      documents: personDocs,
      blocked: seed.id === 'ctr-1' && i === 6,
      notes: null,
      files: [],
    }
  })
}

function makeVehicles(seed: ContractorSeed) {
  return Array.from({ length: seed.vehicles }, (_, i) => {
    const [brand_model, color] = BRANDS[(i + Number(seed.id.slice(-1))) % BRANDS.length]
    const missing = seed.id === 'ctr-1' && i === 2
    return {
      id: `${seed.id}-v${i + 1}`,
      contractor_id: seed.id,
      brand_model,
      plate: ['AE 482 KD', 'AF 019 TR', 'AD 774 PL', 'AG 311 MZ', 'AC 905 BX'][(i + Number(seed.id.slice(-1))) % 5],
      color,
      insurer: 'La Segunda',
      insurance_doc: {
        state: missing ? 'missing' : 'loaded',
        file_name: missing ? null : 'poliza.pdf',
        has_file: !missing,
        note: null,
        expires_on: missing ? null : '2027-04-30',
      },
      day_phases: seed.days,
      blocked: false,
      notes: null,
      files: [],
    }
  })
}

export const mockContractors = SEEDS.map(seed => {
  const documents = contractorDocs(seed.kind, !!seed.risk_work, !!seed.gastronomic, seed.states)
  const peopleList = makePeople(seed, documents)
  const vehicleList = makeVehicles(seed)
  return {
    id: seed.id,
    business_name: seed.business_name,
    cuit: seed.cuit,
    task: seed.task,
    kind: seed.kind,
    risk_work: !!seed.risk_work,
    gastronomic: !!seed.gastronomic,
    manager_name: seed.manager[0],
    manager_phone: seed.manager[1],
    manager_email: seed.manager[2],
    notes: null,
    day_phases: seed.days,
    documents,
    docs_summary: summary(documents),
    counts: { people: seed.people, vehicles: seed.vehicles },
    created_at: '2026-11-20T10:00:00-03:00',
    people: peopleList,
    vehicles: vehicleList,
    files: seed.id === 'ctr-1'
      ? [{ id: 'file-1', subject_type: 'contractor', subject_id: seed.id, label: 'Plano de montaje del escenario', file_name: 'plano-escenario.pdf', content_type: 'application/pdf', size_bytes: 1_240_000, created_at: '2026-11-28T15:00:00-03:00' }]
      : [],
  }
})

export function mockRosterList(q: string) {
  const term = q.trim().toLowerCase()
  const list = mockContractors.filter(c =>
    !term ||
    `${c.business_name} ${c.cuit} ${c.task}`.toLowerCase().includes(term) ||
    c.people.some(p => p.full_name.toLowerCase().includes(term) || p.dni.includes(term)) ||
    c.vehicles.some(v => v.plate.replace(/\s/g, '').toLowerCase().includes(term.replace(/\s/g, ''))),
  )
  // La lista no trae el detalle (personal, vehículos ni archivos).
  const contractors = list.map(c => {
    const brief: Partial<typeof c> = { ...c }
    delete brief.people
    delete brief.vehicles
    delete brief.files
    return brief
  })
  return {
    contractors,
    totals: {
      contractors: mockContractors.length,
      complete: mockContractors.filter(c => c.docs_summary.complete).length,
      people: mockContractors.reduce((a, c) => a + c.counts.people, 0),
      vehicles: mockContractors.reduce((a, c) => a + c.counts.vehicles, 0),
    },
  }
}

// ── Asistencia y control de acceso ───────────────────────────────────────────

export function mockAttendance() {
  const rows = mockContractors.flatMap(c => [
    ...c.people.map((p, i) => ({
      type: 'person' as const,
      id: p.id,
      label: p.full_name,
      detail: p.dni,
      extra: p.role,
      contractor_id: c.id,
      contractor: c.business_name,
      day_phases: p.day_phases,
      blocked: p.blocked,
      entries: Object.keys(p.day_phases)
        .filter(d => d <= TODAY && (i + d.charCodeAt(9)) % 5 !== 0)
        .map(day => ({ day, first_at: `${day}T0${7 + (i % 3)}:${String(10 + i * 3).slice(-2)}:00-03:00`, last_at: `${day}T1${2 + (i % 4)}:05:00-03:00`, count: 1 + (i % 2) })),
    })),
    ...c.vehicles.map((v, i) => ({
      type: 'vehicle' as const,
      id: v.id,
      label: v.plate,
      detail: v.brand_model,
      extra: v.color,
      contractor_id: c.id,
      contractor: c.business_name,
      day_phases: v.day_phases,
      blocked: v.blocked,
      entries: Object.keys(v.day_phases)
        .filter(d => d <= TODAY && i % 2 === 0)
        .map(day => ({ day, first_at: `${day}T07:40:00-03:00`, last_at: `${day}T07:40:00-03:00`, count: 1 })),
    })),
  ])
  return { rows, today: TODAY }
}

function brief(c: (typeof mockContractors)[number]) {
  return {
    id: c.id, business_name: c.business_name, cuit: c.cuit, task: c.task, kind: c.kind,
    risk_work: c.risk_work, gastronomic: c.gastronomic, manager_name: c.manager_name, manager_phone: c.manager_phone,
  }
}

const DAY_LABEL = 'dom 13 dic'

export function mockCheck(q: string) {
  const term = q.replace(/[.\s-]/g, '').toLowerCase()
  const base = { today: TODAY, event_name: mockAccEvent.name }
  if (term.length < 3) return { ...base, results: [] }
  const results = mockContractors.flatMap(c => [
    ...c.people
      .filter(p => p.dni.includes(term) || p.full_name.toLowerCase().includes(q.toLowerCase()))
      .map(p => {
        const issues: { level: 'block' | 'warning'; text: string }[] = []
        if (p.blocked) issues.push({ level: 'block', text: 'Ingreso bloqueado por el organizador' })
        if (!p.day_phases[TODAY]) issues.push({ level: 'block', text: `Su entrada no es válida hoy (${DAY_LABEL}). Válida: armado y desarme` })
        p.documents.filter(d => d.state !== 'loaded').forEach(d => issues.push({ level: 'warning', text: `${d.label}: ${d.state === 'expired' ? 'vencido' : 'falta cargar'}` }))
        if (!p.insurer) issues.push({ level: 'warning', text: 'No tiene cargada la aseguradora (ART / AP)' })
        const verdict = issues.some(i => i.level === 'block') ? 'denied' : issues.length ? 'warning' : 'allowed'
        return {
          type: 'person', exact: p.dni === term, verdict, issues, contractor: brief(c), person: p,
          last_access: { decision: 'allowed', at: '2026-12-12T08:14:00-03:00', entries: 1 }, files: [], contractor_files: c.files,
        }
      }),
    ...c.vehicles
      .filter(v => v.plate.replace(/\s/g, '').toLowerCase().includes(term))
      .map(v => ({
        type: 'vehicle', exact: v.plate.replace(/\s/g, '').toLowerCase() === term, verdict: v.insurance_doc.state === 'loaded' ? 'allowed' : 'warning',
        issues: v.insurance_doc.state === 'loaded' ? [] : [{ level: 'warning', text: 'Seguro del vehículo: falta cargar' }],
        contractor: brief(c), vehicle: v, last_access: null, files: [], contractor_files: [],
      })),
  ])
  return { ...base, results }
}

export const mockAccessLog = mockContractors
  .flatMap(c => c.people.slice(0, 2).map(p => ({ p, c })))
  .slice(0, 7)
  .map(({ p, c }, i) => ({
    id: `log-${i}`,
    subject_type: 'person',
    subject_id: p.id,
    label: p.full_name,
    detail: p.dni,
    contractor: c.business_name,
    decision: i === 3 ? 'denied' : 'allowed',
    note: null,
    by: 'Diego Castro',
    at: `${TODAY}T0${9 - Math.floor(i / 3)}:${String(55 - i * 6).padStart(2, '0')}:00-03:00`,
  }))

export const mockAccStaff = (() => {
  const t = (o: Record<string, boolean>) => ({
    dashboard: false, storefront: false, products: false, scanner: false, orders: false, pickup_points: false,
    regrets: false, payments: false, courtesies: false, attendees: false, access_control: false, accreditation_admin: false, roster: false, ...o,
  })
  return [
    { id: 'acc-staff-1', user_id: 'u-11', email: 'puerta1@expoindustria.com', name: 'Diego Castro', role: 'Control de acceso', tools: t({ access_control: true, scanner: true }) },
    { id: 'acc-staff-2', user_id: 'u-12', email: 'acreditacion@expoindustria.com', name: 'Paula Acosta', role: 'Acreditación', tools: t({ scanner: true, attendees: true }) },
    { id: 'acc-staff-3', user_id: 'u-13', email: 'produccion@expoindustria.com', name: 'Martina Silva', role: 'Producción', tools: t({ attendees: true, roster: true }) },
    { id: 'acc-staff-4', user_id: 'u-14', email: 'admin@expoindustria.com', name: 'Lucas Herrera', role: 'Administración', tools: t({ scanner: true, attendees: true, access_control: true, accreditation_admin: true, roster: true }) },
  ]
})()
