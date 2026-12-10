import { normalizeCapInput } from '@/lib/paymentAccounts'

describe('normalizeCapInput', () => {
  it('vacío es sin tope', () => {
    expect(normalizeCapInput('')).toBeNull()
    expect(normalizeCapInput('   ')).toBeNull()
  })

  it('acepta el formato argentino', () => {
    expect(normalizeCapInput('1.500.000')).toBe('1500000')
    expect(normalizeCapInput('2500,50')).toBe('2500.50')
    expect(normalizeCapInput('$ 300.000')).toBe('300000')
  })

  it('rechaza lo que no es un monto positivo', () => {
    expect(normalizeCapInput('abc')).toBeUndefined()
    expect(normalizeCapInput('0')).toBeUndefined()
    expect(normalizeCapInput('-5')).toBeUndefined()
    expect(normalizeCapInput('1,234')).toBeUndefined()
  })
})
