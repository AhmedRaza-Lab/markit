// Bulk upload drawer (Excel .xlsx). Flow: choose file → preview with errors → import the valid rows.
// The browser reads the file; the server checks every row again before saving.
import { useState, type ChangeEvent } from 'react'
import { readSheet } from 'read-excel-file/browser'
import { api, ApiError } from '../lib/api'
import { Button } from './Button'

type RowResult = { row: number; name: string; ok: boolean; errors: string[] }
type Preview = { results: RowResult[]; validCount: number; errorCount: number; created: number }

// Header names we understand (lower case) → the field they fill.
const HEADERS: Record<string, string> = {
  name: 'name',
  'full name': 'name',
  'roll no': 'code',
  'roll no.': 'code',
  'roll number': 'code',
  'employee id': 'code',
  id: 'code',
  code: 'code',
  email: 'email',
  password: 'password',
  role: 'role',
  class: 'className',
  group: 'className',
}

export function ImportDrawer({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [rows, setRows] = useState<Record<string, string>[] | null>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState<number | null>(null)

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setError('')
    setPreview(null)
    setRows(null)
    try {
      const sheet = await readSheet(file) // array of rows, first row = headers
      const [head, ...body] = sheet
      const fields = (head ?? []).map((h) => HEADERS[String(h ?? '').trim().toLowerCase()])
      if (!fields.includes('name')) return setError('The first row must have a "Name" column.')

      const parsed = body
        .filter((r) => r.some((c) => c !== null && c !== ''))
        .map((r) => {
          const obj: Record<string, string> = {}
          fields.forEach((f, i) => {
            if (f && r[i] != null) obj[f] = String(r[i])
          })
          return obj
        })
      setRows(parsed)
      await send(parsed, true)
    } catch (err) {
      setError(err instanceof ApiError ? err.fields.rows ?? err.message : 'Could not read this file. Use an .xlsx file.')
    }
  }

  async function send(data: Record<string, string>[], dryRun: boolean) {
    setLoading(true)
    try {
      const r = await api<Preview>('/members/import', 'POST', { rows: data, dryRun })
      setPreview(r)
      if (!dryRun) {
        setDone(r.created)
        onDone()
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.fields.rows ?? err.message : 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  const bad = preview?.results.filter((r) => !r.ok) ?? []

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-ink/60" onClick={onClose}>
      <aside className="flex h-full w-full max-w-[560px] flex-col gap-4 overflow-y-auto bg-white p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-xl font-bold">Bulk upload</h2>
            <p className="text-sm text-muted">Import members from an Excel file (.xlsx).</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="cursor-pointer text-2xl leading-none text-muted">
            ×
          </button>
        </div>

        <div className="rounded-lg bg-canvas p-4 text-[13px] text-muted">
          First row = column names: <b className="text-ink">Name</b> (required), <b className="text-ink">Roll No</b>, <b className="text-ink">Email</b> (one of the two is required),
          Password, Role (Student / Teacher / Admin…), Class. If Password is empty, the Roll No is the first password.
        </div>

        {done === null && <input type="file" accept=".xlsx" onChange={onFile} className="text-sm" />}
        {error && <p className="text-sm text-danger">{error}</p>}

        {preview && done === null && (
          <>
            <p className="text-sm">
              <b>{preview.validCount}</b> ready to import · <b className={preview.errorCount ? 'text-danger' : ''}>{preview.errorCount}</b> with problems (these are skipped)
            </p>
            {bad.length > 0 && (
              <ul className="flex max-h-72 flex-col gap-2 overflow-y-auto rounded-lg border border-line p-3 text-[13px]">
                {bad.map((r) => (
                  <li key={r.row}>
                    <b>Row {r.row}</b> {r.name && `(${r.name})`}: <span className="text-danger">{r.errors.join('; ')}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex justify-end gap-3">
              <button type="button" onClick={onClose} className="cursor-pointer rounded-lg border border-line bg-white px-[18px] py-[11px] text-sm font-semibold">
                Cancel
              </button>
              <div className="w-48">
                <Button loading={loading} disabled={preview.validCount === 0} onClick={() => send(rows!, false)}>
                  Import {preview.validCount} members
                </Button>
              </div>
            </div>
          </>
        )}

        {done !== null && (
          <>
            <p className="text-sm">
              Imported <b>{done}</b> members.
            </p>
            <div className="w-32 self-end">
              <Button onClick={onClose}>Done</Button>
            </div>
          </>
        )}
      </aside>
    </div>
  )
}
