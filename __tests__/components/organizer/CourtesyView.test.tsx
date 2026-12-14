import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { CourtesyView } from '@/components/organizer/CourtesyView'
import {
  createCourtesy,
  createCourtesyBatch,
  fetchCourtesies,
  fetchCourtesyBatchCodes,
  fetchCourtesyBatches,
  fetchCourtesyProducts,
  type CourtesyProduct,
} from '@/lib/courtesies'
import { courtesyPdf, downloadBlob, zipFiles } from '@/lib/courtesyQrPdf'
import { fetchTickets, type WorkspaceTicket } from '@/lib/organizerWorkspace'
import { fetchParkingLots } from '@/lib/parkingLots'

// El calendario propio se reemplaza por un campo de texto para poder escribir la fecha en los tests.
jest.mock('@/components/organizer/DateTimeField', () => ({
  DateTimeField: ({ id, value, onChange }: { id?: string; value: string; onChange: (v: string) => void }) => (
    <input id={id} value={value} onChange={e => onChange(e.target.value)} />
  ),
}))

jest.mock('@/lib/courtesies', () => ({
  ...jest.requireActual('@/lib/courtesies'),
  fetchCourtesyProducts: jest.fn(),
  createCourtesy: jest.fn(),
  fetchCourtesies: jest.fn(),
  createCourtesyBatch: jest.fn(),
  fetchCourtesyBatches: jest.fn(),
  fetchCourtesyBatchCodes: jest.fn(),
}))
jest.mock('@/lib/organizerWorkspace', () => ({ fetchTickets: jest.fn() }))
jest.mock('@/lib/parkingLots', () => ({ fetchParkingLots: jest.fn() }))
jest.mock('@/lib/courtesyQrPdf', () => ({
  courtesyPdf: jest.fn(),
  zipFiles: jest.fn(),
  downloadBlob: jest.fn(),
  safeFileName: (s: string) => s,
}))

const t = (id: string, name: string, kind: 'parking' | 'ticket'): WorkspaceTicket =>
  ({ id, name, kind, description: '', price: 1000, currency: 'ARS', stock: null, sold: 0, sort_order: 0, is_active: true }) as WorkspaceTicket

const EMPTY_PAGE = { page: 1, page_size: 10, total: 0 }

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(fetchCourtesies).mockResolvedValue({ ok: true, data: { courtesies: [], whatsappEnabled: false, pagination: EMPTY_PAGE } })
  jest.mocked(fetchCourtesyBatches).mockResolvedValue({ ok: true, data: { batches: [], pagination: EMPTY_PAGE } })
  jest.mocked(fetchParkingLots).mockResolvedValue({ ok: true, data: [] })
  jest.mocked(fetchTickets).mockImplementation(async (_ev, kind) => ({
    ok: true,
    tickets: kind === 'parking' ? [t('auto', 'Auto', 'parking')] : [t('gral', 'General', 'ticket')],
  }))
})

