import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CheckoutView } from '@/components/buyer/CheckoutView'
import { useRouter } from 'next/navigation'
import { useCart } from '@/lib/hooks/useCart'

jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
}))

jest.mock('@/lib/hooks/useCart', () => ({
  useCart: jest.fn(),
}))

const mockPush = jest.fn()
const mockClearCart = jest.fn()

beforeEach(() => {
  mockPush.mockClear()
  mockClearCart.mockClear()
  ;(useRouter as jest.Mock).mockReturnValue({ push: mockPush })
})

describe('CheckoutView — carrito vacío', () => {
  beforeEach(() => {
    ;(useCart as jest.Mock).mockReturnValue({
      items: [],
      total: 0,
      clearCart: mockClearCart,
    })
  })

  it('no muestra el formulario: avisa y lleva al catálogo', () => {
    render(<CheckoutView eventId="e1" catalogSlug="demo" />)
    expect(screen.getByText('Tu carrito está vacío')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver el catálogo' })).toHaveAttribute('href', '/catalogo/demo')
    expect(screen.queryByLabelText('Email')).not.toBeInTheDocument()
  })

  it('mientras no se leyó el carrito guardado no dice que está vacío', () => {
    ;(useCart as jest.Mock).mockReturnValue({ items: [], total: 0, clearCart: mockClearCart, isLoaded: false })
    render(<CheckoutView eventId="demo" />)
    expect(screen.queryByText('Tu carrito está vacío')).not.toBeInTheDocument()
  })
})

describe('CheckoutView — con items', () => {
  const mockItems = [
    { productId: 'p1', name: 'Hamburguesa Clásica', price: 3500, quantity: 2 },
    { productId: 'p2', name: 'Gaseosa 500ml', price: 1200, quantity: 1 },
  ]

  beforeEach(() => {
    ;(useCart as jest.Mock).mockReturnValue({
      items: mockItems,
      total: 8200,
      clearCart: mockClearCart,
    })
  })

  it('muestra los nombres de los items en el resumen', () => {
    render(<CheckoutView eventId="demo" />)
    expect(screen.getByText('Hamburguesa Clásica')).toBeInTheDocument()
    expect(screen.getByText('Gaseosa 500ml')).toBeInTheDocument()
  })

  it('muestra el total formateado en el botón', () => {
    render(<CheckoutView eventId="demo" />)
    expect(screen.getByRole('button', { name: /Pagar/ })).toBeInTheDocument()
  })

  it('muestra error si se confirma sin nombre', async () => {
    render(<CheckoutView eventId="demo" />)
    await userEvent.click(screen.getByRole('button', { name: /Pagar/ }))
    expect(screen.getByText('Ingresá tu nombre para continuar')).toBeInTheDocument()
    expect(mockClearCart).not.toHaveBeenCalled()
  })

  it('marca todos los campos con problemas y enfoca el primero', async () => {
    render(<CheckoutView eventId="demo" />)
    await userEvent.type(screen.getByLabelText('Email'), 'juan@')
    await userEvent.click(screen.getByRole('button', { name: 'Pagar' }))
    expect(screen.getByLabelText('Nombre y apellido')).toHaveFocus()
    expect(screen.getByLabelText('Nombre y apellido')).toHaveAccessibleDescription('Ingresá tu nombre para continuar')
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Ingresá un email válido')
  })

  it('con efectivo el botón confirma en vez de pagar', async () => {
    render(<CheckoutView eventId="demo" availablePaymentMethods={['mp', 'cash']} />)
    expect(screen.getByRole('radio', { name: /Mercado Pago/ })).toBeChecked()
    await userEvent.click(screen.getByRole('radio', { name: /Efectivo/ }))
    expect(screen.getByRole('button', { name: 'Confirmar' })).toBeEnabled()
  })

  it('llama clearCart y navega a order tracking con nombre válido', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ order_id: 'test-order-uuid', checkout_url: null }),
    })
    render(<CheckoutView eventId="demo" />)
    await userEvent.type(screen.getByLabelText('Nombre y apellido'), 'Juan Pérez')
    await userEvent.type(screen.getByLabelText('Email'), 'juan@email.com')
    await userEvent.click(screen.getByRole('button', { name: /Pagar/ }))
    await waitFor(() => expect(mockClearCart).toHaveBeenCalledTimes(1))
    expect(mockPush).toHaveBeenCalledWith(expect.stringMatching(/^\/demo\/order\/.+/))
  })
})

