import { type DoorAttendee, type FormField } from '@/lib/accreditation'

/** Para comparar nombres sin mirar mayúsculas ni tildes. */
export const foldName = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/** "Representante", "Representantes", "Representante 2", "Repres. legal", "Apoderado", "Suplente"… */
const NAMES = /\b(repres|representa|apoderad|suplent|reemplaz)/
/** Datos del representante que no son su nombre ("DNI del representante", "Cantidad de representantes"). */
const OTHER_DATA = /\b(dni|documento|cuit|cuil|tel|telefono|cel|celular|whatsapp|mail|email|e-mail|correo|cantidad|cant|numero|nro|fecha|cargo|empresa|firma)\b/

/** Columnas del evento con nombres de representantes. */
export function representativeFields(fields: FormField[]): FormField[] {
  return fields.filter(f => {
    if (f.builtin || !['text', 'textarea', 'choice'].includes(f.type)) return false
    const label = foldName(f.label)
    return NAMES.test(label) && !OTHER_DATA.test(label)
  })
}

/** Una celda puede traer varios: "Ana Paz, Leo Ruiz y Bruno Díaz", uno por línea, con barras… */
function splitNames(text: string): string[] {
  const strong = /[\n\r;/|]+/
  // Con otro separador, la coma es parte del nombre: "Paz, Ana / Ruiz, Leo".
  const parts = strong.test(text) ? text.split(strong) : text.split(',')
  return parts.flatMap(p => p.split(/\s+(?:y|e|&|\+|-|–)\s+/i)).map(p => p.replace(/^\s*(?:\d+\s*[.)°º-]+|[-•*])\s*/, '').replace(/\s+/g, ' ').trim())
}

/** Los representantes de una persona, sin repetir. Los ya elegidos siguen aunque cambie la columna. */
export function representativesOf(a: Pick<DoorAttendee, 'answers'> & Partial<Pick<DoorAttendee, 'entered_by'>>, fields: FormField[]): string[] {
  const names = new Map<string, string>()
  for (const f of fields) {
    const value = a.answers[f.key]
    const raw = Array.isArray(value) ? value : typeof value === 'string' ? splitNames(value) : []
    // Sin letras no es un nombre ("-", "0"); "no" o "ninguno" tampoco.
    for (const n of raw) if (/\p{L}/u.test(n) && !/^(no|si|ninguno|ninguna|n\/?a|s\/?d)$/.test(foldName(n)) && !names.has(foldName(n))) names.set(foldName(n), n)
  }
  for (const n of a.entered_by ?? []) if (!names.has(foldName(n))) names.set(foldName(n), n)
  return [...names.values()]
}
