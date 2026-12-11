import type { DayPhases, Phase } from '@/lib/accreditationRoster'

/**
 * Asistencia de la nómina (backend: GET /attendance). Asistió = tiene un ingreso registrado en el
 * control de acceso; los rechazos no cuentan.
 */

export type AttendanceEntry = { day: string; first_at: string; last_at: string; count: number }
export type AttendanceRow = {
  type: 'person' | 'vehicle'
  id: string
  /** Nombre o patente. */
  label: string
  /** DNI o marca / modelo. */
  detail: string | null
  /** Puesto o color. */
  extra: string | null
  contractor_id: string
  contractor: string | null
  day_phases: DayPhases
  blocked: boolean
  entries: AttendanceEntry[]
}

export type AttendanceFilter = {
  type?: AttendanceRow['type']
  phase?: Phase
  day?: string
  contractorId?: string
  q?: string
}

export type AttendanceResult = AttendanceRow & {
  attended: boolean
  /** Los ingresos que cuentan para el filtro. */
  matched: AttendanceEntry[]
}

/** Fechas cargadas en la nómina (de una etapa, si se pide) y las que ya tienen ingresos. */
export function attendanceDays(rows: AttendanceRow[], phase?: Phase): string[] {
  const days = new Set<string>()
  for (const r of rows) {
    for (const [d, phases] of Object.entries(r.day_phases)) if (!phase || phases.includes(phase)) days.add(d)
    if (!phase) for (const e of r.entries) days.add(e.day)
  }
  return Array.from(days).sort()
}

const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

/**
 * Quién se esperaba según el filtro y si asistió. Con una fecha o etapa elegida se listan los que tienen
 * entrada para esos días (sin fechas cargadas vale todos) y los que entraron igual ese día.
 */
export function filterAttendance(rows: AttendanceRow[], f: AttendanceFilter): AttendanceResult[] {
  const q = plain(f.q?.trim() ?? '')
  const digits = q.replace(/[.\s-]/g, '')
  const phaseDays = f.phase ? attendanceDays(rows, f.phase) : []
  const out: AttendanceResult[] = []
  for (const r of rows) {
    if (f.type && r.type !== f.type) continue
    if (f.contractorId && r.contractor_id !== f.contractorId) continue
    if (q) {
      const text = plain([r.label, r.detail, r.extra, r.contractor].filter(Boolean).join(' '))
      const compact = plain(`${r.label} ${r.detail ?? ''}`).replace(/[.\s-]/g, '')
      if (!text.includes(q) && !(digits.length > 0 && compact.includes(digits))) continue
    }
    if (!f.day && !f.phase) {
      out.push({ ...r, attended: r.entries.length > 0, matched: r.entries })
      continue
    }
    const own = Object.entries(r.day_phases)
    const valid =
      own.length === 0
        ? f.phase
          ? phaseDays
          : [f.day as string]
        : own.filter(([, phases]) => !f.phase || phases.includes(f.phase)).map(([d]) => d)
    const days = f.day ? valid.filter(d => d === f.day) : valid
    const matched = r.entries.filter(e => (f.day && !f.phase ? e.day === f.day : days.includes(e.day)))
    if (days.length === 0 && matched.length === 0) continue
    out.push({ ...r, attended: matched.length > 0, matched })
  }
  return out
}
