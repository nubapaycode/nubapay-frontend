'use client'

import { AlertTriangle, Check, Download, FileSpreadsheet, Loader2, Upload, XCircle } from 'lucide-react'
import { type DragEvent, useRef, useState } from 'react'

import { useAccreditationEvent } from '@/components/accreditation/AccreditationEventContext'
import { Btn, ErrorNote } from '@/components/accreditation/ui'
import { FormDrawer, drawerCancelClass, drawerPrimaryClass } from '@/components/organizer/FormDrawer'
import { type ImportResult, downloadImportTemplate, importAttendees } from '@/lib/accreditation'
import { organizerAccentFilledButtonStyle } from '@/lib/organizerAccentCss'
import { cn } from '@/lib/utils'

const fmt = new Intl.NumberFormat('es-AR')
const people = (n: number) => `${fmt.format(n)} ${n === 1 ? 'persona' : 'personas'}`

/** Importar la lista de asistentes desde un Excel: bajar el modelo, subirlo, revisar qué va a pasar y confirmar. */
export function ImportAttendeesDrawer({ open, onClose, onImported }: { open: boolean; onClose: () => void; onImported: () => void }) {
  const { event } = useAccreditationEvent()
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<ImportResult | null>(null)
  const [done, setDone] = useState<ImportResult | null>(null)
  const [busy, setBusy] = useState<'' | 'template' | 'check' | 'import'>('')
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const reset = () => {
    setFile(null)
    setPreview(null)
    setDone(null)
    setError('')
  }
  // Cada vez que se abre arranca de cero.
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) reset()
  }

  const check = async (f: File | undefined) => {
    if (!f || busy) return
    reset()
    setFile(f)
    setBusy('check')
    const r = await importAttendees(event.id, f, true)
    setBusy('')
    if (r.ok) setPreview(r.data)
    else setError(r.error)
  }

  const confirm = async () => {
    if (!file) return
    setBusy('import')
    setError('')
    const r = await importAttendees(event.id, file, false)
    setBusy('')
    if (!r.ok) {
      setError(r.error)
      return
    }
    setDone(r.data)
    onImported()
  }

  const template = async () => {
    setBusy('template')
    const r = await downloadImportTemplate(event.id, `modelo-asistentes-${event.slug}.xlsx`)
    setBusy('')
    if (!r.ok) setError(r.error)
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    void check(e.dataTransfer.files[0])
  }

  const customCount = (event.config?.fields ?? []).filter(f => !f.builtin && !f.hidden).length

  return (
    <FormDrawer
      open={open}
      onClose={busy === 'import' ? () => {} : onClose}
      title="Importar asistentes"
      subtitle="Subí tu lista en un Excel y quedan en la lista de asistencia. No se les manda ningún email."
      footer={
        done ? (
          <button type="button" onClick={onClose} style={organizerAccentFilledButtonStyle()} className={drawerPrimaryClass}>
            Listo
          </button>
        ) : (
          <>
            <button type="button" onClick={onClose} disabled={busy === 'import'} className={drawerCancelClass}>
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => void confirm()}
              disabled={!preview || preview.totals.new === 0 || busy !== ''}
              style={organizerAccentFilledButtonStyle()}
              className={cn(drawerPrimaryClass, 'disabled:cursor-not-allowed disabled:opacity-50')}
            >
              {busy === 'import' ? 'Importando…' : preview && preview.totals.new > 0 ? `Importar ${people(preview.totals.new)}` : 'Importar'}
            </button>
          </>
        )
      }
    >
      {done ? (
        <div className="flex flex-col items-center py-8 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-emerald-500 text-white">
            <Check size={22} strokeWidth={2.4} aria-hidden />
          </span>
          <p role="status" className="mt-4 text-[17px] font-medium text-gray-900">
            {done.imported === 1 ? 'Se importó 1 persona' : `Se importaron ${people(done.imported)}`}
          </p>
          <p className="mt-1 text-[13px] text-gray-500">Ya las podés buscar por nombre o DNI en Lista de asistencia.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          <section>
            <h3 className="text-[13px] font-medium text-gray-900">1. Completá el modelo</h3>
            <p className="mt-1 text-[12.5px] leading-relaxed text-gray-500">Una persona por fila, sin cambiar los títulos de la primera fila. Si necesitás otro dato (mesa, sector, talle), agregá una columna con su título.</p>
            <dl className="mt-3 space-y-1.5 rounded-xl border border-gray-200 bg-gray-50/70 px-4 py-3 text-[12.5px]">
              <div className="flex gap-3">
                <dt className="w-20 shrink-0 text-gray-500">Obligatoria</dt>
                <dd className="font-medium text-gray-900">Nombre (de la persona o la empresa)</dd>
              </div>
              <div className="flex gap-3">
                <dt className="w-20 shrink-0 text-gray-500">Opcionales</dt>
                <dd className="text-gray-700">
                  Apellido, DNI, Email, Celular, Organización
                  {customCount > 0 && ` y ${customCount === 1 ? 'el campo' : `los ${customCount} campos`} de tu evento`}
                </dd>
              </div>
            </dl>
            <Btn variant="secondary" className="mt-3" onClick={() => void template()} loading={busy === 'template'} disabled={busy !== ''}>
              {busy !== 'template' && <Download size={14} strokeWidth={1.75} aria-hidden />} Descargar modelo
            </Btn>
          </section>

          <section>
            <h3 className="text-[13px] font-medium text-gray-900">2. Subí el archivo</h3>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              onDragOver={e => {
                e.preventDefault()
                setDragging(true)
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              disabled={busy !== ''}
              className={cn(
                'mt-3 flex w-full items-center gap-3 rounded-xl border border-dashed px-4 text-left text-[13px] transition-colors',
                file ? 'py-3' : 'flex-col justify-center py-8 text-center',
                dragging ? 'border-gray-900 bg-gray-50' : 'border-gray-300 hover:border-gray-400 hover:bg-gray-50',
              )}
            >
              {busy === 'check' ? (
                <Loader2 size={20} className="shrink-0 animate-spin text-gray-400" aria-hidden />
              ) : file ? (
                <FileSpreadsheet size={20} strokeWidth={1.5} className="shrink-0 text-gray-500" aria-hidden />
              ) : (
                <Upload size={20} strokeWidth={1.5} className="text-gray-400" aria-hidden />
              )}
              <span className="min-w-0">
                <span className="block truncate font-medium text-gray-900">{file ? file.name : 'Elegí el archivo o arrastralo acá'}</span>
                <span className="block text-[12px] text-gray-500">{busy === 'check' ? 'Revisando…' : file ? 'Tocá para cambiarlo' : 'Excel (.xlsx) o CSV, hasta 5 MB'}</span>
              </span>
            </button>
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx,.csv"
              aria-label="Archivo con la lista"
              className="hidden"
              onChange={e => {
                void check(e.target.files?.[0])
                // Permite volver a elegir el mismo archivo después de corregirlo.
                e.target.value = ''
              }}
            />
          </section>

          <ErrorNote>{error}</ErrorNote>
          {preview && <Preview result={preview} />}
        </div>
      )}
    </FormDrawer>
  )
}

