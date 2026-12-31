import { fireEvent, render, screen, waitFor } from '@testing-library/react'

import { readingWarnings, usePeopleFromDocument } from '@/components/accreditation/roster/PeopleFromDocument'
import type { Contractor, DocumentReading, RosterApi } from '@/lib/accreditationRoster'

const cover = { role: null, insurance_type: 'AP' as const, insurer: 'Seguros Galicia S.A.' }
const reading: DocumentReading = {
  load_id: 'l1',
  document_type: 'ap',
  insurer: 'Seguros Galicia S.A.',
  policy_number: '123',
  holder: 'Empresa',
  valid_from: '2026-11-12',
  valid_to: '2026-11-28',
  declared_count: 3,
  people: [
    { full_name: 'Gomez Ana', dni: '30111222', ...cover, existing_in: null },
    { full_name: 'Perez Juan', dni: '', ...cover, existing_in: null },
    { full_name: 'Diaz Luz', dni: '30111333', ...cover, existing_in: 'Otra SRL' },
  ],
  vehicles: [],
}
const contractor = {
  id: 'c1',
  business_name: 'Empresa',
  day_phases: { '2026-12-15': [] },
  documents: [{ key: 'ap_insurance', state: 'missing' }],
  people: [],
} as unknown as Contractor

function setup(over: Partial<Record<keyof RosterApi, jest.Mock>> = {}, docKey: string | null = null) {
  const api = {
    readPeople: jest.fn().mockResolvedValue({ ok: true, data: reading }),
    confirmLoad: jest
      .fn()
      .mockResolvedValue({ ok: true, data: { contractor, added: { people: 1, vehicles: 0 }, skipped: [] } }),
    ...over,
  }
  const file = new File(['x'], 'poliza.pdf', { type: 'application/pdf' })
  function Host() {
    const r = usePeopleFromDocument({ api: api as unknown as RosterApi, contractor, onChanged: async () => {} })
    return (
      <>
        <button onClick={() => (docKey ? r.readUploaded(file, { docKey }) : r.readNew(file))}>leer</button>
        {r.ui}
      </>
    )
  }
  render(<Host />)
  fireEvent.click(screen.getByText('leer'))
  return api
}

test('confirma solo a las personas nuevas y con DNI, y avisa que quedan pendientes', async () => {
  const api = setup()
  expect(await screen.findByText('Ya está en Otra SRL')).toBeInTheDocument()
  expect(screen.getByText('1 persona no se agrega acá: ya está en Otra SRL.')).toBeInTheDocument()
  expect(api.confirmLoad).not.toHaveBeenCalled()
  fireEvent.click(screen.getByText('Agregar 1 persona'))
  expect(await screen.findByText(/Se agregó 1 persona. Pendiente de aprobación.*1 persona no se agrega acá: ya está en Otra SRL/)).toBeInTheDocument()
  expect(api.confirmLoad).toHaveBeenCalledWith('l1', {
    people: [{ full_name: 'Gomez Ana', dni: '30111222', ...cover }],
    vehicles: [],
  })
})

test('sin nadie nuevo, manda a aprobar solo el vencimiento del documento', async () => {
  const known = { ...reading, people: [reading.people[2]] }
  const api = setup({ readPeople: jest.fn().mockResolvedValue({ ok: true, data: known }) }, 'ap_insurance')
  expect(await screen.findByText(/vencimiento \(28\/11\/2026\) queda pendiente/)).toBeInTheDocument()
  expect(api.readPeople).toHaveBeenCalledWith('c1', expect.any(File), { docKey: 'ap_insurance' })
  expect(api.confirmLoad).toHaveBeenCalledWith('l1', { people: [], vehicles: [] })
})

test('sin la AI configurada, subir un documento no muestra ningún error', async () => {
  const api = setup({ readPeople: jest.fn().mockResolvedValue({ ok: false, error: 'x', code: 'ai_not_configured' }) }, 'art')
  await waitFor(() => expect(api.readPeople).toHaveBeenCalled())
  await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument())
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('avisa si venció, si no cubre todos los días o si falta gente', () => {
  expect(readingWarnings(reading, contractor, '2026-12-30')).toEqual(['El documento venció el 28/11/2026.'])
  expect(readingWarnings({ ...reading, declared_count: 11 }, contractor, '2026-11-20')).toEqual([
    expect.stringContaining('antes del último día'),
    expect.stringContaining('11 personas y se leyeron 3'),
  ])
})

test('agrega los vehículos leídos, con la patente normalizada', async () => {
  const cars = {
    ...reading,
    people: [],
    vehicles: [
      { plate: 'AB123CD', brand_model: 'Ford Transit', color: 'Blanco', insurer: 'Sancor', existing_in: null },
      { plate: '', brand_model: 'Fiat Fiorino', color: null, insurer: 'Sancor', existing_in: null },
    ],
  }
  const api = setup({
    readPeople: jest.fn().mockResolvedValue({ ok: true, data: cars }),
    confirmLoad: jest.fn().mockResolvedValue({ ok: true, data: { contractor, added: { people: 0, vehicles: 2 }, skipped: [] } }),
  })
  expect(await screen.findByText('Agregar 1 vehículo')).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Patente, fila 2'), { target: { value: 'aa 456 bb' } })
  fireEvent.click(screen.getByLabelText('Agregar aa 456 bb'))
  fireEvent.click(screen.getByText('Agregar 2 vehículos'))
  expect(await screen.findByText(/Se agregaron 2 vehículos/)).toBeInTheDocument()
  expect(api.confirmLoad).toHaveBeenCalledWith('l1', {
    people: [],
    vehicles: [
      { plate: 'AB123CD', brand_model: 'Ford Transit', color: 'Blanco', insurer: 'Sancor' },
      { plate: 'AA456BB', brand_model: 'Fiat Fiorino', color: null, insurer: 'Sancor' },
    ],
  })
})

test('la edad y los vencimientos se muestran como un dato y se guardan con la persona', async () => {
  const extra = { birth_date: '2010-05-03', age: 16, minor: true, expirations: [{ name: 'DNI', expires_on: '2025-02-01', expired: true }] }
  const people = [{ full_name: 'Gomez Ana', dni: '50111222', ...cover, existing_in: null, ...extra }]
  const api = setup({ readPeople: jest.fn().mockResolvedValue({ ok: true, data: { ...reading, declared_count: 1, people } }) })
  expect(await screen.findByText('Menor de edad (16 años) · DNI vencido el 01/02/2025')).toBeInTheDocument()
  expect(screen.getByLabelText('Agregar a Gomez Ana')).toBeChecked()
  fireEvent.click(screen.getByText('Agregar 1 persona'))
  await waitFor(() => expect(api.confirmLoad).toHaveBeenCalled())
  expect(api.confirmLoad.mock.calls[0][1].people[0]).toMatchObject({ birth_date: '2010-05-03', expirations: extra.expirations })
})

test('el mismo documento en otra empresa dice dónde está ya cargado el personal', async () => {
  const api = setup({ readPeople: jest.fn().mockResolvedValue({ ok: true, data: { ...reading, valid_to: null, people: [reading.people[2]] } }) })
  expect(await screen.findByRole('alert')).toHaveTextContent(/No se agregó nada.*1 persona.*ya está cargado en Otra SRL/)
  expect(api.confirmLoad).not.toHaveBeenCalled()
})