describe('CourtesyView', () => {
  it('con solo parking no pregunta el tipo: pide patente y DNI y genera', async () => {
    jest.mocked(createCourtesy).mockResolvedValue({
      ok: true,
      data: { id: 'o1', order_number: 12, event_id: 'ev', event_name: null, parking_lot_id: null, parking_lot_name: null, customer_name: 'Ana', customer_email: 'ana@x.com', vehicle_plate: 'AB123CD', whatsapp: false, item: 'Auto', quantity: 1, status: 'paid', created_at: null },
    })
    const user = userEvent.setup()
    render(<CourtesyView eventId="ev" modules={['parking']} />)
    await user.click(screen.getByRole('button', { name: /A nombre de alguien/ }))
    expect(screen.queryByRole('radiogroup', { name: 'Tipo de cortesía' })).not.toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Auto' })).toBeInTheDocument())
    await user.type(screen.getByLabelText('Nombre y apellido'), 'Ana Pérez')
    await user.type(screen.getByLabelText('Email'), 'ana@x.com')
    await user.type(screen.getByLabelText('Patente'), 'AB123CD')
    await user.type(screen.getByLabelText('DNI del titular'), '30123456')
    await user.click(screen.getByRole('button', { name: 'Generar cortesía' }))
    await waitFor(() =>
      expect(createCourtesy).toHaveBeenCalledWith('ev', expect.objectContaining({
        kind: 'parking', ticket_id: 'auto', customer_name: 'Ana Pérez', customer_email: 'ana@x.com', vehicle_plate: 'AB123CD', customer_dni: '30123456',
      })),
    )
    expect(await screen.findByRole('status')).toHaveTextContent('le mandamos el QR a ana@x.com')
    // El formulario queda listo para la siguiente.
    expect(screen.getByLabelText('Nombre y apellido')).toHaveValue('')
    expect(fetchCourtesies).toHaveBeenCalledTimes(2)
  })

  it('con WhatsApp activo pide celular y avisa que el QR también salió por WhatsApp', async () => {
    jest.mocked(fetchCourtesies).mockResolvedValue({ ok: true, data: { courtesies: [], whatsappEnabled: true, pagination: EMPTY_PAGE } })
    jest.mocked(createCourtesy).mockResolvedValue({
      ok: true,
      data: { id: 'o2', order_number: 13, event_id: 'ev', event_name: null, parking_lot_id: null, parking_lot_name: null, customer_name: 'Ana', customer_email: 'ana@x.com', vehicle_plate: null, whatsapp: true, item: 'General', quantity: 1, status: 'paid', created_at: null },
    })
    const user = userEvent.setup()
    render(<CourtesyView eventId="ev" modules={['tickets']} />)
    await user.click(screen.getByRole('button', { name: /A nombre de alguien/ }))
    expect(await screen.findByText('Si lo cargás, también le llega el QR por WhatsApp.')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('radio', { name: 'General' })).toBeInTheDocument())
    await user.type(screen.getByLabelText('Nombre y apellido'), 'Ana Pérez')
    await user.type(screen.getByLabelText('Email'), 'ana@x.com')
    await user.type(screen.getByLabelText(/Celular/), '11 5555-1234')
    await user.click(screen.getByRole('button', { name: 'Generar cortesía' }))
    await waitFor(() => expect(createCourtesy).toHaveBeenCalledWith('ev', expect.objectContaining({ customer_phone: '11 5555-1234' })))
    expect(await screen.findByRole('status')).toHaveTextContent('ana@x.com y por WhatsApp.')
  })

  it('con parking y entradas deja elegir; la entrada pide cantidad y no patente', async () => {
    const user = userEvent.setup()
    render(<CourtesyView eventId="ev" modules={['parking', 'tickets']} />)
    await user.click(screen.getByRole('button', { name: /A nombre de alguien/ }))
    await user.click(screen.getByRole('radio', { name: 'Entrada' }))
    await waitFor(() => expect(screen.getByRole('radio', { name: 'General' })).toBeInTheDocument())
    expect(screen.getByLabelText('Cantidad')).toBeInTheDocument()
    expect(screen.queryByLabelText('Patente')).not.toBeInTheDocument()
  })

  it('muestra el error del servidor (ej. patente repetida)', async () => {
    jest.mocked(createCourtesy).mockResolvedValue({ ok: false, error: 'Esta patente ya tiene un lugar de parking para este evento.', field: 'vehicle_plate' })
    const user = userEvent.setup()
    render(<CourtesyView eventId="ev" modules={['parking']} />)
    await user.click(screen.getByRole('button', { name: /A nombre de alguien/ }))
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Auto' })).toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: 'Generar cortesía' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Esta patente ya tiene un lugar')
    expect(screen.getByLabelText('Patente')).toHaveClass('border-red-300')
  })

  it('en el panel del estacionamiento primero se elige el evento', async () => {
    const user = userEvent.setup()
    render(<CourtesyView eventId="base" modules={['parking']} events={[{ id: 'ev1', name: 'Festival Uno' }]} />)
    await user.click(await screen.findByRole('button', { name: 'Generar cortesías' }))
    expect(screen.getByRole('button', { name: /Generar .*cortesías y descargar/ })).toBeDisabled()
    expect(fetchTickets).not.toHaveBeenCalled()
    await user.click(screen.getByLabelText('Evento'))
    await user.click(screen.getByRole('option', { name: 'Festival Uno' }))
    await waitFor(() => expect(fetchTickets).toHaveBeenCalledWith('ev1', 'parking'))
    // La lista de cortesías es la de todo el estacionamiento.
    expect(fetchCourtesies).toHaveBeenCalledWith('base', { page: 1, pageSize: 10 })
  })

  it('por cantidad (lo principal): elige la playa, genera el lote y descarga los PDF', async () => {
    jest.mocked(fetchParkingLots).mockResolvedValue({
      ok: true,
      data: [
        { id: 'main', name: 'Playa principal', is_main: true, created_at: null },
        { id: 'norte', name: 'Playa Norte', is_main: false, created_at: null },
      ],
    })
    const batch = {
      id: 'b1', event_id: 'ev', event_name: 'Festival', parking_lot_id: 'norte', parking_lot_name: 'Playa Norte',
      kind: 'parking' as const, item: 'Auto', quantity: 2, label: 'Prensa', used: 0, valid_from: null, valid_until: null, created_at: null,
    }
    jest.mocked(createCourtesyBatch).mockResolvedValue({ ok: true, data: batch })
    jest.mocked(fetchCourtesyBatchCodes).mockResolvedValue({
      ok: true,
      data: { batch, eventStartsAt: null, codes: [{ qr: 'o1', order_number: 1, status: 'paid' }, { qr: 'o2', order_number: 2, status: 'paid' }] },
    })
    jest.mocked(courtesyPdf).mockResolvedValue(new ArrayBuffer(1))
    jest.mocked(zipFiles).mockResolvedValue(new Blob(['zip']))
    const user = userEvent.setup()
    render(<CourtesyView eventId="ev" modules={['parking']} />)
    await user.click(await screen.findByRole('button', { name: 'Generar cortesías' }))
    // No pide nombre ni email.
    expect(screen.queryByLabelText('Email')).not.toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Auto' })).toBeInTheDocument())
    await waitFor(() => expect(screen.getByLabelText('Playa')).toHaveTextContent('Playa principal'))
    await user.click(screen.getByLabelText('Playa'))
    await user.click(screen.getByRole('option', { name: 'Playa Norte' }))
    await user.clear(screen.getByLabelText('Cantidad'))
    await user.type(screen.getByLabelText('Cantidad'), '2')
    await user.type(screen.getByLabelText(/Para quién/), 'Prensa')
    await user.click(screen.getByRole('button', { name: 'Generar 2 cortesías y descargar' }))
    await waitFor(() =>
      expect(createCourtesyBatch).toHaveBeenCalledWith('ev', {
        kind: 'parking', ticket_id: 'auto', quantity: 2, label: 'Prensa', parking_lot_id: 'norte',
      }),
    )
    await waitFor(() => expect(downloadBlob).toHaveBeenCalledTimes(1))
    expect(courtesyPdf).toHaveBeenCalledTimes(2)
    expect(jest.mocked(zipFiles).mock.calls[0][0].map(f => f.name)).toEqual(['cortesia-1-pedido-1.pdf', 'cortesia-2-pedido-2.pdf'])
    expect(await screen.findByRole('status')).toHaveTextContent('Generamos 2 cortesías para Playa Norte')
  })

  it('lista los lotes y las cortesías a nombre en pestañas', async () => {
    jest.mocked(fetchCourtesyBatches).mockResolvedValue({
      ok: true,
      data: {
        batches: [{ id: 'b1', event_id: 'ev', event_name: null, parking_lot_id: null, parking_lot_name: null, kind: 'ticket', item: 'General', quantity: 20, label: 'Prensa', used: 5, valid_from: null, valid_until: null, created_at: null }],
        pagination: { page: 1, page_size: 10, total: 1 },
      },
    })
    jest.mocked(fetchCourtesies).mockResolvedValue({
      ok: true,
      data: {
        whatsappEnabled: false,
        pagination: { page: 1, page_size: 10, total: 1 },
        courtesies: [{ id: 'o1', order_number: 7, event_id: 'ev', event_name: null, parking_lot_id: null, parking_lot_name: null, customer_name: 'Ana Pérez', customer_email: 'ana@x.com', vehicle_plate: null, whatsapp: false, item: 'General', quantity: 2, status: 'delivered', created_at: null }],
      },
    })
    const user = userEvent.setup()
    render(<CourtesyView eventId="ev" modules={['tickets']} />)
    expect(await screen.findByText('20 × General')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Descargar los QR de 20 × General' })).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: /A nombre/ }))
    expect(screen.getByText('Ana Pérez')).toBeInTheDocument()
    expect(screen.getAllByText('Usada').length).toBeGreaterThan(0)
  })

  it('pagina los lotes de a 10 y pide la página elegida al backend', async () => {
    const batch = (id: string, page: number) => ({
      id, event_id: 'ev', event_name: null, parking_lot_id: null, parking_lot_name: null,
      kind: 'parking' as const, item: 'Auto', quantity: 5, label: `Lote pág ${page}`, used: 0, valid_from: null, valid_until: null, created_at: null,
    })
    jest.mocked(fetchCourtesyBatches).mockImplementation(async (_ev, opts) => {
      const page = opts?.page ?? 1
      return { ok: true, data: { batches: [batch(`b${page}`, page)], pagination: { page, page_size: 10, total: 25 } } }
    })
    const user = userEvent.setup()
    render(<CourtesyView eventId="ev" modules={['parking']} />)
    expect(await screen.findByText(/Lote pág 1/)).toBeInTheDocument()
    expect(fetchCourtesyBatches).toHaveBeenLastCalledWith('ev', { page: 1, pageSize: 10 })

    await user.click(screen.getByRole('button', { name: '3' }))
    expect(await screen.findByText(/Lote pág 3/)).toBeInTheDocument()
    expect(fetchCourtesyBatches).toHaveBeenLastCalledWith('ev', { page: 3, pageSize: 10 })
  })

  it('no muestra la barra de paginación si todo entra en una página', async () => {
    jest.mocked(fetchCourtesyBatches).mockResolvedValue({
      ok: true,
      data: { batches: [], pagination: { page: 1, page_size: 10, total: 10 } },
    })
    render(<CourtesyView eventId="ev" modules={['parking']} />)
    await waitFor(() => expect(fetchCourtesyBatches).toHaveBeenCalled())
    await act(async () => {}) // deja asentar las respuestas antes de mirar
    expect(screen.queryByRole('navigation', { name: 'Paginación' })).not.toBeInTheDocument()
  })

  it('pagina las cortesías a nombre', async () => {
    const c = (page: number) => ({
      id: `c${page}`, order_number: page, event_id: 'ev', event_name: null, parking_lot_id: null, parking_lot_name: null,
      customer_name: `Persona pág ${page}`, customer_email: 'p@x.com', vehicle_plate: null, whatsapp: false,
      item: 'General', quantity: 1, status: 'paid', created_at: null,
    })
    jest.mocked(fetchCourtesies).mockImplementation(async (_ev, opts) => {
      const page = opts?.page ?? 1
      return { ok: true, data: { courtesies: [c(page)], whatsappEnabled: false, pagination: { page, page_size: 10, total: 12 } } }
    })
    const user = userEvent.setup()
    render(<CourtesyView eventId="ev" modules={['tickets']} />)
    await user.click(screen.getByRole('button', { name: /A nombre de alguien/ }))
    expect(await screen.findByText('Persona pág 1')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '2' }))
    expect(await screen.findByText('Persona pág 2')).toBeInTheDocument()
    expect(fetchCourtesies).toHaveBeenLastCalledWith('ev', { page: 2, pageSize: 10 })
  })

  describe('vigencia de los lotes', () => {
    const baseBatch = {
      id: 'b1', event_id: 'ev', event_name: null, parking_lot_id: null, parking_lot_name: null,
      kind: 'parking' as const, item: 'Auto', quantity: 2, label: 'Prensa', used: 0, created_at: null,
    }

    async function fillAndSubmit(fields: { from?: string; until?: string }) {
      render(<CourtesyView eventId="ev" modules={['parking']} />)
      await userEvent.setup().click(await screen.findByRole('button', { name: 'Generar cortesías' }))
      await waitFor(() => expect(screen.getByRole('radio', { name: 'Auto' })).toBeInTheDocument())
      if (fields.from) fireEvent.change(screen.getByLabelText(/Válida desde/), { target: { value: fields.from } })
      if (fields.until) fireEvent.change(screen.getByLabelText(/Válida hasta/), { target: { value: fields.until } })
      await userEvent.setup().click(screen.getByRole('button', { name: /Generar 10 cortesías/ }))
    }

    it('manda la vigencia en ISO y la deja afuera si no se completa', async () => {
      jest.mocked(createCourtesyBatch).mockResolvedValue({ ok: true, data: { ...baseBatch, valid_from: null, valid_until: null } })
      jest.mocked(fetchCourtesyBatchCodes).mockResolvedValue({
        ok: true,
        data: { batch: { ...baseBatch, valid_from: null, valid_until: null }, eventStartsAt: null, codes: [{ qr: 'o1', order_number: 1, status: 'paid' }] },
      })
      jest.mocked(courtesyPdf).mockResolvedValue(new ArrayBuffer(1))
      jest.mocked(zipFiles).mockResolvedValue(new Blob(['zip']))
      await fillAndSubmit({ from: '2099-12-12T09:00', until: '2099-12-12T18:00' })
      await waitFor(() => expect(createCourtesyBatch).toHaveBeenCalled())
      expect(jest.mocked(createCourtesyBatch).mock.calls[0][1]).toMatchObject({
        valid_from: new Date('2099-12-12T09:00:00-03:00').toISOString(),
        valid_until: new Date('2099-12-12T18:00:00-03:00').toISOString(),
      })
    })

    it('sin fechas no manda vigencia (el lote no vence)', async () => {
      jest.mocked(createCourtesyBatch).mockResolvedValue({ ok: false, error: 'x' })
      await fillAndSubmit({})
      await waitFor(() => expect(createCourtesyBatch).toHaveBeenCalled())
      const payload = jest.mocked(createCourtesyBatch).mock.calls[0][1]
      expect(payload).not.toHaveProperty('valid_from')
      expect(payload).not.toHaveProperty('valid_until')
    })

    it('rechaza un vencimiento que ya pasó, sin llamar al backend', async () => {
      await fillAndSubmit({ until: '2000-01-01T10:00' })
      expect(await screen.findByText('El vencimiento tiene que ser una fecha futura')).toBeInTheDocument()
      expect(createCourtesyBatch).not.toHaveBeenCalled()
    })

    it('rechaza un vencimiento anterior al inicio', async () => {
      await fillAndSubmit({ from: '2099-12-12T18:00', until: '2099-12-12T09:00' })
      expect(await screen.findByText('El vencimiento tiene que ser posterior al inicio')).toBeInTheDocument()
      expect(createCourtesyBatch).not.toHaveBeenCalled()
    })

    it('en la lista marca vencido en rojo y muestra cuándo vence el que sigue vigente', async () => {
      jest.mocked(fetchCourtesyBatches).mockResolvedValue({
        ok: true,
        data: {
          batches: [
            { ...baseBatch, id: 'old', label: 'Viejo', valid_from: null, valid_until: '2000-01-01T12:00:00Z' },
            { ...baseBatch, id: 'new', label: 'Nuevo', valid_from: null, valid_until: '2099-01-01T12:00:00Z' },
          ],
          pagination: { page: 1, page_size: 10, total: 2 },
        },
      })
      render(<CourtesyView eventId="ev" modules={['parking']} />)
      expect(await screen.findByText(/^Venció /)).toHaveClass('text-red-600')
      expect(screen.getByText(/^Vence /)).not.toHaveClass('text-red-600')
      // 12:00 UTC son las 09:00 en Argentina, estés donde estés.
      expect(screen.getByText(/^Vence /)).toHaveTextContent('09:00')
      expect(screen.getByText(/^Venció /)).toHaveTextContent('09:00')
    })
  })

  it('sin parking, entradas ni catálogo lo avisa', () => {
    render(<CourtesyView eventId="ev" modules={[]} />)
    expect(screen.getByText('Tu cuenta no tiene parking, entradas ni catálogo habilitados.')).toBeInTheDocument()
  })

  describe('productos del catálogo', () => {
    const p = (id: string, name: string, over: Partial<CourtesyProduct> = {}): CourtesyProduct => ({
      id, name, type: 'single', category_name: null, image_url: null, is_active: true, remaining: null, ...over,
    })
    const sent = {
      id: 'o9', order_number: 9, event_id: 'ev', event_name: null, parking_lot_id: null, parking_lot_name: null,
      customer_name: 'Ana', customer_email: 'ana@x.com', vehicle_plate: null, whatsapp: false, item: 'Cerveza', quantity: 3,
      items: [{ name: 'Cerveza', quantity: 1 }, { name: 'Hamburguesa', quantity: 2 }], status: 'paid', created_at: null,
    }

    beforeEach(() => {
      jest.mocked(fetchCourtesyProducts).mockResolvedValue({
        ok: true,
        data: [
          p('hb', 'Hamburguesa'),
          p('ce', 'Cerveza', { remaining: 1 }),
          p('re', 'Remera', { remaining: 0 }),
          p('co', 'Combo Amigos', { type: 'combo', is_active: false }),
        ],
      })
    })

    it('a nombre: varios productos con su cantidad en una sola cortesía', async () => {
      jest.mocked(createCourtesy).mockResolvedValue({ ok: true, data: sent })
      const user = userEvent.setup()
      render(<CourtesyView eventId="ev" modules={['catalogo']} />)
      await user.click(screen.getByRole('button', { name: /A nombre de alguien/ }))
      const add = await screen.findByRole('button', { name: 'Agregar Hamburguesa' })
      const submit = screen.getByRole('button', { name: 'Generar cortesía' })
      expect(submit).toBeDisabled()
      expect(screen.queryByLabelText('Cantidad')).not.toBeInTheDocument()
      await user.click(add)
      await user.click(add)
      await user.click(screen.getByRole('button', { name: 'Agregar Cerveza' }))
      // Queda una sola por el tope de venta, y la remera ya llegó al suyo.
      expect(screen.getByRole('button', { name: 'Agregar Cerveza' })).toBeDisabled()
      expect(screen.getByRole('button', { name: 'Agregar Remera' })).toBeDisabled()
      expect(screen.getByText('Combo · Pausado')).toBeInTheDocument()
      expect(screen.getByText('Incluye 2 × Hamburguesa, Cerveza.')).toBeInTheDocument()
      await user.type(screen.getByLabelText('Nombre y apellido'), 'Ana')
      await user.type(screen.getByLabelText('Email'), 'ana@x.com')
      await user.click(submit)
      await waitFor(() => expect(createCourtesy).toHaveBeenCalled())
      const payload = jest.mocked(createCourtesy).mock.calls[0][1]
      expect(payload).toMatchObject({
        kind: 'product',
        items: [{ product_id: 'hb', quantity: 2 }, { product_id: 'ce', quantity: 1 }],
      })
      expect(payload).not.toHaveProperty('ticket_id')
      expect(payload).not.toHaveProperty('quantity')
      // Queda listo para la siguiente y vuelve a pedir lo que queda.
      await waitFor(() => expect(screen.getByRole('group', { name: 'Cantidad de Hamburguesa' })).toHaveTextContent('0'))
      expect(fetchCourtesyProducts).toHaveBeenCalledTimes(2)
      expect(fetchTickets).not.toHaveBeenCalled()
    })

    it('muestra el error del tope debajo de los productos', async () => {
      jest.mocked(createCourtesy).mockResolvedValue({ ok: false, error: 'Queda 1 de Cerveza por el tope de venta en este evento', field: 'items' })
      const user = userEvent.setup()
      render(<CourtesyView eventId="ev" modules={['catalogo']} />)
      await user.click(screen.getByRole('button', { name: /A nombre de alguien/ }))
      await user.click(await screen.findByRole('button', { name: 'Agregar Cerveza' }))
      await user.click(screen.getByRole('button', { name: 'Generar cortesía' }))
      expect(await screen.findByRole('alert')).toHaveTextContent('Queda 1 de Cerveza')
    })

    it('por cantidad: un producto por lote y el PDF dice que es para retirar', async () => {
      const batch = {
        id: 'b9', event_id: 'ev', event_name: 'Festival', parking_lot_id: null, parking_lot_name: null,
        kind: 'product' as const, item: 'Hamburguesa', quantity: 10, label: null, used: 0, valid_from: null, valid_until: null, created_at: null,
      }
      jest.mocked(createCourtesyBatch).mockResolvedValue({ ok: true, data: batch })
      jest.mocked(fetchCourtesyBatchCodes).mockResolvedValue({
        ok: true,
        data: { batch, eventStartsAt: null, codes: [{ qr: 'o1', order_number: 1, status: 'paid' }] },
      })
      jest.mocked(courtesyPdf).mockResolvedValue(new ArrayBuffer(1))
      jest.mocked(zipFiles).mockResolvedValue(new Blob(['zip']))
      const user = userEvent.setup()
      render(<CourtesyView eventId="ev" modules={['tickets', 'catalogo']} />)
      await user.click(await screen.findByRole('button', { name: 'Generar cortesías' }))
      await user.click(screen.getByRole('radio', { name: 'Producto' }))
      expect(await screen.findByRole('radio', { name: 'Remera' })).toBeDisabled()
      await user.click(screen.getByRole('radio', { name: 'Hamburguesa' }))
      await user.click(screen.getByRole('button', { name: /Generar 10 cortesías/ }))
      await waitFor(() => expect(createCourtesyBatch).toHaveBeenCalledWith('ev', { kind: 'product', product_id: 'hb', quantity: 10, label: undefined }))
      await waitFor(() => expect(courtesyPdf).toHaveBeenCalled())
      expect(jest.mocked(courtesyPdf).mock.calls[0][0]).toMatchObject({
        item: 'Producto · Hamburguesa', note: 'Presentá este QR para retirarlo. Vale por una unidad.',
      })
    })

    it('la lista a nombre muestra todo lo que incluye', async () => {
      jest.mocked(fetchCourtesies).mockResolvedValue({
        ok: true,
        data: { whatsappEnabled: false, pagination: { page: 1, page_size: 10, total: 1 }, courtesies: [sent] },
      })
      render(<CourtesyView eventId="ev" modules={['catalogo']} />)
      expect(await screen.findByText('Cerveza, 2 × Hamburguesa')).toBeInTheDocument()
    })
  })
})
