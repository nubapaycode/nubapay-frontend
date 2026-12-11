'use client'

import { createContext, useContext } from 'react'

/**
 * Dentro del panel del evento, la barra superior ya dice en qué página estás. Ahí el título grande de
 * cada herramienta ("Pedidos", "Equipo"…) se oculta en escritorio: queda solo para lectores de pantalla.
 * En celular (sin barra superior) y en los otros paneles (acreditaciones, estacionamiento) se sigue viendo.
 */
const TopBarShowsPageContext = createContext(false)

export const TopBarShowsPageProvider = TopBarShowsPageContext.Provider

/** Clases para el `<h1>` de una herramienta: `md:sr-only` si la barra superior ya muestra la página. */
export function usePageTitleClass(): string {
  return useContext(TopBarShowsPageContext) ? 'md:sr-only' : ''
}
