'use client'

import { Check, ChevronRight, ClipboardList, Gift, HardHat, Plus, Search, Send, ShieldCheck, Store, Trash2, UsersRound } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { DrawerField, fieldClass } from '@/components/organizer/catalog/CatalogDrawerParts'
import { ToggleSwitch } from '@/components/organizer/BlocksView'
import { FormDrawer, drawerCancelClass, drawerPrimaryClass } from '@/components/organizer/FormDrawer'
import { ORGANIZER_MOTION_CSS } from '@/components/organizer/motionStyles'
import { FilterMenu } from '@/components/organizer/orders/FilterMenu'
import { usePageTitleClass } from '@/components/organizer/PageTitleContext'
import { SkeletonRegion, TableSkeleton } from '@/components/organizer/skeletons'
import { FaceAvatar } from '@/components/ui/FaceAvatar'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { eventsPaths } from '@/lib/api'
import { authHeadersJson, type OrganizerStaffTools } from '@/lib/authSession'
import { browserFetch } from '@/lib/browserFetch'
import { organizerAccentFilledButtonStyle } from '@/lib/organizerAccentCss'
import { ORGANIZER_ZERO_TOOLS } from '@/lib/organizerStaffTools'
import { PICKUP_POINTS_ENABLED } from '@/lib/features'
import {
  deleteEventStaff,
  fetchEventStaffList,
  inviteEventStaff,
  patchEventStaff,
  resendEventStaffInviteEmail,
  type EventStaffRow,
} from '@/lib/organizerStaff'
import { normalizeRole, roleCounts, typicalToolsForRole } from '@/lib/staffRoles'
import {
  ACCREDITATION_STAFF_TOOLS,
  maskStaffTools,
  productsToolLabel,
  relevantStaffTools,
  type StaffEventKind,
  type StaffToolKey,
} from '@/lib/staffToolsForEvent'
import { cn } from '@/lib/utils'

// ---------------------------------------------------------------------------
// Íconos SVG por herramienta
// ---------------------------------------------------------------------------
type IconProps = { size?: number }

function IcDashboard({ size = 12 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" fill="currentColor">
      <rect x="0" y="7" width="3" height="5" rx="0.6" />
      <rect x="4.5" y="4" width="3" height="8" rx="0.6" />
      <rect x="9" y="1.5" width="3" height="10.5" rx="0.6" />
    </svg>
  )
}

function IcProducts({ size = 12 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 1L11 3.5v5L6 11 1 8.5v-5L6 1z" />
      <path d="M6 1v10M1 3.5l5 3 5-3" />
    </svg>
  )
}

function IcScanner({ size = 12 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      <path d="M1 4V1h3M8 1h3v3M11 8v3H8M4 11H1V8" />
    </svg>
  )
}

function IcOrders({ size = 12 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round">
      <rect x="2" y="1" width="8" height="10" rx="1" />
      <path d="M4.5 4.5h3M4.5 6.5h3M4.5 8.5h1.5" />
    </svg>
  )
}

function IcPickupPoints({ size = 12 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 1a3.5 3.5 0 013.5 3.5C9.5 7 6 11 6 11S2.5 7 2.5 4.5A3.5 3.5 0 016 1z" />
      <circle cx="6" cy="4.5" r="1.3" />
    </svg>
  )
}

function IcPayments({ size = 12 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round">
      <rect x="1" y="2.5" width="10" height="7" rx="1" />
      <path d="M1 5.5h10" />
      <rect x="3" y="7.5" width="2.5" height="1" rx="0.5" fill="currentColor" stroke="none" />
    </svg>
  )
}

// ---------------------------------------------------------------------------
// Mapa de herramientas
// ---------------------------------------------------------------------------
type ToolOpt = {
  key: keyof OrganizerStaffTools
  label: string
  short: string
  /** Qué puede hacer con esa herramienta (en el formulario). */
  hint: string
  Icon: React.FC<IconProps>
}

