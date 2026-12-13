'use client'

import { useConfirm } from '@/components/ui/ConfirmDialog'
import { AlertTriangle, ArrowDown, ArrowUp, ChevronRight, Pencil, Plus, Trash2, X } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'

import { OrganizerToolHeading } from '@/components/organizer/OrganizerToolHeading'
import { Spinner } from '@/components/ui/Spinner'
import { useToast } from '@/components/ui/Toast'
import {
  type PaymentAccount,
  type PaymentAccountProvider,
  type PaymentAccountsProvider,
  createPaymentAccount,
  deletePaymentAccount,
  fetchPaymentAccounts,
  normalizeCapInput,
  reorderPaymentAccounts,
  setPrimaryCap,
  updatePaymentAccount,
} from '@/lib/paymentAccounts'
import { cn, formatPrice } from '@/lib/utils'

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-[14px] text-gray-900 outline-none transition-[border-color,box-shadow] placeholder:text-gray-400 focus:border-gray-400 focus:shadow-[0_0_0_3px_rgba(17,24,39,0.06)]'
const primaryBtn =
  'inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-gray-900 px-4 text-[13px] font-semibold text-white transition-colors hover:bg-gray-800 disabled:opacity-50'
const ghostBtn =
  'inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-white px-4 text-[13px] font-semibold text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50'
const iconBtn =
  'inline-flex size-8 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 disabled:opacity-30 disabled:hover:bg-transparent'

/** Monto para mostrar en un input (sin símbolo, formato argentino). */
function capToInput(cap: number | null): string {
  if (cap === null) return ''
  return new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 }).format(cap)
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[12px] font-semibold text-gray-700">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[12px] text-gray-400">{hint}</span>}
    </label>
  )
}

/** Barra de lo cobrado contra el tope. */
function CapProgress({ account }: { account: PaymentAccount }) {
  if (account.cap_amount === null) {
    return (
      <p className="text-[12px] text-gray-500">
        {formatPrice(account.used_amount)} cobrado · <span className="font-medium text-gray-700">sin tope</span>
      </p>
    )
  }
  const pct = Math.min(100, (account.used_amount / account.cap_amount) * 100)
  const full = account.used_amount >= account.cap_amount
  return (
    <div className="space-y-1.5">
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-100">
        <div
          className={cn('h-full rounded-full transition-[width]', full ? 'bg-amber-500' : 'bg-gray-900')}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="text-[12px] text-gray-500">
        {formatPrice(account.used_amount)} de {formatPrice(account.cap_amount)}
        {full ? <span className="ml-1 font-medium text-amber-700">· llegó al tope</span> : ` · ${Math.round(pct)}%`}
      </p>
    </div>
  )
}

type CredentialValues = {
  mp_access_token: string
  mp_public_key: string
  sipago_client_id: string
  sipago_client_secret: string
}

const EMPTY_CREDS: CredentialValues = {
  mp_access_token: '',
  mp_public_key: '',
  sipago_client_id: '',
  sipago_client_secret: '',
}

function CredentialFields({
  provider,
  values,
  onChange,
  editing,
}: {
  provider: PaymentAccountProvider
  values: CredentialValues
  onChange: (next: CredentialValues) => void
  /** Al editar, vacío = no cambiar. */
  editing: boolean
}) {
  const keep = editing ? 'Dejalo vacío para no cambiarlo' : undefined
  if (provider === 'mp') {
    return (
      <>
        <Field label="Access Token" hint={keep ?? 'De la cuenta de Mercado Pago (APP_USR-…)'}>
          <input
            className={inputClass}
            type="password"
            autoComplete="off"
            value={values.mp_access_token}
            onChange={e => onChange({ ...values, mp_access_token: e.target.value })}
            placeholder="APP_USR-…"
          />
        </Field>
        <Field label="Clave pública (opcional)" hint={keep ?? 'Para cobrar con tarjeta en el sitio con esta cuenta'}>
          <input
            className={inputClass}
            autoComplete="off"
            value={values.mp_public_key}
            onChange={e => onChange({ ...values, mp_public_key: e.target.value })}
            placeholder="APP_USR-…"
          />
        </Field>
      </>
    )
  }
  return (
    <>
      <Field label="Client ID" hint={keep}>
        <input
          className={inputClass}
          autoComplete="off"
          value={values.sipago_client_id}
          onChange={e => onChange({ ...values, sipago_client_id: e.target.value })}
        />
      </Field>
      <Field label="Client Secret" hint={keep}>
        <input
          className={inputClass}
          type="password"
          autoComplete="off"
          value={values.sipago_client_secret}
          onChange={e => onChange({ ...values, sipago_client_secret: e.target.value })}
        />
      </Field>
    </>
  )
}

