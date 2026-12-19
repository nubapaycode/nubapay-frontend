import { TextDecoder, TextEncoder } from 'util'
Object.assign(globalThis, { TextEncoder, TextDecoder })

import { courtesyPdf, safeFileName } from '@/lib/courtesyQrPdf'

describe('courtesyQrPdf', () => {
  it('arma un solo PDF con una página por QR', async () => {
    const page = { eventName: 'Festival', item: 'Parking · Auto', footer: 'Cortesía' }
    const pdf = await courtesyPdf([{ ...page, qr: 'a' }, { ...page, qr: 'b' }, { ...page, qr: 'c' }])
    const text = new TextDecoder('latin1').decode(new Uint8Array(pdf))
    expect(text.startsWith('%PDF')).toBe(true)
    expect(text.match(/\/Type \/Page\b(?!s)/g)).toHaveLength(3)
  })

  it('nombres de archivo seguros', () => {
    expect(safeFileName('cortesias Recital Playa Ñandú / Prensa')).toBe('cortesias-Recital-Playa-Nandu-Prensa')
  })
})
