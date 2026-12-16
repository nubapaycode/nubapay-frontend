import { type DoorAttendee, type FormField } from '@/lib/accreditation'
import { representativeFields, representativesOf } from '@/lib/representatives'

const field = (label: string, type = 'text') => ({ key: label, label, type, required: false }) as FormField
const person = (answers: DoorAttendee['answers'], entered_by: string[] = []) => ({ answers, entered_by }) as DoorAttendee

it('reconoce la columna aunque se llame distinto', () => {
  const yes = ['Representante', 'REPRESENTANTES', 'Representante 2', 'Nombre del representante', 'Represetantes', 'Representates', 'Apoderado', 'Suplente']
  const no = ['Mesa', 'DNI representante', 'Celular del representante', 'Cantidad de representantes', 'Presente']
  expect(representativeFields([...yes, ...no].map(l => field(l))).map(f => f.label)).toEqual(yes)
  expect(representativeFields([field('Representante', 'checkbox')])).toEqual([])
})

it.each([
  ['Ana Paz, Leo Ruiz y Bruno Díaz', ['Ana Paz', 'Leo Ruiz', 'Bruno Díaz']],
  ['Paz, Ana / Ruiz, Leo', ['Paz, Ana', 'Ruiz, Leo']],
  ['1. Ana Paz\n2) Leo Ruiz\n', ['Ana Paz', 'Leo Ruiz']],
  ['Ana Paz - Leo Ruiz; ana paz', ['Ana Paz', 'Leo Ruiz']],
  ['María José García-Pérez', ['María José García-Pérez']],
  ['-', []],
  ['Ninguno', []],
])('separa los nombres: %s', (text, names) => {
  expect(representativesOf(person({ r: text }), [{ ...field('Representante'), key: 'r' }])).toEqual(names)
})

it('junta varias columnas y conserva a los ya elegidos', () => {
  const fields = [field('Representante 1'), field('Representante 2')]
  expect(representativesOf(person({ 'Representante 1': 'Ana', 'Representante 2': ['Leo', 'Ana'] }, ['Eva']), fields)).toEqual(['Ana', 'Leo', 'Eva'])
  expect(representativesOf(person({}), fields)).toEqual([])
})
