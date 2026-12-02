/** @jest-environment node */
import JSZip from 'jszip'

import { safeFileName, zipFiles } from '@/lib/courtesyQrPdf'

describe('courtesyQrPdf', () => {
  it('arma un zip con todos los archivos', async () => {
    const blob = await zipFiles([
      { name: 'a.pdf', data: new Uint8Array([1, 2, 3]) },
      { name: 'b.pdf', data: new Uint8Array([4, 5]) },
    ])
    const zip = await JSZip.loadAsync(await blob.arrayBuffer())
    expect(Object.keys(zip.files).sort()).toEqual(['a.pdf', 'b.pdf'])
    expect(Array.from(await zip.file('b.pdf')!.async('uint8array'))).toEqual([4, 5])
  })

  it('nombres de archivo seguros', () => {
    expect(safeFileName('cortesias Recital Playa Ñandú / Prensa')).toBe('cortesias-Recital-Playa-Nandu-Prensa')
  })
})