describe('CheckoutView — WhatsApp', () => {
  const items = [{ productId: 'p1', name: 'Hamburguesa Clásica', price: 3500, quantity: 1 }]

  beforeEach(() => {
    ;(useCart as jest.Mock).mockReturnValue({ items, total: 3500, clearCart: mockClearCart })
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ order_id: 'o-1', checkout_url: null }) })
  })

  /** Cuerpo de la llamada que confirma la compra (la que lleva el nombre del comprador). */
  const confirmBody = () => {
    const call = (global.fetch as jest.Mock).mock.calls.find(([, init]) => init?.body && JSON.parse(init.body).customer_name === 'Juan Pérez')
    return call ? JSON.parse(call[1].body) : null
  }
  const fillBuyer = async () => {
    await userEvent.type(screen.getByLabelText('Nombre y apellido'), 'Juan Pérez')
    await userEvent.type(screen.getByLabelText('Email'), 'juan@email.com')
  }

  it('si el organizador no tiene WhatsApp, no ofrece nada', () => {
    render(<CheckoutView eventId="demo" />)
    expect(screen.queryByLabelText('Teléfono de WhatsApp')).not.toBeInTheDocument()
  })

  it('con WhatsApp activo pide el teléfono', () => {
    render(<CheckoutView eventId="demo" whatsappEnabled />)
    expect(screen.getByLabelText('Teléfono de WhatsApp')).toBeInTheDocument()
  })

  it('con teléfono, la compra manda el teléfono y el consentimiento', async () => {
    render(<CheckoutView eventId="demo" whatsappEnabled />)
    await fillBuyer()
    await userEvent.type(screen.getByLabelText('Teléfono de WhatsApp'), '11 5555-1234')
    await userEvent.click(screen.getByRole('button', { name: /Pagar/ }))
    await waitFor(() => expect(mockClearCart).toHaveBeenCalled())
    expect(confirmBody()).toMatchObject({ customer_phone: '11 5555-1234', whatsapp_opt_in: true })
  })

  it('sin teléfono válido no deja pagar y marca el campo', async () => {
    render(<CheckoutView eventId="demo" whatsappEnabled />)
    await fillBuyer()
    await userEvent.type(screen.getByLabelText('Teléfono de WhatsApp'), '123')
    await userEvent.click(screen.getByRole('button', { name: /Pagar/ }))
    expect(screen.getByText(/Ingresá un teléfono válido, con código de área/)).toBeInTheDocument()
    expect(screen.getByLabelText('Teléfono de WhatsApp')).toHaveAttribute('aria-invalid', 'true')
    expect(mockClearCart).not.toHaveBeenCalled()
    expect(confirmBody()).toBeNull()
  })

  it('si el servidor rechaza el teléfono, lo marca en el campo', async () => {
    ;(global.fetch as jest.Mock).mockImplementation(async (_url: string, init?: RequestInit) => {
      const body = init?.body ? JSON.parse(init.body as string) : {}
      return body.customer_name === 'Juan Pérez'
        ? { ok: false, status: 422, json: async () => ({ error: 'Ingresá un teléfono válido, con código de área, para recibir tu QR por WhatsApp.', code: 'invalid_whatsapp_phone' }) }
        : { ok: true, json: async () => ({ order_id: 'o-1', checkout_url: null }) }
    })
    render(<CheckoutView eventId="demo" whatsappEnabled />)
    await fillBuyer()
    await userEvent.type(screen.getByLabelText('Teléfono de WhatsApp'), '11 5555-1234')
    await userEvent.click(screen.getByRole('button', { name: /Pagar/ }))
    await screen.findByText(/para recibir tu QR por WhatsApp\./)
    expect(screen.getByLabelText('Teléfono de WhatsApp')).toHaveAttribute('aria-invalid', 'true')
    expect(mockClearCart).not.toHaveBeenCalled()
  })
})

