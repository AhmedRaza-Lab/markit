// Settings → Custom timings card (ADR-006). People here use their own start time / late-after / working days
// instead of the organization's. Empty field = "use the organization's value".
import { useEffect, useState } from 'react'
import { api, ApiError } from '../lib/api'
import { Button } from './Button'
import { Input } from './Input'
import { WorkingDays } from './WorkingDays'

type Person = { id: number; name: string; code: string | null }
type Timing = Person & { dayStart: string | null; lateAfterMinutes: number | null; workingDays: string | null }

export function CustomTimings() {
  const [rows, setRows] = useState<Timing[]>([])
  const [editing, setEditing] = useState<Person | null>(null) // the person being added or edited
  const [search, setSearch] = useState('')
  const [matches, setMatches] = useState<Person[]>([])
  const [dayStart, setDayStart] = useState('')
  const [lateAfter, setLateAfter] = useState('')
  const [days, setDays] = useState<string[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [adding, setAdding] = useState(false)

  const load = () => api<{ members: Timing[] }>('/members/timings').then((r) => setRows(r.members))
  useEffect(() => {
    load()
  }, [])

  // While adding, search people by name or ID code.
  useEffect(() => {
    if (!adding || editing || !search.trim()) return setMatches([])
    const t = setTimeout(() => api<{ members: Person[] }>(`/members/lookup?q=${encodeURIComponent(search)}`).then((r) => setMatches(r.members)), 250)
    return () => clearTimeout(t)
  }, [search, adding, editing])

  function startEdit(p: Person, t?: Timing) {
    setEditing(p)
    setAdding(true)
    setErrors({})
    setDayStart(t?.dayStart ?? '')
    setLateAfter(t?.lateAfterMinutes == null ? '' : String(t.lateAfterMinutes))
    setDays(t?.workingDays ? t.workingDays.split(',') : [])
  }

  function close() {
    setAdding(false)
    setEditing(null)
    setSearch('')
    setMatches([])
    setErrors({})
  }

  async function send(id: number, body: { dayStart: string | null; lateAfterMinutes: number | null; workingDays: string[] | null }) {
    try {
      await api(`/members/${id}/timing`, 'PATCH', body)
      await load()
      close()
    } catch (err) {
      if (err instanceof ApiError) setErrors(Object.keys(err.fields).length ? err.fields : { form: err.message })
    }
  }

  const save = () =>
    send(editing!.id, {
      dayStart: dayStart || null,
      lateAfterMinutes: lateAfter === '' ? null : Number(lateAfter),
      workingDays: days.length ? days : null,
    })

  const clear = (id: number) => send(id, { dayStart: null, lateAfterMinutes: null, workingDays: null })

  return (
    <div className="mt-6 flex flex-col gap-5 rounded-xl border border-line bg-white p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">Custom timings</h2>
          <p className="text-sm text-muted">People with their own shift. Anything left empty follows the organization.</p>
        </div>
        {!adding && (
          <button type="button" onClick={() => setAdding(true)} className="cursor-pointer rounded-lg border border-line px-4 py-2 text-sm font-semibold">
            + Add custom timing
          </button>
        )}
      </div>

      {rows.length === 0 && !adding && <p className="text-sm text-muted">No one has a custom timing yet.</p>}

      {rows.map((r) => (
        <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <div>
            <div className="text-sm font-semibold">
              {r.name} {r.code && <span className="font-normal text-muted">· {r.code}</span>}
            </div>
            <div className="text-xs text-muted">
              Starts {r.dayStart ?? 'as org'} · late after {r.lateAfterMinutes ?? 'as org'} min · days {r.workingDays?.replaceAll(',', ', ') ?? 'as org'}
            </div>
          </div>
          <div className="flex gap-4 text-[13px] font-semibold">
            <button type="button" className="cursor-pointer text-primary" onClick={() => startEdit(r, r)}>
              Edit
            </button>
            <button type="button" className="cursor-pointer text-danger" onClick={() => clear(r.id)}>
              Clear
            </button>
          </div>
        </div>
      ))}

      {adding && (
        <div className="flex flex-col gap-4 rounded-lg border border-line bg-canvas p-4">
          {!editing ? (
            <div className="flex flex-col gap-2">
              <Input label="Person" placeholder="Search by name or ID code" value={search} onChange={(e) => setSearch(e.target.value)} />
              {matches.map((m) => (
                <button key={m.id} type="button" onClick={() => startEdit(m)} className="cursor-pointer rounded-lg bg-white px-3 py-2 text-left text-sm hover:bg-primary-light">
                  {m.name} {m.code && <span className="text-muted">· {m.code}</span>}
                </button>
              ))}
            </div>
          ) : (
            <>
              <div className="text-sm font-semibold">{editing.name}</div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="Day starts at (empty = org)" type="time" value={dayStart} onChange={(e) => setDayStart(e.target.value)} error={errors.dayStart} />
                <Input label="Late after, minutes (empty = org)" type="number" min={0} value={lateAfter} onChange={(e) => setLateAfter(e.target.value)} error={errors.lateAfterMinutes} />
              </div>
              <WorkingDays value={days} onChange={setDays} error={errors.workingDays} />
              <p className="text-xs text-muted">No days selected = the organization's working days.</p>
            </>
          )}
          {errors.form && <p className="text-xs text-danger">{errors.form}</p>}
          <div className="flex justify-end gap-3">
            <button type="button" onClick={close} className="cursor-pointer rounded-lg border border-line bg-white px-[18px] py-[11px] text-sm font-semibold">
              Cancel
            </button>
            {editing && (
              <div className="w-32">
                <Button onClick={save}>Save</Button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
