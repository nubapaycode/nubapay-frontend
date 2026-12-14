import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { SmsReportPanel, defaultSchedule, maxSmsCount } from '@/components/accreditation/SmsReportPanel'
import { browserFetch } from '@/lib/browserFetch'

jest.mock('@/lib/browserFetch', () => ({ browserFetch: jest.fn() }))
jest.mock('@/components/accreditation/AccreditationEventContext', () => ({
  useAccreditationEvent: () => ({ event: { id: 'e1', starts_at: '2999-12-01T20:00:00', ends_at: '2999-12-03T03:00:00' } }),
}))

const base = {
  enabled: false, interval_minutes: 30, phones: [], date_from: null, date_to: null, hour_from: null, hour_to: null, next_run_at: null, last_run_at: null,
  last_text: null, last_results: [], sent_count: 0, live: true, limits: { min_interval: 15, max_phones: 5, max_days: 7 },
}

it('no deja menos de 15 minutos y activa con lo elegido', async () => {
  const puts: unknown[] = []
  ;(browserFetch as jest.Mock).mockImplementation(async (_u: string, init: RequestInit) => {
    if (init.method !== 'PUT') return { ok: true, json: async () => ({ report: base }) }
    const body = JSON.parse(String(init.body))
    puts.push(body)
    return { ok: true, json: async () => ({ report: { ...base, ...body, phones: ['1155551234'] } }) }
  })
  const user = userEvent.setup()
  render(<SmsReportPanel />)
  await user.type(await screen.findByLabelText('Número 1'), '011 15 5555 1234')
  const interval = screen.getByLabelText('Cada cuántos minutos')
  await user.clear(interval)
  await user.type(interval, '10')
  await user.click(screen.getByRole('button', { name: 'Activar avisos' }))
  expect(screen.getByRole('alert')).toHaveTextContent('El mínimo es cada 15 minutos')
  expect(puts).toHaveLength(0)
  await user.clear(interval)
  await user.type(interval, '15')
  fireEvent.change(screen.getByLabelText('Desde las'), { target: { value: '21:30' } })
  await user.click(screen.getByRole('button', { name: 'Activar avisos' }))
  expect(await screen.findByText('Activo')).toBeInTheDocument()
  expect(puts).toEqual([{ enabled: true, phones: ['011 15 5555 1234'], interval_minutes: 15, date_from: '2999-12-01', date_to: '2999-12-02', hour_from: '21:30', hour_to: '03:00' }])
  expect(screen.getByLabelText('Número 1')).toHaveValue('11 5555 1234')
  await user.click(screen.getByRole('button', { name: 'Apagar' }))
  expect(puts[1]).toEqual({ enabled: false })
})

it('cuenta los SMS como máximo, solo dentro del horario', () => {
  const s = { dateFrom: '2999-12-01', dateTo: '2999-12-03', hourFrom: '09:00', hourTo: '10:00' }
  expect(maxSmsCount(2, 15, s)).toBe(3 * 5 * 2)
  expect(maxSmsCount(1, 60, { ...s, hourFrom: '20:00', hourTo: '03:00' })).toBe(3 * 8)
  expect(maxSmsCount(0, 15, s)).toBeNull()
})

it('propone el horario del evento', () => {
  expect(defaultSchedule('2999-12-01T09:00', '2999-12-03T18:00')).toEqual({ dateFrom: '2999-12-01', dateTo: '2999-12-03', hourFrom: '09:00', hourTo: '18:00' })
  expect(defaultSchedule('2999-12-01T22:00', '2999-12-02T05:00')).toMatchObject({ dateFrom: '2999-12-01', dateTo: '2999-12-01' })
  expect(defaultSchedule('', '')).toMatchObject({ hourFrom: '09:00', hourTo: '22:00' })
})
