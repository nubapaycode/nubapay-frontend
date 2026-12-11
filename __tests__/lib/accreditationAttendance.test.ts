import { attendanceDays, filterAttendance, type AttendanceRow } from '@/lib/accreditationAttendance'

const entry = (day: string) => ({ day, first_at: `${day}T15:00:00Z`, last_at: `${day}T15:00:00Z`, count: 1 })
const row = (id: string, over: Partial<AttendanceRow> = {}): AttendanceRow => ({
  type: 'person',
  id,
  label: id,
  detail: null,
  extra: null,
  contractor_id: 'c1',
  contractor: 'Sonido Norte',
  day_phases: {},
  blocked: false,
  entries: [],
  ...over,
})

const rows = [
  row('Gómez, Ana', { detail: '30123456', day_phases: { '2026-12-15': ['setup'], '2026-12-16': ['event'] }, entries: [entry('2026-12-15')] }),
  row('López', { day_phases: { '2026-12-16': ['event', 'teardown'] } }),
  row('Sin fechas', { entries: [entry('2026-12-16')] }),
  row('AB123CD', { type: 'vehicle', contractor_id: 'c2', day_phases: { '2026-12-17': ['teardown'] }, entries: [entry('2026-12-16')] }),
]
const show = (r: ReturnType<typeof filterAttendance>) => r.map(x => [x.label, x.attended])

describe('filterAttendance', () => {
  it('sin filtros asistió quien tiene algún ingreso', () => {
    expect(show(filterAttendance(rows, {}))).toEqual([['Gómez, Ana', true], ['López', false], ['Sin fechas', true], ['AB123CD', true]])
  })
  it('por día: los esperados ese día y los que entraron igual', () => {
    expect(show(filterAttendance(rows, { day: '2026-12-16' }))).toEqual([['Gómez, Ana', false], ['López', false], ['Sin fechas', true], ['AB123CD', true]])
    expect(show(filterAttendance(rows, { day: '2026-12-15' }))).toEqual([['Gómez, Ana', true], ['Sin fechas', false]])
  })
  it('por etapa: solo cuentan los ingresos en los días de esa etapa', () => {
    expect(show(filterAttendance(rows, { phase: 'setup' }))).toEqual([['Gómez, Ana', true], ['Sin fechas', false]])
    expect(show(filterAttendance(rows, { phase: 'teardown' }))).toEqual([['López', false], ['Sin fechas', true], ['AB123CD', false]])
  })
  it('por etapa y día', () => {
    expect(show(filterAttendance(rows, { phase: 'teardown', day: '2026-12-17' }))).toEqual([['Sin fechas', false], ['AB123CD', false]])
  })
  it('busca sin tildes y por DNI con puntos, y filtra por empresa y tipo', () => {
    expect(show(filterAttendance(rows, { q: 'gomez' }))).toEqual([['Gómez, Ana', true]])
    expect(show(filterAttendance(rows, { q: '30.123' }))).toEqual([['Gómez, Ana', true]])
    expect(show(filterAttendance(rows, { contractorId: 'c2' }))).toEqual([['AB123CD', true]])
    expect(filterAttendance(rows, { type: 'person' })).toHaveLength(3)
  })
  it('lista los días de la nómina', () => {
    expect(attendanceDays(rows)).toEqual(['2026-12-15', '2026-12-16', '2026-12-17'])
    expect(attendanceDays(rows, 'teardown')).toEqual(['2026-12-16', '2026-12-17'])
  })
})
