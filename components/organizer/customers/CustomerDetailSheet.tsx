'use client'

import { MessageCircle, ReceiptText } from 'lucide-react'
import Link from 'next/link'

import { DetailSheet, SheetRow, SheetSection } from '@/components/organizer/DetailSheet'
import { FaceAvatar } from '@/components/ui/FaceAvatar'
import { type Customer, GENDER_LABEL } from '@/lib/customers'
import { formatPrice } from '@/lib/utils'

/** "25 nov 2026, 18:14". */
export function customerDateTime(iso: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  const date = d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '')
  const time = d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false })
  return `${date}, ${time}`
}

/** "1990-05-14" → "14/05/1990" (sin pasar por Date, para no correr el día por la zona horaria). */
function birthLabel(iso: string | null): string {
  if (!iso) return '—'
  const [y, m, d] = iso.split('-')
  return d && m && y ? `${d}/${m}/${y}` : iso
}

/** Link de WhatsApp a partir del teléfono (solo dígitos). */
function whatsappHref(raw: string | null): string | null {
  const digits = (raw ?? '').replace(/\D/g, '')
  return digits.length >= 8 ? `https://wa.me/${digits}` : null
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-gray-200 px-3 py-2.5">
      <p className="text-[11px] text-gray-400">{label}</p>
      <p className="mt-1 truncate text-[17px] font-medium leading-none tracking-tight tabular-nums text-gray-900">{value}</p>
      {sub && <p className="mt-1 truncate text-[11px] text-gray-400">{sub}</p>}
    </div>
  )
}

/** Panel lateral con todos los datos de un cliente y el resumen de sus compras. */
export function CustomerDetailSheet({
  eventId,
  customer: c,
  onClose,
  onPrev,
  onNext,
}: {
  eventId: string
  customer: Customer
  onClose: () => void
  onPrev?: () => void
  onNext?: () => void
}) {
  const wa = whatsappHref(c.phone)
  const name = c.name ?? c.email
  const courtesies = c.courtesies_count
    ? `${c.courtesies_count} cortesía${c.courtesies_count > 1 ? 's' : ''}`
    : undefined

  return (
    <DetailSheet
      label={`Cliente ${name}`}
      itemKey={c.email}
      onClose={onClose}
      onPrev={onPrev}
      onNext={onNext}
      prevLabel="Cliente anterior"
      nextLabel="Cliente siguiente"
      actions={
        <Link
          href={`/eventos/${eventId}/pedidos?q=${encodeURIComponent(c.email)}`}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[12px] font-medium text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900"
        >
          <ReceiptText size={14} strokeWidth={1.75} aria-hidden />
          Ver pedidos
        </Link>
      }
    >
      <div className="space-y-6 px-5 pb-6 pt-5">
        <header className="flex items-center gap-3">
          <FaceAvatar seed={c.name || c.email} size={44} />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[19px] font-medium leading-tight tracking-tight text-gray-900">{c.name ?? 'Sin nombre'}</h2>
            <p className="truncate text-[12.5px] text-gray-500">{c.email}</p>
          </div>
          {c.whatsapp_opt_in && (
            <span className="inline-flex shrink-0 items-center gap-1 self-start rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
              <MessageCircle size={11} strokeWidth={2} aria-hidden />
              QR por WhatsApp
            </span>
          )}
        </header>

        <div className="grid grid-cols-3 gap-2">
          <Stat label="Total pagado" value={formatPrice(c.total_paid)} />
          <Stat label="Pedidos" value={String(c.orders_count)} sub={courtesies} />
          <Stat label="Unidades" value={String(c.units)} />
        </div>

        <SheetSection title="Contacto">
          <div className="divide-y divide-gray-100 rounded-xl border border-line">
            <SheetRow label="E-mail" value={c.email} copyable={c.email} />
            <SheetRow label="Teléfono" value={c.phone ?? '—'} copyable={c.phone ?? false}>
              {wa && (
                <a
                  href={wa}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Abrir chat de WhatsApp"
                  title="Abrir chat de WhatsApp"
                  className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900"
                >
                  <MessageCircle size={14} strokeWidth={1.75} />
                </a>
              )}
            </SheetRow>
          </div>
        </SheetSection>

        <SheetSection title="Datos personales">
          <div className="divide-y divide-gray-100 rounded-xl border border-line">
            <SheetRow label="DNI" value={c.dni ?? '—'} copyable={c.dni ?? false} />
            <SheetRow label="Sexo" value={c.gender ? (GENDER_LABEL[c.gender] ?? c.gender) : '—'} />
            <SheetRow
              label="Fecha de nacimiento"
              value={`${birthLabel(c.birth_date)}${c.age != null ? ` (${c.age} años)` : ''}`}
            />
            {c.plates.length > 0 && <SheetRow label="Patentes" value={c.plates.join(', ')} copyable={c.plates.join(', ')} />}
          </div>
        </SheetSection>

        <SheetSection title="Compras">
          <div className="divide-y divide-gray-100 rounded-xl border border-line">
            <SheetRow
              label="Pedidos"
              value={`${c.orders_count}${c.courtesies_count ? ` (${courtesies})` : ''}`}
            />
            <SheetRow label="Primera compra" value={customerDateTime(c.first_purchase_at)} />
            <SheetRow label="Última compra" value={customerDateTime(c.last_purchase_at)} />
            {c.events && <SheetRow label="Eventos" value={c.events.length ? c.events.join(', ') : '—'} />}
          </div>
        </SheetSection>
      </div>
    </DetailSheet>
  )
}
