import { accessRosterFor } from '@/lib/accessRoster'
import { type LastAccess, rosterApi } from '@/lib/accreditationRoster'
import { getAuthUser } from '@/lib/authSession'

/** Un ingreso o un rechazo que todavía no confirmó el servidor. */
export type PendingLog = {
  /** También es el id del registro en el servidor: si llega dos veces, queda una. */
  id: string
  subject_type: 'person' | 'vehicle'
  subject_id: string
  decision: 'allowed' | 'denied'
  /** Cuándo pasó, según este dispositivo. */
  at: number
  /** Para mostrarlo en "Últimos registros". */
  label: string
  detail: string
  contractor: string
  /** El servidor no lo aceptó: reintentar solo no sirve. */
  error?: string
}

export type AccessQueueState = {
  items: PendingLog[]
  /** Por qué no salen, si no es por falta de conexión. */
  problem: string
  /** Falló el último intento: ya se puede decir que quedan para después. */
  stuck: boolean
  /** Cuántos se mandaron desde que se abrió la pantalla. */
  sent: number
}

export const EMPTY_QUEUE: AccessQueueState = { items: [], problem: '', stuck: false, sent: 0 }

/** Con mala señal un pedido puede quedar colgado: se corta y se reintenta. */
const TIMEOUT_MS = 15_000
/** Sin respuesta, con el servidor caído o la sesión vencida, más tarde puede andar. */
const canRetry = (status?: number) => !status || status >= 500 || [401, 408, 429].includes(status)

/** Último acceso con lo que falta mandar. */
export function withPending(last: LastAccess, items: PendingLog[], subjectId: string): LastAccess {
  const mine = items.filter(i => i.subject_id === subjectId && !i.error)
  if (mine.length === 0) return last
  const newest = mine.reduce((a, b) => (b.at >= a.at ? b : a))
  return {
    decision: newest.decision,
    at: new Date(newest.at).toISOString(),
    entries: (last?.entries ?? 0) + mine.filter(i => i.decision === 'allowed').length,
  }
}

/**
 * Registros de la puerta. Cada uno se guarda primero en el navegador y después se manda: sin señal, o si se cierra la
 * pantalla, no se pierde. Se mandan de a uno y en orden, y lo que falla queda para el próximo `flush`.
 */
export class AccessQueue {
  private state: AccessQueueState
  private listeners = new Set<() => void>()
  private flushing: Promise<void> | null = null
  private api: ReturnType<typeof rosterApi>
  private key: string
  /** Si el navegador no deja guardar (modo privado, sin espacio), al menos queda en memoria. */
  private memory: PendingLog[] | null = null

  constructor(
    private eventId: string,
    private userId: string,
  ) {
    this.api = rosterApi(eventId)
    this.key = `nubapay_access_pending:${userId}:${eventId}`
    this.state = { items: this.read(), problem: '', stuck: false, sent: 0 }
  }

  getState = () => this.state

  subscribe = (fn: () => void) => {
    if (this.listeners.size === 0) {
      window.addEventListener('storage', this.onStorage)
      this.state = { ...this.state, items: this.read() }
    }
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
      if (this.listeners.size === 0) window.removeEventListener('storage', this.onStorage)
    }
  }

  /** Otra pestaña del mismo celular también puede mandar o agregar. */
  private onStorage = (e: StorageEvent) => {
    if (e.key === this.key) this.set({ items: this.read() })
  }

  private set(patch: Partial<AccessQueueState>) {
    this.state = { ...this.state, ...patch }
    this.listeners.forEach(fn => fn())
  }

  private read(): PendingLog[] {
    if (this.memory) return this.memory
    try {
      const list: unknown = JSON.parse(localStorage.getItem(this.key) ?? '[]')
      return Array.isArray(list) ? (list as PendingLog[]) : []
    } catch {
      return []
    }
  }

  /** Siempre sobre lo guardado, que otra pestaña pudo cambiar. */
  private update(change: (items: PendingLog[]) => PendingLog[], patch: Partial<AccessQueueState> = {}) {
    const items = change(this.read())
    try {
      if (items.length) localStorage.setItem(this.key, JSON.stringify(items))
      else localStorage.removeItem(this.key)
      this.memory = null
    } catch {
      this.memory = items
    }
    this.set({ items, ...patch })
  }

  add = (log: Omit<PendingLog, 'id' | 'at' | 'error'>): Promise<void> => {
    this.update(items => [...items, { ...log, id: crypto.randomUUID(), at: Date.now() }])
    return this.flush()
  }

  /** Manda lo pendiente. Si ya se está mandando, lo que se agregó en el medio sale en esa misma vuelta. */
  flush = (): Promise<void> => {
    this.flushing ??= this.sendAll().finally(() => {
      this.flushing = null
    })
    return this.flushing
  }

  private async sendAll(): Promise<void> {
    for (;;) {
      const item = this.read().find(i => !i.error)
      if (!item) return
      // Entró otra persona en este celular: no se manda a su nombre.
      if (getAuthUser()?.id !== this.userId) return
      const { id, subject_type, subject_id, decision, at } = item
      const r = await this.api.log({ id, subject_type, subject_id, decision, ago_ms: Math.max(0, Date.now() - at) }, TIMEOUT_MS)
      if (r.ok) {
        accessRosterFor(this.eventId).logged(subject_id, r.data.last_access)
        this.update(items => items.filter(i => i.id !== id), { problem: '', stuck: false, sent: this.state.sent + 1 })
      } else if (canRetry(r.status)) {
        this.set({ problem: r.status ? r.error : '', stuck: true })
        return
      } else {
        this.update(items => items.map(i => (i.id === id ? { ...i, error: r.error } : i)))
      }
    }
  }

  /** Saca de la lista los que el servidor no aceptó. */
  discardFailed = () => this.update(items => items.filter(i => !i.error))
}

const queues = new Map<string, AccessQueue>()

export function accessQueueFor(eventId: string): AccessQueue {
  const userId = getAuthUser()?.id ?? ''
  const key = `${userId}:${eventId}`
  let queue = queues.get(key)
  if (!queue) queues.set(key, (queue = new AccessQueue(eventId, userId)))
  return queue
}
