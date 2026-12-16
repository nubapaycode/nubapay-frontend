'use client'

import { useEffect } from 'react'

const LIMIT = 'maximum-scale=1'

/**
 * El iPhone agranda la página al tocar un campo con letra de menos de 16px y no la vuelve a achicar: se entraba al
 * panel con el zoom puesto, y la barra de abajo (fija) quedaba corrida. Con `maximum-scale=1` Safari no agranda solo,
 * pero sí deja hacer zoom con los dedos. Solo en iOS: en Android ese valor sacaría el zoom.
 */
export function IosInputZoomFix() {
  useEffect(() => {
    const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    if (!ios) return
    const apply = () => {
      document.querySelectorAll<HTMLMetaElement>('meta[name="viewport"]').forEach(meta => {
        if (!meta.content.includes(LIMIT)) meta.content = `${meta.content}, ${LIMIT}`
      })
    }
    apply()
    // Next puede volver a poner la etiqueta al cambiar de página.
    const observer = new MutationObserver(apply)
    observer.observe(document.head, { childList: true })
    return () => observer.disconnect()
  }, [])
  return null
}
