/**
 * Animaciones compartidas de las vistas con panel lateral (Pedidos, Arrepentimientos):
 * entrada y salida del panel, fondo, cambio de registro y resaltado de filas nuevas.
 * Se inyectan con `<style>{ORGANIZER_MOTION_CSS}</style>`.
 */
export const ORGANIZER_MOTION_CSS = `
@keyframes nb-pop { from { opacity: 0; transform: translateY(-4px) scale(0.98); } to { opacity: 1; transform: none; } }
@keyframes nb-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes nb-sheet-in { from { opacity: 0; transform: translateX(24px); } to { opacity: 1; transform: none; } }
@keyframes nb-sheet-up { from { transform: translateY(40px); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes nb-swap { from { opacity: 0.4; transform: translateY(4px); } to { opacity: 1; transform: none; } }
@keyframes nb-flash { 0%, 30% { background-color: #FEF9C3; } 100% { background-color: transparent; } }
.nb-pop { animation: nb-pop 160ms ease-out both; transform-origin: top left; }
.nb-fade { animation: nb-fade 200ms ease-out both; }
.nb-sheet { animation: nb-sheet-up 280ms cubic-bezier(0.22,1,0.36,1) both; }
@media (min-width: 768px) { .nb-sheet { animation-name: nb-sheet-in; } }
@keyframes nb-fade-out { from { opacity: 1; } to { opacity: 0; } }
@keyframes nb-sheet-out { from { opacity: 1; transform: none; } to { opacity: 0; transform: translateX(32px); } }
@keyframes nb-sheet-down { from { transform: none; opacity: 1; } to { transform: translateY(48px); opacity: 0; } }
.nb-fade-out { animation: nb-fade-out 220ms ease-in both; }
.nb-sheet-exit { animation: nb-sheet-down 220ms cubic-bezier(0.4,0,1,1) both; }
@media (min-width: 768px) { .nb-sheet-exit { animation-name: nb-sheet-out; } }
.nb-swap { animation: nb-swap 220ms ease-out both; }
.nb-flash { animation: nb-flash 2.6s ease-out both; }
/* Métricas: tarjetas que suben escalonadas, anillos que se dibujan y filas que entran en cascada. */
@keyframes nb-rise { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
@keyframes nb-sweep { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
@keyframes nb-row { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
.nb-rise { animation: nb-rise 420ms cubic-bezier(0.22,1,0.36,1) both; }
.nb-stagger > :nth-child(2) { animation-delay: 60ms; }
.nb-stagger > :nth-child(3) { animation-delay: 120ms; }
.nb-stagger > :nth-child(4) { animation-delay: 180ms; }
.nb-sweep { stroke-dasharray: 1; animation: nb-sweep 900ms cubic-bezier(0.65,0,0.35,1) both; }
.nb-row { animation: nb-row 320ms cubic-bezier(0.22,1,0.36,1) both; }
@media (prefers-reduced-motion: reduce) { .nb-pop, .nb-fade, .nb-fade-out, .nb-sheet, .nb-sheet-exit, .nb-swap, .nb-flash, .nb-rise, .nb-sweep, .nb-row { animation: none; } }
`
