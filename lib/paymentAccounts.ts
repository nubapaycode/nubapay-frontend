import { authHeadersJson } from '@/lib/authSession'
import { eventsPaths } from '@/lib/api'
import { browserFetch } from '@/lib/browserFetch'

/** Pasarelas que admiten varias cuentas con tope. */
export type PaymentAccountProvider = 'mp' | 'sipago'

/** Una cuenta de cobro. `id === 'primary'` es la cuenta principal (la de Métodos de pago). */
export type PaymentAccount = {
  id: string
  is_primary: boolean
  label: string
  /** Tope en pesos. `null` = sin tope. */
  cap_amount: number | null
  /** Cobrado: pagos aprobados + links pendientes recientes. */
  used_amount: number
  is_active: boolean
  connected: boolean
  /** Solo Mercado Pago: si tiene clave pública (para cobrar con tarjeta en el sitio). */
  has_public_key: boolean | null
  /** La cuenta que va a recibir el próximo cobro. */
  is_current: boolean
  can_delete: boolean
}

export type PaymentAccountsProvider = {
  provider: PaymentAccountProvider
  label: string
  primary_connected: boolean
  /** Todas las cuentas tienen tope y llegaron: se sigue cobrando con la última. */
  all_full: boolean
  accounts: PaymentAccount[]
}

export type PaymentAccountsData = {
  providers: PaymentAccountsProvider[]
  pending_hold_minutes: number
}

export type NewPaymentAccount = {
  provider: PaymentAccountProvider
  label: string
  cap_amount: string | null
  mp_access_token?: string
  mp_public_key?: string
  sipago_client_id?: string
  sipago_client_secret?: string
}

export type PaymentAccountPatch = {
  label?: string
  cap_amount?: string | null
  is_active?: boolean
  mp_access_token?: string
  mp_public_key?: string
  sipago_client_id?: string
  sipago_client_secret?: string
}

type Result<T> = { ok: true; data: T } | { ok: false; error: string; field?: string }

const OFFLINE = 'No se pudo conectar con el servidor. Revisá tu conexión.'

const path = (eventId: string, rest = '') => eventsPaths.workspace(eventId, `payment-accounts${rest}`)

export async function fetchPaymentAccounts(eventId: string): Promise<Result<PaymentAccountsData>> {
  try {
    const res = await browserFetch(path(eventId), { headers: authHeadersJson() })
    const body = (await res.json().catch(() => ({}))) as Partial<PaymentAccountsData> & { error?: string }
    if (!res.ok) return { ok: false, error: body.error ?? 'No se pudieron cargar las cuentas' }
    return {
      ok: true,
      data: { providers: body.providers ?? [], pending_hold_minutes: body.pending_hold_minutes ?? 30 },
    }
  } catch {
    return { ok: false, error: OFFLINE }
  }
}

/** Todas las escrituras devuelven el resumen actualizado de la pasarela tocada. */
async function send(url: string, method: string, payload?: unknown): Promise<Result<PaymentAccountsProvider>> {
  try {
    const res = await browserFetch(url, {
      method,
      headers: authHeadersJson(),
      body: payload === undefined ? undefined : JSON.stringify(payload),
    })
    const body = (await res.json().catch(() => ({}))) as Partial<PaymentAccountsProvider> & {
      error?: string
      field?: string
    }
    if (!res.ok) return { ok: false, error: body.error ?? 'No se pudo guardar', field: body.field }
    return { ok: true, data: body as PaymentAccountsProvider }
  } catch {
    return { ok: false, error: OFFLINE }
  }
}

export function setPrimaryCap(eventId: string, provider: PaymentAccountProvider, capAmount: string | null) {
  return send(path(eventId, '/primary'), 'PATCH', { provider, cap_amount: capAmount })
}

export function createPaymentAccount(eventId: string, account: NewPaymentAccount) {
  return send(path(eventId), 'POST', account)
}

export function updatePaymentAccount(eventId: string, accountId: string, patch: PaymentAccountPatch) {
  return send(path(eventId, `/${accountId}`), 'PATCH', patch)
}

export function deletePaymentAccount(eventId: string, accountId: string) {
  return send(path(eventId, `/${accountId}`), 'DELETE')
}

export function reorderPaymentAccounts(eventId: string, provider: PaymentAccountProvider, ids: string[]) {
  return send(path(eventId, '/reorder'), 'POST', { provider, ids })
}

/**
 * Pasa lo que escribe la persona ("1.500.000", "2500,50", "$ 300000") al formato que acepta el backend
 * ("1500000", "2500.50"). Vacío = sin tope (`null`). Devuelve `undefined` si no es un monto.
 */
export function normalizeCapInput(raw: string): string | null | undefined {
  const trimmed = raw.replace(/[$\s]/g, '')
  if (!trimmed) return null
  // Formato argentino: el punto separa miles y la coma, decimales.
  const normalized = trimmed.replace(/\./g, '').replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return undefined
  if (Number(normalized) <= 0) return undefined
  return normalized
}
