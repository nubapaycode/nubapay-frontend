import { render, waitFor } from '@testing-library/react'

import { IosInputZoomFix } from '@/components/IosInputZoomFix'

const addMeta = () => {
  const meta = document.createElement('meta')
  meta.name = 'viewport'
  meta.content = 'width=device-width, initial-scale=1'
  document.head.append(meta)
  return meta
}
const asDevice = (ua: string) => jest.spyOn(navigator, 'userAgent', 'get').mockReturnValue(ua)

afterEach(() => {
  document.head.innerHTML = ''
  jest.restoreAllMocks()
})

it('en iPhone los campos no agrandan la página, tampoco al cambiar de pantalla', async () => {
  asDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X)')
  const first = addMeta()
  render(<IosInputZoomFix />)
  expect(first.content).toBe('width=device-width, initial-scale=1, maximum-scale=1')
  const second = addMeta()
  await waitFor(() => expect(second.content).toContain('maximum-scale=1'))
})

it('en Android no se toca: perdería el zoom con los dedos', () => {
  asDevice('Mozilla/5.0 (Linux; Android 15; Pixel 9)')
  const meta = addMeta()
  render(<IosInputZoomFix />)
  expect(meta.content).not.toContain('maximum-scale')
})
