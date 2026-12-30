'use client'

import { ExternalLink, FileText, Paperclip, Trash2, Upload } from 'lucide-react'
import { useState } from 'react'

import { ErrorNote, inputClass, useConfirm } from '@/components/accreditation/ui'
import { ATTACHMENT_ACCEPT, openSignedFile, type Attachment, type RosterApi } from '@/lib/accreditationRoster'

import { FilePickButton } from './shared'

function sizeText(bytes: number | null): string {
  if (!bytes) return ''
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** Lista de adjuntos con link para abrirlos (URL firmada). Sin `onRemove` es de solo lectura (puerta). */
export function AttachmentList({
  files,
  api,
  onRemove,
  compact,
}: {
  files: Attachment[]
  api: RosterApi
  onRemove?: (f: Attachment) => Promise<void>
  compact?: boolean
}) {
  const [confirm, confirmDialog] = useConfirm()
  const [error, setError] = useState('')
  if (files.length === 0) return null
  return (
    <div className="space-y-1.5">
      <ul className={compact ? 'flex flex-wrap gap-1.5' : 'divide-y divide-gray-100 rounded-xl border border-line'}>
        {files.map(f => (
          <li
            key={f.id}
            className={
              compact
                ? 'inline-flex max-w-full items-center gap-1 rounded-lg bg-gray-100 px-2 py-1 text-[12px]'
                : 'flex items-center gap-2 px-3 py-2 text-[13px]'
            }
          >
            <button
              type="button"
              onClick={async () => {
                const err = await openSignedFile(() => api.fileUrl(f.id))
                setError(err ?? '')
              }}
              className="inline-flex min-w-0 flex-1 items-center gap-1.5 text-left text-gray-700 hover:underline"
              title="Abrir para revisar"
            >
              <FileText size={compact ? 12 : 14} className="shrink-0 text-gray-500" aria-hidden />
              <span className="truncate">
                {f.label ? <span className="font-medium">{f.label}</span> : null}
                {f.label && f.file_name ? <span className="text-gray-500"> · </span> : null}
                <span className={f.label ? 'text-gray-500' : ''}>{f.file_name ?? 'Archivo'}</span>
              </span>
              <ExternalLink size={11} className="shrink-0 text-gray-400" aria-hidden />
            </button>
            {!compact && <span className="shrink-0 text-[11px] text-gray-400">{sizeText(f.size_bytes)}</span>}
            {onRemove && (
              <button
                type="button"
                aria-label={`Quitar ${f.file_name ?? 'archivo'}`}
                onClick={async () => {
                  if (await confirm({ title: `¿Quitar ${f.file_name ?? 'el archivo'}?`, body: 'Se borra el archivo. No se puede deshacer.', confirmLabel: 'Quitar' })) void onRemove(f)
                }}
                className="shrink-0 rounded-md p-1 text-red-500 hover:bg-red-50"
              >
                <Trash2 size={compact ? 11 : 13} />
              </button>
            )}
          </li>
        ))}
      </ul>
      {confirmDialog}
      <ErrorNote>{error}</ErrorNote>
    </div>
  )
}

/** Adjuntos de una empresa, persona o vehículo: lista + subir (con descripción opcional). */
export function AttachmentsEditor({
  api,
  subjectType,
  subjectId,
  files,
  onChanged,
  onUploaded,
  placeholder = 'Descripción (opcional): DNI, certificado de cobertura…',
}: {
  api: RosterApi
  subjectType: Attachment['subject_type']
  subjectId: string
  files: Attachment[]
  onChanged: () => Promise<void>
  onUploaded?: (file: File, id: string) => void
  placeholder?: string
}) {
  const [label, setLabel] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const upload = async (file: File) => {
    setBusy(true)
    setError('')
    const r = await api.uploadFile(subjectType, subjectId, file, label.trim() || undefined)
    setBusy(false)
    if (!r.ok) {
      setError(r.error)
      return
    }
    setLabel('')
    onUploaded?.(file, r.data.file.id)
    await onChanged()
  }

  return (
    <div className="space-y-3">
      {files.length === 0 ? (
        <p className="flex items-center gap-1.5 text-[13px] text-gray-500">
          <Paperclip size={13} aria-hidden /> Sin archivos adjuntos.
        </p>
      ) : (
        <AttachmentList
          files={files}
          api={api}
          onRemove={async f => {
            const r = await api.removeFile(f.id)
            if (r.ok) await onChanged()
            else setError(r.error)
          }}
        />
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <input className={inputClass} value={label} onChange={e => setLabel(e.target.value)} placeholder={placeholder} maxLength={150} />
        <FilePickButton accept={ATTACHMENT_ACCEPT} onFile={f => void upload(f)} loading={busy}>
          <Upload size={14} aria-hidden /> Subir archivo
        </FilePickButton>
      </div>
      <p className="text-[12px] text-gray-500">PDF, imagen, Excel o Word, hasta 10 MB.</p>
      <ErrorNote>{error}</ErrorNote>
    </div>
  )
}