const ALL_TOOL_OPTS: ToolOpt[] = [
  { key: 'dashboard', label: 'Dashboard / métricas', short: 'Dashboard', hint: 'Ventas y métricas del evento', Icon: IcDashboard },
  // Tienda, datos del evento, portada y cuentas de cobro (backend: can_manage_event).
  { key: 'storefront', label: 'Administración', short: 'Admin.', hint: 'Tienda y datos del evento', Icon: ({ size = 12 }) => <Store size={size} strokeWidth={2} /> },
  { key: 'products', label: 'Catálogo y promos', short: 'Catálogo', hint: 'Productos, combos y promociones', Icon: IcProducts },
  { key: 'scanner', label: 'Escáner QR', short: 'Escáner', hint: 'Valida los QR en la entrada o la barra', Icon: IcScanner },
  { key: 'orders', label: 'Pedidos', short: 'Pedidos', hint: 'Ve los pedidos y los marca como entregados', Icon: IcOrders },
  { key: 'pickup_points', label: 'Puntos de retiro', short: 'Retiro', hint: 'Arma los puntos donde se retira', Icon: IcPickupPoints },
  // Ya no se ofrece: Arrepentimientos va con Pagos. Se deja para mostrar a quien ya lo tenía.
  { key: 'regrets', label: 'Arrepentimientos', short: 'Arrepent.', hint: 'Gestiona las solicitudes de devolución', Icon: IcOrders },
  { key: 'payments', label: 'Pagos', short: 'Pagos', hint: 'Cobros, compradores y arrepentimientos', Icon: IcPayments },
  { key: 'courtesies', label: 'Cortesías', short: 'Cortesías', hint: 'Regala entradas o lugares sin cargo', Icon: ({ size = 12 }) => <Gift size={size} strokeWidth={2} /> },
  // Solo en eventos de acreditación.
  { key: 'attendees', label: 'Listado de asistentes', short: 'Asistentes', hint: 'Ve y acredita a los registrados', Icon: ({ size = 12 }) => <UsersRound size={size} strokeWidth={2} /> },
  { key: 'access_control', label: 'Control de acceso', short: 'Control', hint: 'Busca por DNI o patente en la puerta', Icon: ({ size = 12 }) => <ShieldCheck size={size} strokeWidth={2} /> },
  { key: 'accreditation_admin', label: 'Administración', short: 'Admin.', hint: 'Formulario, evento y equipo', Icon: ({ size = 12 }) => <ClipboardList size={size} strokeWidth={2} /> },
  { key: 'roster', label: 'Personal y vehículos', short: 'Personal', hint: 'Nómina de empresas, personas y vehículos', Icon: ({ size = 12 }) => <HardHat size={size} strokeWidth={2} /> },
]

/** Herramientas que se pueden asignar (sin las apagadas en `lib/features.ts`). */
const TOOL_OPTS = ALL_TOOL_OPTS.filter(t => PICKUP_POINTS_ENABLED || t.key !== 'pickup_points')
// Mientras no se sabe el tipo de evento, no se ofrecen las de acreditación.
const BASE_TOOL_KEYS = new Set(TOOL_OPTS.map(t => t.key).filter(k => k !== 'regrets' && !ACCREDITATION_STAFF_TOOLS.includes(k)))

/** Permisos que se ofrecen para el tipo de evento (sin saberlo todavía: los de siempre). */
function toolsFor(kind: StaffEventKind | null): Set<StaffToolKey> {
  return relevantStaffTools(kind) ?? BASE_TOOL_KEYS
}

/**
 * Permisos para mostrar según el tipo de evento. `alsoActive`: los que ya tiene alguien se siguen
 * mostrando aunque no correspondan, para no perderlos al editar.
 */
function toolOptsFor(kind: StaffEventKind | null, alsoActive?: Partial<OrganizerStaffTools>): ToolOpt[] {
  const relevant = toolsFor(kind)
  const products = productsToolLabel(kind)
  return TOOL_OPTS.filter(t => relevant.has(t.key) || !!alsoActive?.[t.key]).map(t => (t.key === 'products' ? { ...t, ...products } : t))
}

/** Plantillas para invitar rápido: completan rol y herramientas típicas de cada puesto. */
type RoleTemplate = { role: string; hint: string; tools: Partial<OrganizerStaffTools>; needs?: StaffToolKey }
const ROLE_TEMPLATES: RoleTemplate[] = [
  { role: 'Acreditación', hint: 'Escanea QR en la entrada', tools: { scanner: true } },
  { role: 'Barra', hint: 'Despacha y escanea pedidos', tools: { orders: true, scanner: true }, needs: 'pickup_points' },
  { role: 'Producción', hint: 'Sigue ventas y pedidos', tools: { dashboard: true, orders: true, scanner: true } },
  { role: 'Control de acceso', hint: 'Verifica DNI y patentes en la puerta', tools: { access_control: true, scanner: true }, needs: 'access_control' },
  {
    role: 'Administración',
    hint: 'Acceso a todo',
    tools: {
      dashboard: true, storefront: true, products: true, scanner: true, orders: true, pickup_points: true, payments: true, courtesies: true,
      attendees: true, access_control: true, accreditation_admin: true, roster: true,
    },
  },
]

/** Plantillas que aplican al tipo de evento, con sus permisos recortados (sin repetidas). */
function templatesFor(kind: StaffEventKind | null): RoleTemplate[] {
  const relevant = toolsFor(kind)
  const seen = new Set<string>()
  return ROLE_TEMPLATES.flatMap(tpl => {
    if (tpl.needs && !relevant.has(tpl.needs)) return []
    const tools = maskStaffTools({ ...ORGANIZER_ZERO_TOOLS, ...tpl.tools }, relevant)
    const sig = JSON.stringify(tools)
    if (!Object.values(tools).some(Boolean) || seen.has(sig)) return []
    seen.add(sig)
    return [{ ...tpl, tools }]
  })
}

