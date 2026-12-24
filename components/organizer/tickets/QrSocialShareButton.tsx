'use client'

import { Share2, Smartphone, Square } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { useOrganizerPublicTheme } from '@/components/organizer/OrganizerThemeBridge'
import type { QrPosterData } from '@/lib/shareQrPoster'
import type { QrSocialFormat } from '@/lib/shareQrSocial'
import { cn } from '@/lib/utils'

const FORMATS: { format: QrSocialFormat; title: string; hint: string; Icon: typeof Smartphone }[] = [
  { format: 'story', title: 'Historia', hint: '9:16, para Instagram o WhatsApp', Icon: Smartphone },
  { format: 'square', title: 'Cuadrada', hint: '1:1, para el feed', Icon: Square },
]

/** "Compartir": la imagen a color con el QR para redes, en historia o cuadrada (al lado de "Solo el QR"). */
export function QrSocialShareButton({
  data,
  fileName,
  onError,
  className,
}: {
  data: QrPosterData
  fileName: string
  onError: (msg: string) => void
  className?: string
}) {
  const theme = useOrganizerPublicTheme()
  const accent = theme && !theme.inherit && typeof theme.branding.primaryColor === 'string' ? theme.branding.primaryColor : null
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState<QrSocialFormat | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent | KeyboardEvent) => {
      const inside = root.current?.contains(e.target as Node) || menu.current?.contains(e.target as Node)
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !inside) setOpen(false)
    }
    /* El menú va en el body, por encima de todo: se ubica bajo el botón y se cierra si la página se mueve */
    const place = () => {
      const r = root.current?.getBoundingClientRect()
      if (!r) return
      const w = 256
      setPos({ left: Math.max(8, Math.min(r.left, window.innerWidth - w - 8)), top: r.bottom + 6 })
    }
    const hide = () => setOpen(false)
    place()
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    window.addEventListener('scroll', hide, true)
    window.addEventListener('resize', hide)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
      window.removeEventListener('scroll', hide, true)
      window.removeEventListener('resize', hide)
    }
  }, [open])

  const share = async (format: QrSocialFormat) => {
    setBusy(format)
    try {
      const { shareQrSocial } = await import('@/lib/shareQrSocial')
      await shareQrSocial(data, format, fileName, accent)
      setOpen(false)
    } catch {
      onError('No se pudo generar la imagen. Probá de nuevo.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div ref={root} className="relative">
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(o => !o)} className={className}>
        <Share2 size={14} strokeWidth={1.75} aria-hidden />
        Compartir
      </button>
      {open && pos && createPortal(
        <div
          ref={menu}
          role="menu"
          className="nb-pop fixed z-[1000] w-64 rounded-xl border border-gray-200 bg-white p-1.5 shadow-lg"
          style={{ left: pos.left, top: pos.top }}
        >
          <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-medium text-gray-400">Imagen para redes</p>
          {FORMATS.map(({ format, title, hint, Icon }) => (
            <button
              key={format}
              type="button"
              role="menuitem"
              disabled={busy != null}
              onClick={() => void share(format)}
              className={cn('flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-gray-50 disabled:opacity-60')}
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-gray-100 text-gray-700">
                <Icon size={15} strokeWidth={1.75} aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block text-[13px] font-medium text-gray-900">{busy === format ? 'Generando…' : title}</span>
                <span className="block text-[12px] text-gray-500">{hint}</span>
              </span>
            </button>
          ))}
        </div>,
        document.body,
      )}
    </div>
  )
}
