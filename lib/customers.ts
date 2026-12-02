import { eventsPaths } from '@/lib/api'
import { authHeadersJson } from '@/lib/authSession'
import { browserFetch } from '@/lib/browserFetch'

/** Una persona que compró en el evento (una fila por email), con lo último que cargó y el resumen de sus compras. */
export type Customer = {
  email: string
  name: string | null
  phone: string | null
  dni: string | null
  /** female | male | other | undisclosed (solo si el organizador pide el dato). */
  gender: string | null
  /** "YYYY-MM-DD". */
  birth_date: string | null
  age: number | null
  plates: string[]
  orders_count: number
  courtesies_count: number
  units: number
  total_paid: number
  first_purchase_at: string | null
  last_purchase_at: string | null
  whatsapp_opt_in: boolean
  /** Solo en el estacionamiento: eventos en los que compró. */
  events?: string[]
}

export const GENDER_LABEL: Record<string, string> = {
  female: 'Femenino',
  male: 'Masculino',
  other: 'Otro',
  undisclosed: 'Prefiero no decir',
}

type Result<T> = { ok: true; data: T } | { ok: false; error: string }

function customersUrl(eventId: string, sub: string, query: Record<string, string | number | undefined>) {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== '') q.set(k, String(v))
  const s = q.toString()
  return `${eventsPaths.workspace(eventId, sub)}${s ? `?${s}` : ''}`
}

/** Clientes paginados, más recientes primero. `q` busca por email, nombre, teléfono o DNI. */
export async function fetchCustomers(
  eventId: string,
  params: { q?: string; page?: number; pageSize?: number } = {},
): Promise<Result<{ customers: Customer[]; total: number }>> {
  try {
    const res = await browserFetch(
      customersUrl(eventId, 'customers', { q: params.q?.trim(), page: params.page, page_size: params.pageSize }),
      { headers: authHeadersJson() },
    )
    const body = (await res.json().catch(() => ({}))) as {
      customers?: Customer[]
      pagination?: { total?: number }
      error?: string
    }
    if (!res.ok) return { ok: false, error: body.error ?? 'No se pudieron cargar los clientes' }
    const customers = body.customers ?? []
    return { ok: true, data: { customers, total: body.pagination?.total ?? customers.length } }
  } catch {
    return { ok: false, error: 'No se pudo conectar con el servidor. Revisá tu conexión.' }
  }
}

/** Descarga el CSV de clientes (misma búsqueda que el listado). Va por fetch porque el endpoint pide el token. */
export async function downloadCustomersCsv(eventId: string, q?: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const res = await browserFetch(customersUrl(eventId, 'customers/export', { q: q?.trim() }), {
      headers: authHeadersJson(),
    })
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string }
      return { ok: false, error: body.error ?? 'No se pudo exportar' }
    }
    const blob = await res.blob()
    const disposition = res.headers.get('Content-Disposition') ?? ''
    const stamp = new Date().toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-')
    const filename = /filename="([^"]+)"/.exec(disposition)?.[1] ?? `clientes-${stamp}.csv`
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    return { ok: true }
  } catch {
    return { ok: false, error: 'No se pudo conectar con el servidor. Revisá tu conexión.' }
  }
}
