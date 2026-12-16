import { fmtEventDateTime, fmtEventDay } from '@/components/admin/format'

describe('fecha de inicio en el admin', () => {
  // 20/12 a las 22:00 en Argentina se guarda como 21/12 01:00 UTC.
  it('un evento común se convierte de UTC a hora argentina, también si cruza de día', () => {
    const e = { starts_at: '2026-12-21T01:00:00', is_accreditation: false }
    expect(fmtEventDay(e)).toBe('20 dic')
    expect(fmtEventDateTime(e)).toMatch(/^20\/12\/26, (22:00|10:00)/)
  })

  it('una acreditación ya está en hora argentina', () => {
    const e = { starts_at: '2026-12-20T22:00:00', is_accreditation: true }
    expect(fmtEventDay(e)).toBe('20 dic')
    expect(fmtEventDateTime(e)).toMatch(/^20\/12\/26, (22:00|10:00)/)
  })

  it('sin fecha', () => {
    expect(fmtEventDay({ starts_at: null })).toBe('—')
  })
})
