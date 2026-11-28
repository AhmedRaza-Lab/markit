// Bulk upload drawer (spec S11, Excel .xlsx). Step 1: drop or choose a file. Step 2: preview with
// Ready / Problems tabs (the server checks every row in a dry run). Step 3: import the ready rows and show the result.
// The browser reads the file; the server checks every row again before saving.
import { useRef, useState, type DragEvent } from 'react'
import { readSheet } from 'read-excel-file/browser'
import { api, ApiError } from '../lib/api'
import { Button } from './Button'
import { Icon } from './Icon'
import { Tabs } from './Tabs'
import { Drawer } from './members/Drawer'
import { Segmented } from './members/Fields'

type RowResult = { row: number; name: string; ok: boolean; errors: string[] }
type Preview = { results: RowResult[]; validCount: number; errorCount: number; created: number }

// Header names we understand (lower case) → the field they fill.
const HEADERS: Record<string, string> = {
  name: 'name',
  'full name': 'name',
  'roll no': 'code',
  'roll no.': 'code',
  'roll number': 'code',
  'roll/id': 'code',
  'employee id': 'code',
  id: 'code',
  code: 'code',
  email: 'email',
  password: 'password',
  role: 'role',
  class: 'className',
  group: 'className',
}
const MAX_ROWS = 500 // same limit as the server

type Props = {
  onClose: () => void
  onDone: (created: number) => void // the list reloads after this
  onSwitchToSingle?: () => void // the "Single member" segment
}

