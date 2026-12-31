import { filledText, mergeFilled } from '@/components/accreditation/roster/usePersonFiles'

test('lo leído se suma al formulario sin pisar lo escrito, y de un vencimiento queda el más lejano', () => {
  const form = { full_name: 'Ana', birth_date: '1990-01-01', expirations: [{ name: 'dni', expires_on: '2025-01-01' }, { name: 'Carnet', expires_on: '2030-01-01' }] }
  const filled = {
    match: true,
    birth_date: '2010-05-03',
    expirations: [
      { name: 'DNI', expires_on: '2035-01-01' },
      { name: 'Carnet', expires_on: '2027-01-01' },
      { name: 'Libreta sanitaria', expires_on: '2027-06-01' },
    ],
  }
  expect(mergeFilled(form, filled)).toEqual({
    full_name: 'Ana',
    birth_date: '1990-01-01',
    expirations: [
      { name: 'dni', expires_on: '2035-01-01' },
      { name: 'Carnet', expires_on: '2030-01-01' },
      { name: 'Libreta sanitaria', expires_on: '2027-06-01' },
    ],
  })
  expect(mergeFilled({ birth_date: '', expirations: [] }, filled).birth_date).toBe('2010-05-03')
})

test('dice qué se completó; sin nada nuevo no dice nada', () => {
  expect(filledText({ match: true, birth_date: '2010-05-03', doc_expires_on: '2027-06-01' })).toBe('Se completó con AI: nació el 03/05/2010 · el documento vence el 01/06/2027.')
  expect(filledText({ match: true })).toBe('')
})
