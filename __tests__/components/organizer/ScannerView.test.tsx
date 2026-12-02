import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { ScannerView } from '@/components/organizer/ScannerView'
import { previewQr, scanQr } from '@/lib/organizerWorkspace'
import type { Order } from '@/types'

jest.mock('@/lib/organizerWorkspace', () => ({ previewQr: jest.fn(), scanQr: jest.fn(), confirmCashPayment: jest.fn() }))
jest.mock('@/lib/scanner/beep', () => ({ unlockBeep: jest.fn() }))
jest.mock('@/components/organizer/scanner/ContinuousReader', () => ({ ContinuousReader: () => null }))

const ORDER_ID = '11111111-2222-3333-4444-555555555555'
// Cada frame de la cámara "lee" este QR.
jest.mock('jsqr', () => ({ __esModule: true, default: () => ({ data: '11111111-2222-3333-4444-555555555555' }) }))

const parkingOrder = (redeemed: number, status = 'paid'): Order =>
  ({
    id: ORDER_ID,
    orderNumber: 12,
    customerName: 'Ana',
    vehiclePlate: 'AB123CD',
    customerDni: '30123456',
    status,
    paymentStatus: 'approved',
    items: [{ id: 'i1', name: 'Auto', quantity: 1, redeemedQuantity: redeemed, kind: 'parking', isTicket: true }],
  }) as unknown as Order

const getUserMedia = jest.fn()

beforeAll(() => {
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia }, configurable: true })
  Object.defineProperty(HTMLMediaElement.prototype, 'readyState', { get: () => 4, configurable: true })
  Object.defineProperty(HTMLMediaElement.prototype, 'play', { value: () => Promise.resolve(), configurable: true })
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    value: () => ({ drawImage: () => {}, getImageData: () => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 }) }),
    configurable: true,
  })
  jest.spyOn(window, 'requestAnimationFrame').mockImplementation(cb => window.setTimeout(() => cb(0), 0))
})

beforeEach(() => {
  jest.clearAllMocks()
  localStorage.clear()
  getUserMedia.mockResolvedValue({ getTracks: () => [{ stop: jest.fn() }] })
})

describe('ScannerView · parking con cámara', () => {
  it('al escanear valida solo, muestra el resultado y "Escanear otro" vuelve a abrir la cámara', async () => {
    jest.mocked(previewQr).mockResolvedValue({ ok: true, order: parkingOrder(0), redeemed: false })
    jest.mocked(scanQr).mockResolvedValue({ ok: true, order: parkingOrder(1, 'delivered') })
    const user = userEvent.setup()
    render(<ScannerView eventId="ev" />)

    await user.click(screen.getByRole('button', { name: /Activar cámara/ }))
    expect(await screen.findByText('Parking verificado')).toBeInTheDocument()
    // Sin paso intermedio: se canjeó directo lo pendiente, sin "Aceptar".
    expect(scanQr).toHaveBeenCalledWith('ev', ORDER_ID, { i1: 1 })
    expect(screen.queryByRole('button', { name: 'Aceptar' })).not.toBeInTheDocument()
    expect(screen.getByText('AB123CD')).toBeInTheDocument()

    jest.mocked(previewQr).mockResolvedValue({ ok: false, error: 'Este QR ya fue escaneado', alreadyScanned: true, order: parkingOrder(1, 'delivered') })
    await user.click(screen.getByRole('button', { name: /Escanear otro/ }))
    await waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(2))
    expect(screen.queryByRole('button', { name: /Activar cámara/ })).not.toBeInTheDocument()
    expect(await screen.findByText('El parking ya fue usado')).toBeInTheDocument()
  })

  it('un QR inválido muestra el error y reintentar abre la cámara de nuevo', async () => {
    jest.mocked(previewQr).mockResolvedValue({ ok: false, error: 'QR de otro evento' })
    const user = userEvent.setup()
    render(<ScannerView eventId="ev" />)
    await user.click(screen.getByRole('button', { name: /Activar cámara/ }))
    expect(await screen.findByText('QR de otro evento')).toBeInTheDocument()
    expect(scanQr).not.toHaveBeenCalled()
    await act(async () => {
      await user.click(screen.getByRole('button', { name: 'Intentar de nuevo' }))
    })
    await waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(2))
  })

  it('una cortesía por cantidad (sin patente) también valida sola: sin elegir cantidades', async () => {
    const courtesy = (redeemed: number, status = 'paid', kind = 'parking'): Order =>
      ({
        id: ORDER_ID,
        orderNumber: 40,
        customerName: 'Cortesía · Playa Norte',
        vehiclePlate: null,
        status,
        paymentStatus: 'approved',
        isCourtesyBatch: true,
        items: [{ id: 'i1', name: 'Auto', quantity: 1, redeemedQuantity: redeemed, kind, isTicket: true }],
      }) as unknown as Order
    // El backend lo canjea en el mismo viaje en que lo lee (auto_redeem): un solo pedido al servidor.
    jest.mocked(previewQr).mockResolvedValue({ ok: true, order: courtesy(1, 'delivered'), redeemed: true })
    const user = userEvent.setup()
    render(<ScannerView eventId="ev" />)
    await user.click(screen.getByRole('button', { name: /Activar cámara/ }))
    expect(await screen.findByText('Parking verificado')).toBeInTheDocument()
    expect(previewQr).toHaveBeenCalledWith('ev', ORDER_ID, { autoRedeem: true })
    expect(scanQr).not.toHaveBeenCalled()
    expect(screen.queryByText('Entradas a usar')).not.toBeInTheDocument()
  })
})