/** Solo las credenciales que se completaron (al editar, vacío = no cambiar). */
function filledCredentials(provider: PaymentAccountProvider, values: CredentialValues) {
  const out: Partial<CredentialValues> = {}
  const keys: (keyof CredentialValues)[] =
    provider === 'mp' ? ['mp_access_token', 'mp_public_key'] : ['sipago_client_id', 'sipago_client_secret']
  for (const k of keys) {
    const v = values[k].trim()
    if (v) out[k] = v
  }
  return out
}

function AccountRow({
  eventId,
  provider,
  account,
  index,
  isFirstExtra,
  isLastExtra,
  onUpdated,
  onMove,
  showError,
}: {
  eventId: string
  provider: PaymentAccountProvider
  account: PaymentAccount
  index: number
  isFirstExtra: boolean
  isLastExtra: boolean
  onUpdated: (summary: PaymentAccountsProvider) => void
  onMove: (accountId: string, dir: -1 | 1) => void
  showError: (msg: string) => void
}) {
  const [confirm, confirmDialog] = useConfirm()
  const [editing, setEditing] = useState(false)
  const [label, setLabel] = useState(account.label)
  const [cap, setCap] = useState(capToInput(account.cap_amount))
  const [creds, setCreds] = useState<CredentialValues>(EMPTY_CREDS)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const openEdit = () => {
    setLabel(account.label)
    setCap(capToInput(account.cap_amount))
    setCreds(EMPTY_CREDS)
    setError('')
    setEditing(true)
  }

  const save = async () => {
    const capValue = normalizeCapInput(cap)
    if (capValue === undefined) {
      setError('Escribí el tope como un monto, por ejemplo 1.500.000')
      return
    }
    setBusy(true)
    setError('')
    const res = account.is_primary
      ? await setPrimaryCap(eventId, provider, capValue)
      : await updatePaymentAccount(eventId, account.id, {
          label: label.trim(),
          cap_amount: capValue,
          ...filledCredentials(provider, creds),
        })
    setBusy(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    setEditing(false)
    onUpdated(res.data)
  }

  const toggleActive = async () => {
    setBusy(true)
    const res = await updatePaymentAccount(eventId, account.id, { is_active: !account.is_active })
    setBusy(false)
    if (res.ok) onUpdated(res.data)
    else showError(res.error)
  }

  const remove = async () => {
    const ok = await confirm({
      title: `¿Borrar la cuenta “${account.label}”?`,
      body: 'Deja de usarse para cobrar. Los pagos que ya entraron por esta cuenta no cambian.',
      confirmLabel: 'Borrar cuenta',
    })
    if (!ok) return
    setBusy(true)
    const res = await deletePaymentAccount(eventId, account.id)
    setBusy(false)
    if (res.ok) onUpdated(res.data)
    else showError(res.error)
  }

  return (
    <li className={cn('px-5 py-4', !account.is_active && 'bg-gray-50/60')}>
      {confirmDialog}
      <div className="flex items-start gap-3">
        <span
          className={cn(
            'mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold tabular-nums',
            account.is_current ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-500',
          )}
          aria-label={`Orden ${index + 1}`}
        >
          {index + 1}
        </span>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <p className={cn('text-[14px] font-semibold', account.is_active ? 'text-gray-900' : 'text-gray-400')}>
              {account.label}
            </p>
            {account.is_current && (
              <span className="rounded-full border border-green-200 bg-green-50 px-2 py-0.5 text-[11px] font-semibold text-green-700">
                Cobrando ahora
              </span>
            )}
            {!account.is_active && (
              <span className="rounded-full bg-gray-200 px-2 py-0.5 text-[11px] font-semibold text-gray-600">
                Pausada
              </span>
            )}
            {provider === 'mp' && account.has_public_key === false && (
              <span className="text-[11px] text-gray-400">sin clave pública · no cobra tarjeta en el sitio</span>
            )}
          </div>
          <CapProgress account={account} />
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          {!account.is_primary && (
            <>
              <button
                type="button"
                className={iconBtn}
                disabled={busy || isFirstExtra}
                onClick={() => onMove(account.id, -1)}
                aria-label="Subir"
                title="Subir"
              >
                <ArrowUp size={15} />
              </button>
              <button
                type="button"
                className={iconBtn}
                disabled={busy || isLastExtra}
                onClick={() => onMove(account.id, 1)}
                aria-label="Bajar"
                title="Bajar"
              >
                <ArrowDown size={15} />
              </button>
            </>
          )}
          <button
            type="button"
            className={iconBtn}
            disabled={busy}
            onClick={() => (editing ? setEditing(false) : openEdit())}
            aria-label={editing ? 'Cerrar' : 'Editar'}
            title={editing ? 'Cerrar' : 'Editar'}
          >
            {editing ? <X size={15} /> : <Pencil size={15} />}
          </button>
        </div>
      </div>

      {editing && (
        <div className="ml-9 mt-4 space-y-3 rounded-xl border border-gray-100 bg-gray-50/60 p-4">
          {!account.is_primary && (
            <Field label="Nombre">
              <input className={inputClass} value={label} onChange={e => setLabel(e.target.value)} maxLength={80} />
            </Field>
          )}
          <Field label="Tope (opcional)" hint="Vacío = sin tope. Cuando llega, los cobros pasan a la siguiente cuenta.">
            <input
              className={inputClass}
              inputMode="decimal"
              value={cap}
              onChange={e => setCap(e.target.value)}
              placeholder="Sin tope"
            />
          </Field>
          {!account.is_primary && (
            <CredentialFields provider={provider} values={creds} onChange={setCreds} editing />
          )}
          {account.is_primary && (
            <p className="text-[12px] text-gray-400">Las credenciales de la cuenta principal se cambian en Métodos de pago.</p>
          )}
          {error && <p className="text-[13px] text-red-600">{error}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={primaryBtn} disabled={busy} onClick={() => void save()}>
              {busy ? <Spinner size="sm" /> : 'Guardar'}
            </button>
            {!account.is_primary && (
              <button type="button" className={ghostBtn} disabled={busy} onClick={() => void toggleActive()}>
                {account.is_active ? 'Pausar cuenta' : 'Reactivar cuenta'}
              </button>
            )}
            {!account.is_primary && account.can_delete && (
              <button
                type="button"
                className={cn(ghostBtn, 'text-red-600 hover:bg-red-50')}
                disabled={busy}
                onClick={() => void remove()}
              >
                <Trash2 size={14} aria-hidden />
                Borrar
              </button>
            )}
          </div>
          {!account.is_primary && !account.can_delete && (
            <p className="text-[12px] text-gray-400">Esta cuenta ya tiene cobros: se puede pausar pero no borrar.</p>
          )}
        </div>
      )}
    </li>
  )
}

function AddAccountForm({
  eventId,
  provider,
  onCreated,
  onCancel,
}: {
  eventId: string
  provider: PaymentAccountProvider
  onCreated: (summary: PaymentAccountsProvider) => void
  onCancel: () => void
}) {
  const [label, setLabel] = useState('')
  const [cap, setCap] = useState('')
  const [creds, setCreds] = useState<CredentialValues>(EMPTY_CREDS)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    const capValue = normalizeCapInput(cap)
    if (capValue === undefined) {
      setError('Escribí el tope como un monto, por ejemplo 1.500.000')
      return
    }
    setBusy(true)
    setError('')
    const res = await createPaymentAccount(eventId, {
      provider,
      label: label.trim(),
      cap_amount: capValue,
      ...filledCredentials(provider, creds),
    })
    setBusy(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    onCreated(res.data)
  }

  return (
    <div className="space-y-3 border-t border-gray-100 bg-gray-50/60 px-5 py-4">
      <p className="text-[13px] font-semibold text-gray-900">Nueva cuenta</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nombre">
          <input
            className={inputClass}
            value={label}
            onChange={e => setLabel(e.target.value)}
            placeholder="Ej.: Cuenta de Juan"
            maxLength={80}
          />
        </Field>
        <Field label="Tope (opcional)" hint="Vacío = sin tope">
          <input
            className={inputClass}
            inputMode="decimal"
            value={cap}
            onChange={e => setCap(e.target.value)}
            placeholder="Sin tope"
          />
        </Field>
        <CredentialFields provider={provider} values={creds} onChange={setCreds} editing={false} />
      </div>
      {error && <p className="text-[13px] text-red-600">{error}</p>}
      <div className="flex gap-2">
        <button type="button" className={primaryBtn} disabled={busy} onClick={() => void submit()}>
          {busy ? <Spinner size="sm" /> : 'Agregar cuenta'}
        </button>
        <button type="button" className={ghostBtn} disabled={busy} onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </div>
  )
}

function ProviderSection({
  eventId,
  summary,
  methodsHref,
  onUpdated,
  showError,
}: {
  eventId: string
  summary: PaymentAccountsProvider
  methodsHref: string
  onUpdated: (summary: PaymentAccountsProvider) => void
  showError: (msg: string) => void
}) {
  const [adding, setAdding] = useState(false)
  const extras = summary.accounts.filter(a => !a.is_primary)

  const move = async (accountId: string, dir: -1 | 1) => {
    const ids = extras.map(a => a.id)
    const i = ids.indexOf(accountId)
    const j = i + dir
    if (i < 0 || j < 0 || j >= ids.length) return
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
    const res = await reorderPaymentAccounts(eventId, summary.provider, ids)
    if (res.ok) onUpdated(res.data)
    else showError(res.error)
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
      <header className="flex items-center justify-between gap-3 border-b border-gray-100 px-5 py-4">
        <div>
          <h2 className="text-[15px] font-semibold text-gray-900">{summary.label}</h2>
          <p className="mt-0.5 text-[12px] text-gray-500">
            {summary.primary_connected
              ? `${summary.accounts.length} ${summary.accounts.length === 1 ? 'cuenta' : 'cuentas'} · se llenan en este orden`
              : 'No conectada'}
          </p>
        </div>
        {summary.primary_connected && !adding && (
          <button type="button" className={ghostBtn} onClick={() => setAdding(true)}>
            <Plus size={14} aria-hidden />
            Agregar cuenta
          </button>
        )}
      </header>

      {!summary.primary_connected ? (
        <div className="px-5 py-4">
          <p className="text-[13px] text-gray-500">
            Conectá primero la cuenta principal de {summary.label}. Después podés sumar más cuentas y ponerles tope.
          </p>
          <Link href={methodsHref} className={cn(ghostBtn, 'mt-3')}>
            Ir a Métodos de pago
            <ChevronRight size={14} aria-hidden />
          </Link>
        </div>
      ) : (
        <>
          {summary.all_full && (
            <div className="flex gap-2 border-b border-amber-100 bg-amber-50 px-5 py-3 text-[13px] text-amber-800">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden />
              <p>
                Todas las cuentas llegaron a su tope: los cobros siguen entrando en la última. Subí un tope o sumá una
                cuenta sin tope.
              </p>
            </div>
          )}
          <ol className="divide-y divide-gray-100">
            {summary.accounts.map((account, index) => (
              <AccountRow
                key={account.id}
                eventId={eventId}
                provider={summary.provider}
                account={account}
                index={index}
                isFirstExtra={extras[0]?.id === account.id}
                isLastExtra={extras[extras.length - 1]?.id === account.id}
                onUpdated={onUpdated}
                onMove={(id, dir) => void move(id, dir)}
                showError={showError}
              />
            ))}
          </ol>
          {adding && (
            <AddAccountForm
              eventId={eventId}
              provider={summary.provider}
              onCreated={s => {
                setAdding(false)
                onUpdated(s)
              }}
              onCancel={() => setAdding(false)}
            />
          )}
        </>
      )}
    </section>
  )
}

/**
 * Varias cuentas de Mercado Pago / Sipago con tope opcional. Se cobra con la primera cuenta a la que le entra
 * el pedido sin pasar su tope; cuando una se llena, los cobros siguientes van a la siguiente.
 */
export function PaymentAccountsView({
  eventId,
  methodsHref,
}: {
  eventId: string
  /** Pantalla de Métodos de pago (para conectar la cuenta principal). */
  methodsHref?: string
}) {
  const [providers, setProviders] = useState<PaymentAccountsProvider[] | null>(null)
  const [holdMinutes, setHoldMinutes] = useState(30)
  const [loadError, setLoadError] = useState('')
  const { show, ToastPortal } = useToast()

  useEffect(() => {
    let cancelled = false
    void fetchPaymentAccounts(eventId).then(res => {
      if (cancelled) return
      if (res.ok) {
        setProviders(res.data.providers)
        setHoldMinutes(res.data.pending_hold_minutes)
      } else {
        setLoadError(res.error)
      }
    })
    return () => {
      cancelled = true
    }
  }, [eventId])

  const onUpdated = (summary: PaymentAccountsProvider) =>
    setProviders(prev => (prev ?? []).map(p => (p.provider === summary.provider ? summary : p)))

  const href = methodsHref ?? `/eventos/${eventId}/metodos-pago`

  return (
    <div className="w-full space-y-6">
      <ToastPortal />
      <OrganizerToolHeading
        title="Cuentas y topes"
        description="Sumá varias cuentas de Mercado Pago o Sipago y ponele un tope a cada una. Cuando una llega a su tope, los cobros siguientes entran en la siguiente."
      />

      {providers === null && !loadError && (
        <div className="flex justify-center py-16">
          <Spinner size="lg" className="text-gray-900" />
        </div>
      )}
      {loadError && (
        <div className="rounded-2xl border border-red-100 bg-red-50 px-5 py-4 text-[13px] text-red-700">{loadError}</div>
      )}

      {providers?.map(summary => (
        <ProviderSection
          key={summary.provider}
          eventId={eventId}
          summary={summary}
          methodsHref={href}
          onUpdated={onUpdated}
          showError={msg => show(msg, 'error')}
        />
      ))}

      {providers && (
        <div className="space-y-1.5 text-[12px] leading-relaxed text-gray-400">
          <p>
            Cada pedido va a la primera cuenta a la que le entra sin pasar su tope. Dejá la última sin tope así nunca
            se corta la venta: si todas se llenan, se sigue cobrando en la última.
          </p>
          <p>
            &quot;Cobrado&quot; suma los pagos aprobados y los links de pago generados en los últimos {holdMinutes}{' '}
            minutos. Con muchas ventas al mismo tiempo, una cuenta puede pasarse del tope por uno o dos pedidos.
          </p>
        </div>
      )}
    </div>
  )
}