function defaultTools(relevant: Set<StaffToolKey> | null = null): OrganizerStaffTools {
  const tools = maskStaffTools({ ...ORGANIZER_ZERO_TOOLS, orders: true, scanner: true }, relevant)
  return Object.values(tools).some(Boolean) ? tools : { ...ORGANIZER_ZERO_TOOLS, scanner: true }
}

/** Columnas de la tabla: integrante, rol, una por herramienta y la flecha. */
// La cantidad de herramientas depende del tipo de evento: se pasa en la variable --tool-cols.
const STAFF_GRID = 'md:grid-cols-[minmax(220px,1.6fr)_minmax(110px,0.8fr)_repeat(var(--tool-cols),68px)_20px] md:gap-x-3'

// ---------------------------------------------------------------------------
// Fila de herramienta en el formulario: ícono, qué permite y el interruptor
// ---------------------------------------------------------------------------
function ToolSwitchRow({
  tool,
  checked,
  onChange,
  disabled,
}: {
  tool: ToolOpt
  checked: boolean
  onChange: () => void
  disabled?: boolean
}) {
  const { Icon } = tool
  return (
    <li>
      <label className={cn('flex cursor-pointer items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-gray-50', disabled && 'cursor-not-allowed opacity-60')}>
        <span
          className={cn(
            'flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors',
            checked ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-500',
          )}
          aria-hidden
        >
          <Icon size={13} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-medium text-gray-900">{tool.label}</span>
          <span className="block truncate text-[11.5px] text-gray-500">{tool.hint}</span>
        </span>
        <ToggleSwitch checked={checked} disabled={disabled} onChange={onChange} />
      </label>
    </li>
  )
}

function ToolsField({
  opts,
  tools,
  onToggle,
  onSetAll,
  disabled,
}: {
  opts: ToolOpt[]
  tools: OrganizerStaffTools
  onToggle: (k: keyof OrganizerStaffTools) => void
  onSetAll: (on: boolean) => void
  disabled?: boolean
}) {
  const active = opts.filter(t => tools[t.key]).length
  const all = active === opts.length
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <span className="text-[12px] font-medium text-gray-700">
          Herramientas <span className="font-normal text-gray-400">· {active} de {opts.length}</span>
        </span>
        <button
          type="button"
          onClick={() => onSetAll(!all)}
          disabled={disabled}
          className="text-[12px] font-medium text-gray-500 underline-offset-4 hover:text-gray-900 hover:underline disabled:opacity-50"
        >
          {all ? 'Quitar todas' : 'Dar todas'}
        </button>
      </div>
      <ul className="divide-y divide-gray-100 overflow-hidden rounded-xl border border-gray-200">
        {opts.map(tool => (
          <ToolSwitchRow key={tool.key} tool={tool} checked={tools[tool.key]} onChange={() => onToggle(tool.key)} disabled={disabled} />
        ))}
      </ul>
      <p className="mt-1.5 text-[11.5px] text-gray-400">Entra al panel solo con estas herramientas.</p>
    </div>
  )
}

function FormError({ message }: { message: string }) {
  if (!message) return null
  return (
    <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12.5px] text-red-700">
      {message}
    </p>
  )
}

/** Todas las herramientas de la lista prendidas o apagadas; las que no se muestran quedan como estaban. */
function allTools(current: OrganizerStaffTools, on: boolean, opts: ToolOpt[]): OrganizerStaffTools {
  const out = { ...current }
  for (const t of opts) out[t.key] = on
  return out
}