export function ImportDrawer({ onClose, onDone, onSwitchToSingle }: Props) {
  const [fileName, setFileName] = useState('')
  const [rows, setRows] = useState<Record<string, string>[] | null>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [tab, setTab] = useState<'ready' | 'problems'>('ready')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [done, setDone] = useState<Preview | null>(null) // result after the real import
  const fileInput = useRef<HTMLInputElement>(null)

  async function readFile(file: File) {
    setError('')
    setPreview(null)
    setRows(null)
    setFileName(file.name)
    if (!file.name.toLowerCase().endsWith('.xlsx')) return setError('Use an .xlsx file.')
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
      if (parsed.length === 0) return setError('This file has no rows.')
      if (parsed.length > MAX_ROWS) return setError(`Split the file: at most ${MAX_ROWS} rows at a time (this one has ${parsed.length}).`)
      setRows(parsed)
      await send(parsed, true)
    } catch {
      setError('Could not read this file. Use an .xlsx file.')
    }
  }

  async function send(data: Record<string, string>[], dryRun: boolean) {
    setLoading(true)
    try {
      const r = await api<Preview>('/members/import', 'POST', { rows: data, dryRun })
      if (dryRun) {
        setPreview(r)
        setTab(r.validCount > 0 ? 'ready' : 'problems')
      } else {
        setDone(r)
        onDone(r.created)
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.fields.rows ?? err.message : 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) readFile(file)
  }

  function chooseAgain() {
    setPreview(null)
    setRows(null)
    setError('')
    setFileName('')
    if (fileInput.current) fileInput.current.value = ''
  }

  const shown = preview?.results.filter((r) => (tab === 'ready' ? r.ok : !r.ok)) ?? []

  const footer = done ? (
    <Button block={false} onClick={onClose}>Done</Button>
  ) : preview ? (
    <>
      <Button variant="secondary" block={false} onClick={chooseAgain}>Choose another file</Button>
      <Button block={false} loading={loading} disabled={preview.validCount === 0} onClick={() => send(rows!, false)}>
        {loading ? 'Importing…' : `Import ${preview.validCount.toLocaleString()} members`}
      </Button>
    </>
  ) : (
    <Button variant="secondary" block={false} onClick={onClose}>Cancel</Button>
  )

  return (
    <Drawer title="Add members" subtitle="Import many people at once from an Excel file." onClose={onClose} footer={footer}>
      {onSwitchToSingle && !done && (
        <Segmented label="How to add" value="bulk" onChange={(v) => v === 'single' && onSwitchToSingle()}
          options={[{ value: 'single', label: 'Single member' }, { value: 'bulk', label: 'Bulk upload (Excel)' }]} />
      )}

      {/* Step 3: result */}
      {done && (
        <div role="status" className="flex flex-col items-start gap-2 rounded-xl border border-success/30 bg-success-subtle p-5">
          <span className="grid size-10 place-items-center rounded-full bg-white text-success"><Icon name="check" /></span>
          <p className="font-semibold tabular-nums">
            {done.created.toLocaleString()} added · {done.errorCount.toLocaleString()} skipped
          </p>
          <p className="text-sm text-muted">New members can log in now. Skipped rows were not saved; fix them in the file and upload again.</p>
        </div>
      )}

      {/* Step 1: pick a file */}
      {!done && !preview && (
        <>
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            disabled={loading}
            className={`flex flex-col items-start gap-2 rounded-xl border border-dashed p-6 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              dragging ? 'border-primary bg-primary-subtle' : 'border-line-strong hover:border-primary'
            }`}
          >
            <span className="grid size-10 place-items-center rounded-full bg-primary-subtle text-primary"><Icon name="inbox" /></span>
            <span className="text-sm font-semibold">
              {loading ? `Checking ${fileName}…` : <>Drop an .xlsx file here or <span className="text-primary underline">Choose file</span></>}
            </span>
            <span className="text-xs text-muted">One sheet, at most {MAX_ROWS} rows.</span>
          </button>
          <input ref={fileInput} type="file" accept=".xlsx" className="sr-only" tabIndex={-1} aria-hidden
            onChange={(e) => e.target.files?.[0] && readFile(e.target.files[0])} />

          {error && (
            <p role="alert" className="flex items-center gap-1.5 text-sm text-danger">
              <Icon name="alert" className="size-4 shrink-0" /> {error}
            </p>
          )}

          <div className="rounded-xl border border-line p-4 text-[13px]">
            <p className="font-semibold text-ink">Columns in the first row</p>
            <p className="mt-1 text-muted">
              <b className="font-semibold text-ink">Name</b> (required), Role, <b className="font-semibold text-ink">Roll/ID</b>, <b className="font-semibold text-ink">Email</b>, Class, Password
            </p>
            <ul className="mt-3 list-disc space-y-1 pl-4 text-muted">
              <li>Each row needs a Roll/ID or an Email, so the person can log in.</li>
              <li>Role is Student, Teacher, Employee, Manager, Member or Admin. Empty means a member.</li>
              <li>The class must already exist in Settings.</li>
              <li>If Password is empty, the Roll/ID is the first password.</li>
            </ul>
          </div>
        </>
      )}

      {/* Step 2: preview */}
      {!done && preview && (
        <>
          <div>
            <p className="text-sm text-muted">{fileName}</p>
            <p className="mt-1 font-semibold tabular-nums">
              {preview.validCount.toLocaleString()} ready · <span className={preview.errorCount ? 'text-danger' : ''}>{preview.errorCount.toLocaleString()} with problems</span>
            </p>
            {preview.errorCount > 0 && <p className="mt-1 text-[13px] text-muted">Rows with problems are skipped.</p>}
          </div>

          <Tabs label="Import preview" value={tab} onChange={setTab}
            items={[{ value: 'ready', label: 'Ready', count: preview.validCount }, { value: 'problems', label: 'Problems', count: preview.errorCount }]} />

          {error && <p role="alert" className="text-sm text-danger">{error}</p>}

          {shown.length === 0 ? (
            <p className="text-sm text-muted">{tab === 'ready' ? 'No rows are ready to import.' : 'No problems found.'}</p>
          ) : (
            <div className="overflow-hidden rounded-xl border border-line">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-canvas text-xs font-semibold tracking-wide text-muted uppercase">
                    <th scope="col" className="w-16 px-3 py-2.5">Row</th>
                    <th scope="col" className="px-3 py-2.5">Name</th>
                    {tab === 'problems' && <th scope="col" className="px-3 py-2.5">Problem</th>}
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={r.row} className="border-b border-line align-top last:border-0">
                      <th scope="row" className="px-3 py-2.5 font-medium text-muted tabular-nums">{r.row}</th>
                      <td className="px-3 py-2.5">{r.name || '—'}</td>
                      {tab === 'problems' && <td className="px-3 py-2.5 text-danger">{r.errors.join('; ')}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </Drawer>
  )
}
