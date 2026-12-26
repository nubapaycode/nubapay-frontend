'use client'

import { useEffect, useState, type RefObject } from 'react'

/**
 * Alto actual de un elemento (0 hasta que se mide). Se usa con las barras fijas de abajo (Total / Pagar):
 * su alto cambia según lo que muestren (costo de servicio, descuento, errores, safe area del iPhone), así que
 * el contenido deja exactamente ese espacio en lugar de un padding fijo que a veces no alcanza.
 * `mounted`: si el elemento aparece después del primer render, pasar cuándo está, para medirlo ahí.
 */
export function useElementHeight(ref: RefObject<HTMLElement | null>, mounted = true): number {
  const [height, setHeight] = useState(0)

  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const update = () => setHeight(el.getBoundingClientRect().height)
    const observer = new ResizeObserver(update)
    observer.observe(el)
    update()
    return () => observer.disconnect()
  }, [ref, mounted])

  return height
}