function Preview({ result: { totals, issues, new_columns, ignored_columns } }: { result: ImportResult }) {
  const skipped = issues.filter(i => i.level === 'errors')
  const warned = issues.filter(i => i.level === 'warnings')
  const repeated = issues.filter(i => i.level === 'duplicates')
  return (
    <section className="space-y-3" aria-live="polite">
      <h3 className="text-[13px] font-medium text-gray-900">3. Revisá y confirmá</h3>
      <p className={cn('flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-[13px] font-medium', totals.new > 0 ? 'bg-emerald-50 text-emerald-800' : 'bg-gray-100 text-gray-700')}>
        {totals.new > 0 && <Check size={15} strokeWidth={2.4} aria-hidden />}
        {totals.new > 0 ? `Se ${totals.new === 1 ? 'va' : 'van'} a importar ${people(totals.new)}` : 'No hay nadie nuevo para importar'}
      </p>
      {new_columns.length > 0 && (
        <div className="rounded-xl border border-gray-200 px-3.5 py-2.5">
          <p className="text-[13px] font-medium text-gray-900">
            {new_columns.length === 1 ? 'Se crea 1 columna nueva' : `Se crean ${new_columns.length} columnas nuevas`}
          </p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {new_columns.map(c => (
              <li key={c} className="max-w-full truncate rounded-md bg-gray-100 px-2 py-0.5 text-[12px] font-medium text-gray-700">
                {c}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[12px] text-gray-500">Se ven en la lista de asistencia. No se preguntan en el formulario.</p>
        </div>
      )}
      <IssueList title="No se importan" total={totals.errors} rows={skipped} tone="red" />
      <IssueList title="Se importan sin algún dato" total={totals.warnings} rows={warned} tone="amber" />
      <IssueList title="Repetidas, se saltean" total={totals.duplicates} rows={repeated} tone="gray" />
      {ignored_columns.length > 0 && <p className="text-[12px] text-gray-500">Columnas que no se usan (repetidas, sin nombre o de más): {ignored_columns.join(', ')}.</p>}
    </section>
  )
}

const TONE = {
  red: 'border-red-200 text-red-800',
  amber: 'border-amber-200 text-amber-800',
  gray: 'border-gray-200 text-gray-700',
}

function IssueList({ title, total, rows, tone }: { title: string; total: number; rows: ImportResult['issues']; tone: keyof typeof TONE }) {
  if (total === 0) return null
  return (
    <details open={tone !== 'gray'} className={cn('rounded-xl border px-3.5 py-2.5', TONE[tone])}>
      <summary className="cursor-pointer text-[13px] font-medium">
        {tone === 'red' && <XCircle size={14} className="mr-1.5 inline -translate-y-px" aria-hidden />}
        {tone === 'amber' && <AlertTriangle size={14} className="mr-1.5 inline -translate-y-px" aria-hidden />}
        {title}: {fmt.format(total)}
      </summary>
      <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto text-[12.5px] text-gray-600">
        {rows.map(i => (
          <li key={`${i.row}-${i.level}`}>
            <span className="tabular-nums text-gray-400">Fila {i.row}</span> · {i.name && <span className="font-medium text-gray-900">{i.name}: </span>}
            {i.message}
          </li>
        ))}
        {total > rows.length && <li className="text-gray-400">y {fmt.format(total - rows.length)} más</li>}
      </ul>
    </details>
  )
}
