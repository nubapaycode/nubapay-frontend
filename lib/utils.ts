import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}

export function formatPrice(amount: number, currency = 'ARS'): string {
  // Con centavos van siempre los dos ("$ 140,40", no "$ 140,4"); los montos enteros, sin decimales.
  const hasCents = Math.round(Number(amount) * 100) % 100 !== 0
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency,
    minimumFractionDigits: hasCents ? 2 : 0,
  }).format(amount)
}

/** Precio para el comprador: "Sin cargo" cuando es 0 (parking o entradas gratis), si no el monto. */
export function formatPriceOrFree(amount: number, currency = 'ARS'): string {
  return Number(amount) === 0 ? 'Sin cargo' : formatPrice(amount, currency)
}

export function formatDate(dateString: string): string {
  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(dateString))
}
