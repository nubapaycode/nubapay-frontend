import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { AttendeeDetailSheet } from '@/components/accreditation/AttendeeDetailSheet'
import { deleteAttendee, resendAttendeeQr, type Attendee, type FormField } from '@/lib/accreditation'

jest.mock('@/components/accreditation/AccreditationEventContext', () => ({
  useAccreditationEvent: () => ({ event: { id: 'ev', name: 'Congreso', starts_at: null, config: {} } }),
}))
jest.mock('@/lib/accreditation', () => ({
  ...jest.requireActual('@/lib/accreditation'),
  deleteAttendee: jest.fn(),
  resendAttendeeQr: jest.fn(),
  downloadAccreditationPdf: jest.fn(),
}))

const attendee: Attendee = {
  id: 'a1',
  order_id: 'o1',
  order_number: 12,
  first_name: 'Ana',
  last_name: 'Pérez',
  dni: null,
  organization: 'Acme',
  email: 'ana@x.com',
  phone: '+54 9 11 5555 1234',
  answers: { cargo: 'Prensa' },
  whatsapp: false,
  checked_in: true,
  checked_in_at: '2026-12-10T15:00:00Z',
  cancelled: false,
  created_at: '2026-12-01T12:00:00Z',
}
const fields = [{ key: 'cargo', label: 'Cargo', type: 'text', builtin: false }] as unknown as FormField[]

describe('AttendeeDetailSheet', () => {
  beforeEach(() => jest.clearAllMocks())

  it('muestra el estado, el contacto y las respuestas del formulario', () => {
    render(<AttendeeDetailSheet attendee={attendee} fields={fields} eventId="ev" onClose={jest.fn()} onRemoved={jest.fn()} />)
    expect(screen.getByRole('heading', { name: 'Ana Pérez' })).toBeInTheDocument()
    expect(screen.getByText('Acreditado')).toBeInTheDocument()
    expect(screen.getByText('Cargo')).toBeInTheDocument()
    expect(screen.getByText('Prensa')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Abrir chat de WhatsApp' })).toHaveAttribute('href', 'https://wa.me/5491155551234')
  })

  it('reenvía el QR y avisa a qué email', async () => {
    jest.mocked(resendAttendeeQr).mockResolvedValue({ ok: true, data: undefined } as never)
    render(<AttendeeDetailSheet attendee={attendee} fields={fields} eventId="ev" onClose={jest.fn()} onRemoved={jest.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Reenviar QR' }))
    expect(resendAttendeeQr).toHaveBeenCalledWith('ev', 'a1')
    expect(await screen.findByText('Reenviamos el QR a ana@x.com.')).toBeInTheDocument()
  })

  it('pide confirmar dentro del panel antes de dar de baja', async () => {
    jest.mocked(deleteAttendee).mockResolvedValue({ ok: true, data: undefined } as never)
    const onRemoved = jest.fn()
    render(<AttendeeDetailSheet attendee={attendee} fields={fields} eventId="ev" onClose={jest.fn()} onRemoved={onRemoved} />)
    await userEvent.click(screen.getByRole('button', { name: 'Dar de baja' }))
    expect(deleteAttendee).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Sí, dar de baja' }))
    expect(deleteAttendee).toHaveBeenCalledWith('ev', 'a1')
    await waitFor(() => expect(onRemoved).toHaveBeenCalled())
  })
})
