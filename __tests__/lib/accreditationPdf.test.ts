import { TextDecoder, TextEncoder } from 'util'
import { inflateSync } from 'zlib'
Object.assign(globalThis, { TextEncoder, TextDecoder })

import { courtesyPdf } from '@/lib/courtesyQrPdf'

describe('PDF de acreditación', () => {
  it('arma un PDF con el rótulo y la nota de acreditación', async () => {
    const buf = await courtesyPdf([{
      qr: '3f2a9c1e-0000-4000-a000-000000000001',
      kicker: 'ACREDITACIÓN',
      eventName: 'Congreso de Innovación 2027',
      item: 'Ana Pérez',
      label: 'Acme SA',
      dateLine: '20 de marzo de 2027 · Centro de Convenciones',
      note: 'Presentá este QR en la entrada. Es personal.',
      footer: '#3F2A9C1E',
    }])
    const text = new TextDecoder('latin1').decode(new Uint8Array(buf))
    expect(text.startsWith('%PDF')).toBe(true)
    // El contenido de la página va comprimido.
    const raw = Buffer.from(buf)
    const start = raw.indexOf('stream\n') + 'stream\n'.length
    const content = inflateSync(raw.subarray(start, raw.indexOf('endstream', start))).toString('latin1')
    expect(content).toContain('Ana P')
    expect(content).toContain('Es personal')
  })
})
