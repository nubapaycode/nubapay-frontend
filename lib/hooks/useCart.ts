// lib/hooks/useCart.ts
'use client'

import { useState, useEffect } from 'react'
import type { CartItem, Product, Combo, Ticket } from '@/types'

const CART_KEY = 'nubapay_cart'

function getCartStorage(): Storage | null {
  if (typeof window === 'undefined') return null
  return window.sessionStorage
}

/** Sin pasarse de lo que queda para vender (si el producto tiene tope). */
function clampQuantity(quantity: number, max: number | undefined): number {
  return max === undefined ? quantity : Math.min(quantity, max)
}

interface UseCart {
  items: CartItem[]
  addItem: (item: Product | Combo | Ticket) => void
  removeItem: (productId: string) => void
  updateQuantity: (productId: string, quantity: number) => void
  clearCart: () => void
  total: number
  count: number
  /** Ya se leyó el carrito guardado: hasta entonces, un carrito vacío no significa que lo esté. */
  isLoaded: boolean
}

export function useCart(): UseCart {
  const [items, setItems] = useState<CartItem[]>([])
  const [isLoaded, setIsLoaded] = useState(false)

  useEffect(() => {
    try {
      const storage = getCartStorage()
      if (!storage) {
        setIsLoaded(true)
        return
      }
      const stored = storage.getItem(CART_KEY)
      if (stored) {
        setItems(JSON.parse(stored))
      } else {
        // One-time cleanup of carts persisted in localStorage before session-only storage.
        localStorage.removeItem(CART_KEY)
      }
    } catch {
      // ignore malformed data
    }
    setIsLoaded(true)
  }, [])

  useEffect(() => {
    if (!isLoaded) return
    const storage = getCartStorage()
    if (!storage) return
    if (items.length === 0) {
      storage.removeItem(CART_KEY)
    } else {
      storage.setItem(CART_KEY, JSON.stringify(items))
    }
  }, [items, isLoaded])

  const addItem = (item: Product | Combo | Ticket) => {
    const maxQuantity = item.remaining ?? undefined
    if (maxQuantity === 0) return
    const kind = 'kind' in item && item.kind === 'ticket' ? ('ticket' as const) : undefined
    setItems(prev => {
      const existing = prev.find(i => i.productId === item.id)
      if (existing) {
        return prev.map(i =>
          i.productId === item.id
            ? {
                ...i,
                quantity: clampQuantity(i.quantity + 1, maxQuantity),
                maxQuantity,
                price: item.price,
                listPrice: 'listPrice' in item ? item.listPrice : undefined,
                name: item.name,
                imageUrl: 'imageUrl' in item ? item.imageUrl : undefined,
              }
            : i,
        )
      }
      return [
        ...prev,
        {
          productId: item.id,
          kind,
          name: item.name,
          price: item.price,
          listPrice: 'listPrice' in item ? item.listPrice : undefined,
          quantity: 1,
          maxQuantity,
          imageUrl: 'imageUrl' in item ? item.imageUrl : undefined,
        },
      ]
    })
  }

  const removeItem = (productId: string) => {
    setItems(prev => prev.filter(i => i.productId !== productId))
  }

  const updateQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      removeItem(productId)
      return
    }
    setItems(prev =>
      prev.map(i => (i.productId === productId ? { ...i, quantity: clampQuantity(quantity, i.maxQuantity) } : i))
    )
  }

  const clearCart = () => {
    setItems([])
    getCartStorage()?.removeItem(CART_KEY)
    localStorage.removeItem(CART_KEY)
  }

  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const count = items.reduce((sum, item) => sum + item.quantity, 0)

  return { items, addItem, removeItem, updateQuantity, clearCart, total, count, isLoaded }
}