// ---------------------------------------------------------------------------
// Drawer de invitar
// ---------------------------------------------------------------------------
function InviteDrawer({
  open,
  onClose,
  eventId,
  onInvited,
  onSuccess,
  onError,
  existing,
  kind,
}: {
  kind: StaffEventKind | null
  open: boolean
  onClose: () => void
  eventId: string
  onInvited: (email: string) => void
  onSuccess: (m: string) => void
  onError: (m: string) => void
  /** Integrantes actuales: sus roles se sugieren y sus herramientas se pueden copiar. */
  existing: EventStaffRow[]
}) {
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [role, setRole] = useState('')
  const relevant = toolsFor(kind)
  const toolOpts = toolOptsFor(kind)
  const templates = templatesFor(kind)
  const [tools, setTools] = useState<OrganizerStaffTools>(() => defaultTools(relevant))
  const [saving, setSaving] = useState(false)
  const [formErr, setFormErr] = useState('')
  const [touched, setTouched] = useState(false)

  // Cada vez que se abre arranca vacío.
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setEmail('')
      setName('')
      setRole('')
      setTools(defaultTools(relevant))
      setFormErr('')
      setTouched(false)
    }
  }

  const applyTemplate = (tpl: RoleTemplate) => {
    setRole(tpl.role)
    setTools({ ...ORGANIZER_ZERO_TOOLS, ...tpl.tools })
  }

  // Si el rol escrito ya existe en el equipo, se ofrece copiar las herramientas que suele tener.
  const knownRoles = roleCounts(existing.map(r => r.role))
  const typicalRaw = role.trim().length >= 3 ? typicalToolsForRole(existing, role) : null
  const typical = typicalRaw ? maskStaffTools(typicalRaw, relevant) : null
  const typicalDiffers = typical != null && JSON.stringify(typical) !== JSON.stringify(tools)

  const nameErr = touched && name.trim().length < 2 ? 'Escribí el nombre (mínimo 2 letras).' : ''
  const emailErr = touched && !email.includes('@') ? 'Revisá el email.' : ''

  const invite = async () => {
    setFormErr('')
    setTouched(true)
    if (name.trim().length < 2 || !email.includes('@')) return
    if (!Object.values(tools).some(Boolean)) {
      setFormErr('Elegí al menos una herramienta.')
      return
    }
    setSaving(true)
    try {
      const cleanEmail = email.trim().toLowerCase()
      const res = await inviteEventStaff(eventId, { email: cleanEmail, name: name.trim(), role: role.trim() || 'Integrante', tools })
      if (!res.ok) {
        setFormErr(res.detail ? `${res.error}: ${res.detail}` : res.error)
        return
      }
      if (!res.email_sent) onError('Integrante agregado, pero el email no se envió. Revisá el log del backend.')
      else onSuccess(`Invitación enviada a ${cleanEmail}`)
      onInvited(cleanEmail)
      onClose()
    } catch {
      setFormErr('No se pudo enviar la invitación.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <FormDrawer
      open={open}
      onClose={onClose}
      title="Invitar integrante"
      subtitle="Si es nuevo en Nubapay, le llega el acceso por email."
      footer={
        <>
          <button type="button" onClick={onClose} className={drawerCancelClass}>
            Cancelar
          </button>
          <button type="submit" form="staff-invite-form" disabled={saving} style={organizerAccentFilledButtonStyle()} className={drawerPrimaryClass}>
            <Send size={14} strokeWidth={1.9} aria-hidden />
            {saving ? 'Enviando…' : 'Enviar invitación'}
          </button>
        </>
      }
    >
      <form
        id="staff-invite-form"
        noValidate
        className="flex flex-col gap-5"
        onSubmit={e => {
          e.preventDefault()
          void invite()
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <DrawerField label="Nombre" htmlFor="staff-name" error={nameErr}>
            <input
              id="staff-name"
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Juana Pérez"
              className={fieldClass(!!nameErr)}
              disabled={saving}
            />
          </DrawerField>
          <DrawerField label="Email" htmlFor="staff-email" error={emailErr}>
            <input
              id="staff-email"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="juana@mail.com"
              autoComplete="off"
              className={fieldClass(!!emailErr)}
              disabled={saving}
            />
          </DrawerField>
        </div>

        <div>
          <p className="mb-1.5 text-[12px] font-medium text-gray-700">Puesto</p>
          <div className="grid grid-cols-2 gap-2">
            {templates.map(tpl => {
              const active = normalizeRole(role) === normalizeRole(tpl.role)
              return (
                <button
                  key={tpl.role}
                  type="button"
                  onClick={() => applyTemplate(tpl)}
                  disabled={saving}
                  aria-pressed={active}
                  className={cn(
                    'rounded-xl border px-3 py-2.5 text-left transition-colors disabled:opacity-50',
                    active ? 'border-gray-900 bg-gray-50 ring-1 ring-gray-900' : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50',
                  )}
                >
                  <span className="block text-[13px] font-medium text-gray-900">{tpl.role}</span>
                  <span className="block text-[11.5px] text-gray-500">{tpl.hint}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Rol: sugiere los que ya existen para no escribir el mismo de otra forma */}
        <DrawerField label="Rol" htmlFor="staff-role" optional hint="Se ve en la lista del equipo. Si lo dejás vacío queda como “Integrante”.">
          <input
            id="staff-role"
            type="text"
            list="nb-staff-roles"
            value={role}
            onChange={e => setRole(e.target.value)}
            placeholder="Ej. Caja, Producción, Prensa"
            className={fieldClass()}
            disabled={saving}
          />
          <datalist id="nb-staff-roles">
            {knownRoles.map(r => (
              <option key={r.role} value={r.role} />
            ))}
          </datalist>
        </DrawerField>
        {typicalDiffers && typical && (
          <button
            type="button"
            onClick={() => setTools(typical)}
            className="-mt-3 self-start text-left text-[12px] font-medium text-gray-700 underline-offset-4 hover:underline"
          >
            Usar las herramientas que ya tiene este rol ({toolOpts.filter(o => typical[o.key]).map(o => o.short).join(', ')})
          </button>
        )}

        <ToolsField
          opts={toolOpts}
          tools={tools}
          onToggle={k => setTools(t => ({ ...t, [k]: !t[k] }))}
          onSetAll={on => setTools(t => allTools(t, on, toolOpts))}
          disabled={saving}
        />

        <FormError message={formErr} />
      </form>
    </FormDrawer>
  )
}

// ---------------------------------------------------------------------------
// Drawer de editar
// ---------------------------------------------------------------------------
function EditDrawer({
  row,
  onClose,
  eventId,
  onUpdated,
  onError,
  onSuccess,
  onRemoveRequest,
  knownRoles,
  kind,
}: {
  kind: StaffEventKind | null
  row: EventStaffRow | null
  onClose: () => void
  eventId: string
  onUpdated: () => void
  onError: (m: string) => void
  onSuccess: (m: string) => void
  onRemoveRequest: (row: EventStaffRow) => void
  knownRoles: string[]
}) {
  // El último integrante abierto queda mientras el panel sale.
  const [shown, setShown] = useState<EventStaffRow | null>(row)
  const [tools, setTools] = useState<OrganizerStaffTools>(row?.tools ?? ORGANIZER_ZERO_TOOLS)
  const [role, setRole] = useState(row?.role ?? '')
  const [busy, setBusy] = useState(false)
  const [resending, setResending] = useState(false)
  const [formErr, setFormErr] = useState('')
  if (row && row !== shown) {
    setShown(row)
    setTools(row.tools)
    setRole(row.role)
    setFormErr('')
  }

  const toolOpts = toolOptsFor(kind, shown?.tools)
  const dirty = shown != null && (role !== shown.role || JSON.stringify(tools) !== JSON.stringify(shown.tools))

  const save = async () => {
    if (!shown) return
    setFormErr('')
    if (!Object.values(tools).some(Boolean)) {
      setFormErr('Al menos una herramienta tiene que estar activa.')
      return
    }
    setBusy(true)
    try {
      const res = await patchEventStaff(eventId, shown.id, { role, tools })
      if (!res.ok) {
        setFormErr(res.error)
        return
      }
      onUpdated()
      onSuccess('Permisos actualizados')
      onClose()
    } catch {
      setFormErr('No se pudo guardar.')
    } finally {
      setBusy(false)
    }
  }

  const resend = async () => {
    if (!shown) return
    setResending(true)
    try {
      const res = await resendEventStaffInviteEmail(eventId, shown.id)
      if (!res.ok) onError(res.detail ? `${res.error}: ${res.detail}` : res.error)
      else onSuccess(res.email_sent ? 'Correo de acceso reenviado.' : 'Cuenta actualizada, pero el email no se envió. Revisá el log.')
    } catch {
      onError('No se pudo reenviar el email')
    } finally {
      setResending(false)
    }
  }

  return (
    <FormDrawer
      open={row != null}
      onClose={onClose}
      title="Editar integrante"
      footer={
        <>
          <button
            type="button"
            onClick={() => shown && onRemoveRequest(shown)}
            disabled={busy}
            className="mr-auto inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-[13px] font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
          >
            <Trash2 size={14} strokeWidth={1.8} aria-hidden />
            Quitar del equipo
          </button>
          <button type="button" onClick={onClose} className={drawerCancelClass}>
            Cancelar
          </button>
          <button
            type="submit"
            form="staff-edit-form"
            disabled={busy || !dirty}
            style={organizerAccentFilledButtonStyle()}
            className={drawerPrimaryClass}
          >
            {busy ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </>
      }
    >
      {shown && (
        <form
          id="staff-edit-form"
          className="flex flex-col gap-5"
          onSubmit={e => {
            e.preventDefault()
            void save()
          }}
        >
          <div className="flex items-center gap-3 rounded-xl border border-gray-200 px-3.5 py-3">
            <FaceAvatar seed={shown.name || shown.email} size={40} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-medium text-gray-900">{shown.name}</p>
              <p className="truncate text-[12px] text-gray-500">{shown.email}</p>
            </div>
            <button
              type="button"
              onClick={() => void resend()}
              disabled={resending || busy}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 text-[12px] font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50"
            >
              <Send size={12} strokeWidth={1.9} aria-hidden />
              {resending ? 'Enviando…' : 'Reenviar acceso'}
            </button>
          </div>

          <DrawerField label="Rol" htmlFor="staff-edit-role">
            <input
              id="staff-edit-role"
              type="text"
              value={role}
              onChange={e => setRole(e.target.value)}
              list="nb-staff-roles-edit"
              placeholder="Ej. Caja, Producción, Prensa"
              className={fieldClass()}
              disabled={busy}
            />
            <datalist id="nb-staff-roles-edit">
              {knownRoles.map(r => (
                <option key={r} value={r} />
              ))}
            </datalist>
          </DrawerField>

          <ToolsField
            opts={toolOpts}
            tools={tools}
            onToggle={k => setTools(t => ({ ...t, [k]: !t[k] }))}
            onSetAll={on => setTools(t => allTools(t, on, toolOpts))}
            disabled={busy}
          />

          <FormError message={formErr} />
        </form>
      )}
    </FormDrawer>
  )
}

// ---------------------------------------------------------------------------
// Confirmación para quitar
// ---------------------------------------------------------------------------
function ConfirmRemoveModal({
  row,
  onClose,
  onConfirm,
  busy,
}: {
  row: EventStaffRow | null
  onClose: () => void
  onConfirm: () => void
  busy?: boolean
}) {
  return (
    <Modal isOpen={row != null} onClose={onClose} containerClassName="z-[60]" className="max-w-sm">
      <div className="mb-5 flex gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600" aria-hidden>
          <Trash2 size={16} strokeWidth={1.8} />
        </span>
        <div>
          <h2 className="mb-0.5 text-[14px] font-medium text-gray-900">¿Quitar a {row?.name}?</h2>
          <p className="text-[13px] leading-snug text-gray-500">Pierde el acceso al panel del evento en el momento. Podés volver a invitarlo cuando quieras.</p>
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} disabled={busy} className={drawerCancelClass}>
          Cancelar
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className="h-10 rounded-xl bg-red-600 px-4 text-[13px] font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-50"
        >
          {busy ? 'Quitando…' : 'Sí, quitar'}
        </button>
      </div>
    </Modal>
  )
}

// ---------------------------------------------------------------------------
// Fila del equipo: en escritorio, una columna por herramienta (se lee como una matriz de permisos)
// ---------------------------------------------------------------------------
function StaffRow({
  row,
  index,
  fresh,
  onOpen,
  opts,
}: {
  row: EventStaffRow
  index: number
  fresh: boolean
  onOpen: () => void
  opts: ToolOpt[]
}) {
  const activeTools = opts.filter(o => row.tools[o.key])
  return (
    <li
      className={cn('nb-row border-t border-gray-100 first:border-t-0', fresh && 'nb-flash')}
      style={{ animationDelay: fresh ? undefined : `${Math.min(index, 12) * 25}ms` }}
    >
      <div
        onClick={onOpen}
        className={cn('group grid cursor-pointer grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 px-4 py-3 transition-colors hover:bg-gray-50/80', STAFF_GRID)}
      >
        <div className="flex min-w-0 items-center gap-3">
          <FaceAvatar seed={row.name || row.email} size={32} />
          <div className="min-w-0">
            <button
              type="button"
              onClick={e => {
                e.stopPropagation()
                onOpen()
              }}
              className="block max-w-full truncate text-left text-[13px] font-medium text-gray-900 outline-none focus-visible:underline"
            >
              {row.name}
            </button>
            <p className="truncate text-[11.5px] text-gray-500">{row.email}</p>
          </div>
        </div>

        {/* Celular: el rol arriba a la derecha y las herramientas abajo */}
        <span className="justify-self-end md:hidden">
          {row.role && <span className="rounded-md bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-600">{row.role}</span>}
        </span>
        <div className="col-span-2 flex flex-wrap gap-1 md:hidden">
          {activeTools.length === 0 ? (
            <span className="text-[11.5px] text-gray-400">Sin herramientas</span>
          ) : (
            activeTools.map(t => (
              <span key={t.key} className="inline-flex items-center gap-1 rounded-md bg-gray-100 px-1.5 py-0.5 text-[11px] font-medium text-gray-600">
                <t.Icon size={10} />
                {t.short}
              </span>
            ))
          )}
        </div>

        {/* Escritorio */}
        <span className="hidden min-w-0 md:block">
          {row.role ? (
            <span className="inline-block max-w-full truncate rounded-md bg-gray-100 px-2 py-0.5 align-middle text-[11.5px] font-medium text-gray-600">
              {row.role}
            </span>
          ) : (
            <span className="text-[12px] text-gray-300">—</span>
          )}
        </span>
        {opts.map(t => (
          <span key={t.key} className="hidden justify-center md:flex">
            {row.tools[t.key] ? (
              <span className="flex size-5 items-center justify-center rounded-full bg-gray-900 text-white" title={`${t.label}: sí`}>
                <Check size={11} strokeWidth={2.6} aria-hidden />
                <span className="sr-only">{t.label}</span>
              </span>
            ) : (
              <span className="block h-[2px] w-2.5 rounded-full bg-gray-200" title={`${t.label}: no`} aria-hidden />
            )}
          </span>
        ))}
        <ChevronRight size={15} className="hidden text-gray-300 transition-transform group-hover:translate-x-0.5 group-hover:text-gray-500 md:block" aria-hidden />
      </div>
    </li>
  )
}

// ---------------------------------------------------------------------------
// StaffView — raíz
// ---------------------------------------------------------------------------
export function StaffView({ eventId }: { eventId: string }) {
  const pageTitleClass = usePageTitleClass()
  const [rows, setRows] = useState<EventStaffRow[]>([])
  const [loading, setLoading] = useState(true)
  const [listErr, setListErr] = useState('')
  const [inviteOpen, setInviteOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [toolFilter, setToolFilter] = useState<keyof OrganizerStaffTools | ''>('')
  const [roleFilter, setRoleFilter] = useState('')
  const [editingRow, setEditingRow] = useState<EventStaffRow | null>(null)
  const [confirmingRow, setConfirmingRow] = useState<EventStaffRow | null>(null)
  const [removeBusy, setRemoveBusy] = useState(false)
  // Email del último invitado: su fila se resalta al aparecer.
  const [freshEmail, setFreshEmail] = useState<string | null>(null)
  const { show, ToastPortal } = useToast()
  const [kind, setKind] = useState<StaffEventKind | null>(null)

  // Tipo de evento (acreditación, módulos): define qué permisos se ofrecen y qué columnas tiene la tabla.
  useEffect(() => {
    let cancelled = false
    browserFetch(eventsPaths.detail(eventId), { headers: authHeadersJson() })
      .then(async res => {
        if (!res.ok) return
        const body = (await res.json()) as { event?: { modules?: string[]; is_accreditation?: boolean } }
        if (!cancelled && body.event) setKind({ modules: body.event.modules, isAccreditation: !!body.event.is_accreditation })
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [eventId])

  const apply = useCallback((res: Awaited<ReturnType<typeof fetchEventStaffList>> | null) => {
    if (!res) setListErr('Error de red')
    else if (!res.ok) setListErr(res.error)
    else {
      setListErr('')
      setRows(res.staff)
    }
    setLoading(false)
  }, [])

  const load = useCallback(() => {
    fetchEventStaffList(eventId).then(apply, () => apply(null))
  }, [eventId, apply])

  useEffect(() => {
    let cancelled = false
    fetchEventStaffList(eventId).then(
      res => !cancelled && apply(res),
      () => !cancelled && apply(null),
    )
    return () => {
      cancelled = true
    }
  }, [eventId, apply])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter(r => {
      const matchesSearch = !q || r.name.toLowerCase().includes(q) || r.email.toLowerCase().includes(q)
      const matchesTool = !toolFilter || r.tools[toolFilter]
      const matchesRole = !roleFilter || normalizeRole(r.role) === normalizeRole(roleFilter)
      return matchesSearch && matchesTool && matchesRole
    })
  }, [rows, search, toolFilter, roleFilter])

  const roles = useMemo(() => roleCounts(rows.map(r => r.role)), [rows])
  const hasFilters = search.trim() !== '' || toolFilter !== '' || roleFilter !== ''
  // Columnas: las del tipo de evento, más cualquier permiso que ya tenga alguien.
  const tableOpts = useMemo(
    () => toolOptsFor(kind, Object.fromEntries(TOOL_OPTS.map(t => [t.key, rows.some(r => r.tools[t.key])]))),
    [kind, rows],
  )
  const gridVars = { '--tool-cols': tableOpts.length } as React.CSSProperties
  const toolLabel = tableOpts.find(t => t.key === toolFilter)?.short

  const remove = async () => {
    if (!confirmingRow) return
    setRemoveBusy(true)
    try {
      const res = await deleteEventStaff(eventId, confirmingRow.id)
      if (!res.ok) {
        show(res.error, 'error')
        return
      }
      show(`${confirmingRow.name} ya no está en el equipo`, 'success')
      setConfirmingRow(null)
      load()
    } catch {
      show('Error al quitar al integrante', 'error')
    } finally {
      setRemoveBusy(false)
    }
  }

  const inviteButton = (
    <button
      type="button"
      onClick={() => setInviteOpen(true)}
      style={organizerAccentFilledButtonStyle()}
      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-[13px] font-medium shadow-[0_1px_2px_rgba(16,24,40,0.08)] transition-[filter] hover:brightness-95"
    >
      <Plus size={15} strokeWidth={2.25} aria-hidden />
      Invitar integrante
    </button>
  )

  return (
    <div className="mx-auto w-full max-w-[1180px]">
      <style>{ORGANIZER_MOTION_CSS}</style>
      {/* El título lo muestra la barra superior en escritorio; en celular se ve acá. */}
      <h1 className={cn('mb-4 text-[26px] font-medium tracking-tight text-gray-900', pageTitleClass)}>Equipo</h1>

      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-xs">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden />
          <input
            type="search"
            aria-label="Buscar integrantes"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Buscar por nombre o email"
            disabled={loading || rows.length === 0}
            className="h-9 w-full rounded-xl border border-gray-200 bg-white pl-9 pr-3 text-[13px] text-gray-900 shadow-[0_1px_2px_rgba(16,24,40,0.04)] outline-none placeholder:text-gray-400 focus:border-gray-400 disabled:opacity-60"
          />
        </div>
        {roles.length > 1 && (
          <FilterMenu
            label={roleFilter ? `Rol: ${roleFilter}` : 'Rol'}
            options={roles.map(r => ({ value: r.role, label: `${r.role} · ${r.count}` }))}
            selected={roleFilter ? [roleFilter] : []}
            onChange={v => setRoleFilter(v[0] ?? '')}
            hideCount
            triggerClassName="max-w-[240px]"
          />
        )}
        {rows.length > 0 && (
          <FilterMenu
            label={toolLabel ? `Herramienta: ${toolLabel}` : 'Herramienta'}
            options={tableOpts.map(t => ({ value: t.key, label: t.label }))}
            selected={toolFilter ? [toolFilter] : []}
            onChange={v => setToolFilter((v[0] as keyof OrganizerStaffTools | undefined) ?? '')}
            hideCount
          />
        )}
        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setSearch('')
              setRoleFilter('')
              setToolFilter('')
            }}
            className="h-9 rounded-xl px-2.5 text-[12.5px] font-medium text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900"
          >
            Limpiar
          </button>
        )}
        <div className="sm:ml-auto">{inviteButton}</div>
      </div>

      {listErr && (
        <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-800">
          {listErr}
        </p>
      )}

      {loading ? (
        <SkeletonRegion label="Cargando el equipo">
          <div style={gridVars}>
          <TableSkeleton
            grid={STAFF_GRID}
            rows={4}
            header={['w-16', 'w-8', ...tableOpts.map(() => 'w-10'), '']}
            cells={[
              { type: 'stack', avatar: 'round', size: 32, w: ['w-28', 'w-36', 'w-24'], w2: ['w-40', 'w-32', 'w-36'] },
              { type: 'pill', w: ['w-16', 'w-20'] },
              ...tableOpts.map(() => ({ type: 'check' as const })),
              { type: 'empty' as const },
            ]}
          />
          </div>
        </SkeletonRegion>
      ) : rows.length === 0 ? (
        <div className="nb-rise flex flex-col items-center rounded-2xl border border-line bg-white px-6 py-14 text-center shadow-card">
          <span className="mb-3 flex size-11 items-center justify-center rounded-2xl bg-gray-100 text-gray-700" aria-hidden>
            <UsersRound size={20} strokeWidth={1.75} />
          </span>
          <p className="text-[15px] font-medium text-gray-900">Todavía no hay nadie en el equipo</p>
          <p className="mx-auto mt-1 max-w-sm text-[13px] text-gray-500">
            Invitá por email a quienes trabajan en el evento. Cada uno entra solo a las herramientas que le des.
          </p>
          <div className="mt-5">{inviteButton}</div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-gray-200 px-6 py-10 text-center">
          <p className="text-[13px] font-medium text-gray-700">Nadie coincide con la búsqueda</p>
          <p className="mt-0.5 text-[12px] text-gray-400">Probá con otro nombre o quitá los filtros.</p>
        </div>
      ) : (
        <div className="nb-rise overflow-hidden rounded-2xl border border-line bg-white shadow-card" style={gridVars}>
          <div className={cn('hidden items-end border-b border-gray-100 bg-gray-50/60 px-4 py-2.5 text-[11.5px] text-gray-500 md:grid', STAFF_GRID)}>
            <span>Integrante</span>
            <span>Rol</span>
            {tableOpts.map(t => (
              <span key={t.key} className="flex flex-col items-center gap-1 text-center" title={t.label}>
                <span className="text-gray-400" aria-hidden>
                  <t.Icon size={12} />
                </span>
                <span className="leading-none">{t.short}</span>
              </span>
            ))}
            <span />
          </div>
          <ul>
            {filtered.map((row, i) => (
              <StaffRow
                key={row.id}
                row={row}
                index={i}
                fresh={freshEmail != null && row.email.toLowerCase() === freshEmail}
                onOpen={() => setEditingRow(row)}
                opts={tableOpts}
              />
            ))}
          </ul>
          <div className="border-t border-gray-100 px-4 py-2.5 text-[12px] tabular-nums text-gray-400">
            {hasFilters ? `${filtered.length} de ${rows.length} integrantes` : `${rows.length} ${rows.length === 1 ? 'integrante' : 'integrantes'}`}
          </div>
        </div>
      )}

      <InviteDrawer
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        eventId={eventId}
        onInvited={email => {
          setFreshEmail(email)
          load()
        }}
        onSuccess={msg => show(msg, 'success')}
        onError={msg => show(msg, 'error')}
        existing={rows}
        kind={kind}
      />
      <EditDrawer
        row={editingRow}
        onClose={() => setEditingRow(null)}
        eventId={eventId}
        onUpdated={load}
        onError={msg => show(msg, 'error')}
        onSuccess={msg => show(msg, 'success')}
        onRemoveRequest={r => {
          setEditingRow(null)
          setConfirmingRow(r)
        }}
        knownRoles={roles.map(r => r.role)}
        kind={kind}
      />
      <ConfirmRemoveModal row={confirmingRow} onClose={() => setConfirmingRow(null)} onConfirm={() => void remove()} busy={removeBusy} />

      <ToastPortal />
    </div>
  )
}
