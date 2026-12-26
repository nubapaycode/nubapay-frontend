/** Tokens compartidos del flujo comprador (catálogo, carrito, checkout). */
export const BUYER_FONT = "var(--font-geist-sans), sans-serif"

export const BUYER_COLORS = {
  bg: '#FFFFFF',
  surface: '#FFFFFF',
  text: '#0A0A0F',
  muted: '#9A9AA8',
  /** Texto secundario legible sobre blanco (contraste AA); `muted` queda para lo decorativo. */
  mutedText: '#6B6B78',
  border: 'rgba(0,0,0,0.07)',
  chipInactiveBg: '#FFFFFF',
  chipInactiveBorder: 'rgba(0,0,0,0.1)',
  accent: 'var(--buyer-accent, #C6FF00)',
  accentText: 'var(--buyer-accent-text, #0A0F00)',
  subtleFill: '#F4F4F6',
  iconMuted: '#C4C4CF',
} as const

/** Barra fija de abajo del flujo de compra: blanco translúcido con blur y sombra leve hacia arriba. */
export const BUYER_BOTTOM_BAR =
  'fixed inset-x-0 bottom-0 border-t bg-white/80 shadow-[0_-4px_24px_rgba(0,0,0,0.06)] backdrop-blur-md'
