import type { IconType } from 'react-icons'
import { FaFacebook, FaGlobe, FaInstagram, FaLinkedin, FaTiktok, FaWhatsapp, FaXTwitter, FaYoutube } from 'react-icons/fa6'

import type { SocialKey } from '@/lib/accreditation'

/** Logos de redes (Font Awesome Brands vía react-icons; lucide ya no trae marcas). */
const ICONS: Record<SocialKey, IconType> = {
  website: FaGlobe,
  instagram: FaInstagram,
  x: FaXTwitter,
  facebook: FaFacebook,
  tiktok: FaTiktok,
  linkedin: FaLinkedin,
  youtube: FaYoutube,
  whatsapp: FaWhatsapp,
}

export function SocialIcon({ network, size = 14, className }: { network: SocialKey; size?: number; className?: string }) {
  const Icon = ICONS[network]
  return <Icon size={size} className={className} aria-hidden />
}
