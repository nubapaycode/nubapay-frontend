import { fireEvent, render, screen, waitFor } from '@testing-library/react'

import { LoadReviewView } from '@/components/admin/accreditation/LoadReviewView'
import { platformAccreditation, type AdminLoadDetail } from '@/lib/platformAccreditation'

jest.mock('@/lib/platformAccreditation', () => ({
  platformAccreditation: { load: jest.fn(), loadFile: jest.fn(), review: jest.fn() },
}))
const api = platformAccreditation as unknown as Record<'load' | 'loadFile' | 'review', jest.Mock>

const row = (id: string, full_name: string, dni: string, read = true) => ({
  id, full_name, dni, role: null, approval: 'pending' as const, read_name: read ? full_name : null, read,
})
const load = {
  id: 'l1', status: 'pending', event_id: 'e1', event_name: 'Evento', contractor_id: 'c1', contractor: 'Empresa',
  file_name: 'poliza.pdf', content_type: 'application/pdf', doc_key: 'ap_insurance', document_type: 'ap', insurer: 'Galicia',
  people: 2, created_by: 'Ana', created_at: null, reviewed_by: null, reviewed_at: null, review_note: null,
  reading: { policy_number: '1', holder: null, valid_from: null, valid_to: '2099-01-15', declared_count: 3 },
  read_count: 2,
  vehicle_rows: [{ id: 'v1', plate: 'AB123CD', brand_model: 'Ford', color: null, approval: 'pending', read: true }],
  rows: [row('p1', 'Gomez Ana', '30111222'), row('p2', 'Perez Juan', '30111333', false)],
} as unknown as AdminLoadDetail

beforeEach(() => {
  jest.clearAllMocks()
  api.load.mockResolvedValue({ ok: true, data: { load } })
  api.loadFile.mockResolvedValue({ ok: true, data: { url: 'https://x.test/a.pdf', file_name: 'poliza.pdf' } })
  api.review.mockResolvedValue({ ok: true, data: { load } })
})

test('avisa lo que no coincide con lo leído y aprueba solo a los marcados, con las correcciones', async () => {
  render(<LoadReviewView loadId="l1" />)
  expect(await screen.findByText(/dice cubrir a 3 y la AI leyó 2/)).toBeInTheDocument()
  expect(screen.getByText(/que la AI no leyó/)).toBeInTheDocument()
  fireEvent.click(screen.getByLabelText('Aprobar a Perez Juan'))
  expect(screen.getByText(/queda rechazado \(1 persona\)/)).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('DNI, fila 1'), { target: { value: '30.111.223' } })
  fireEvent.click(screen.getByText('Aprobar 1 persona y 1 vehículo'))
  await waitFor(() =>
    expect(api.review).toHaveBeenCalledWith('l1', {
      decision: 'approve', approve: [{ id: 'p1', full_name: 'Gomez Ana', dni: '30111223' }],
      approve_vehicles: [{ id: 'v1', plate: 'AB123CD', brand_model: 'Ford' }], valid_to: '2099-01-15', note: '',
    }),
  )
})

test('muestra el error si otra persona ya la revisó', async () => {
  api.review.mockResolvedValue({ ok: false, error: 'Esta carga ya la revisó otra persona' })
  render(<LoadReviewView loadId="l1" />)
  fireEvent.click(await screen.findByText('Rechazar todo'))
  expect(await screen.findByText('Esta carga ya la revisó otra persona')).toBeInTheDocument()
  expect(api.review.mock.calls[0][1]).toMatchObject({ decision: 'reject', approve: [] })
})
