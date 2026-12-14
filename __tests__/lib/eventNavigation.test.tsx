import { render, waitFor } from '@testing-library/react'

import OrganizerDashboardEntryPage from '@/app/(organizer)/panel/page'
import { browserFetch } from '@/lib/browserFetch'
import { accountPanels, hasEventsOutsidePanel } from '@/lib/modules'
import { ORGANIZER_ZERO_TOOLS, eventPanelHref } from '@/lib/organizerStaffTools'
import type { OrganizerEventRow } from '@/lib/types/organizer'

const mockReplace = jest.fn()
const mockRouter = { replace: mockReplace }
jest.mock('next/navigation', () => ({ useRouter: () => mockRouter }))
jest.mock('@/lib/browserFetch', () => ({ browserFetch: jest.fn() }))

const ev = (e: Partial<OrganizerEventRow>) => ({ id: 'e1', name: 'E', membership: 'staff', ...e }) as OrganizerEventRow
const attendees = { ...ORGANIZER_ZERO_TOOLS, attendees: true }
const scanner = { ...ORGANIZER_ZERO_TOOLS, scanner: true }

it('cada tipo de evento abre su panel', () => {
  expect(eventPanelHref(ev({ is_accreditation: true, tools: attendees }), [])).toBe('/acreditaciones/e1')
  expect(eventPanelHref(ev({ tools: scanner }), [])).toBe('/eventos/e1/escaner')
  expect(eventPanelHref(ev({ tools: scanner, parent_event_id: 'base' }), [])).toBe('/eventos/e1/escaner')
  expect(eventPanelHref(ev({ membership: 'owner' }), [])).toBe('/eventos/e1/resumen')
})

it('los paneles globales llevan a los demás eventos solo si puede haberlos', () => {
  const staff = [{ event_id: 'x' }]
  expect(hasEventsOutsidePanel({ modules: ['accreditation'] }, 'accreditation')).toBe(false)
  expect(hasEventsOutsidePanel({ modules: ['accreditation'], staff_memberships: staff }, 'accreditation')).toBe(true)
  expect(hasEventsOutsidePanel({ modules: ['accreditation', 'tickets'] }, 'accreditation')).toBe(true)
  expect(hasEventsOutsidePanel({ modules: ['parking_owner', 'parking'] }, 'parking')).toBe(false)
  expect(hasEventsOutsidePanel({ modules: ['parking_owner'], staff_memberships: staff }, 'parking')).toBe(true)
  expect(accountPanels({ modules: ['parking_owner', 'accreditation'] }).map(p => p.href)).toEqual(['/estacionamiento', '/acreditaciones'])
  expect(accountPanels({ modules: ['tickets'] })).toEqual([])
})

describe('/panel', () => {
  const enter = async (events: OrganizerEventRow[], total = events.length) => {
    mockReplace.mockClear()
    localStorage.setItem('nubapay_token', 't')
    localStorage.setItem('nubapay_user', JSON.stringify({ id: 'u', modules: ['tickets'] }))
    jest.mocked(browserFetch).mockResolvedValue({ ok: true, json: async () => ({ events, pagination: { total } }) } as Response)
    render(<OrganizerDashboardEntryPage />)
    await waitFor(() => expect(mockReplace).toHaveBeenCalled())
    return mockReplace.mock.calls[0][0]
  }
  it('equipo de varios eventos: elige de la lista', async () => {
    expect(await enter([ev({ is_accreditation: true, tools: attendees })], 3)).toBe('/eventos')
  })
  it('equipo de un solo evento: entra directo', async () => {
    expect(await enter([ev({ is_accreditation: true, tools: attendees })])).toBe('/acreditaciones/e1')
  })
  it('dueño: entra a su evento', async () => {
    expect(await enter([ev({ membership: 'owner' })], 3)).toBe('/eventos/e1/resumen')
  })
})
