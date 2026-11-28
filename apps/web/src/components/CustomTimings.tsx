// Settings → Custom timings card (ADR-006). People here use their own start time / late-after / working days
// instead of the organization's. Empty field = "use the organization's value".
// "Add custom timing" searches a person by name or ID code, then opens the same editor as "Edit".
import { useEffect, useState } from 'react'
import { api, ApiError } from '../lib/api'
import { Button } from './Button'
import { Card } from './Card'
import { Icon } from './Icon'
import { Input } from './Input'
import { EmptyState, ErrorCard, TableSkeleton } from './States'
import { useToast } from './Toast'
import { WorkingDays } from './WorkingDays'

type Person = { id: number; name: string; code: string | null }
type Timing = Person & { dayStart: string | null; lateAfterMinutes: number | null; workingDays: string | null }

const dayList = (days: string) =>
  days
    .split(',')
    .map((d) => d.charAt(0) + d.slice(1).toLowerCase())
    .join(', ')

export function CustomTimings() {
  const toast = useToast()
  const [rows, setRows] = useState<Timing[] | null>(null)
  const [loadError, setLoadError] = useState('')
  const [editing, setEditing] = useState<Person | null>(null) // the person being added or edited
  const [search, setSearch] = useState('')
  const [matches, setMatches] = useState<Person[]>([])
  const [dayStart, setDayStart] = useState('')
  const [lateAfter, setLateAfter] = useState('')
  const [days, setDays] = useState<string[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [adding, setAdding] = useState(false)
  const [saving, setSaving] = useState(false)

  function load() {
    setLoadError('')
    return api<{ members: Timing[] }>('/members/timings')
      .then((r) => setRows(r.members))
      .catch((err) => setLoadError(err instanceof ApiError ? err.message : 'Something went wrong'))
  }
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

  async function send(id: number, body: { dayStart: string | null; lateAfterMinutes: number | null; workingDays: string[] | null }, done: string) {
    setSaving(true)
    try {
      await api(`/members/${id}/timing`, 'PATCH', body)
      await load()
      close()
      toast.success(done)
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(Object.keys(err.fields).length ? err.fields : { form: err.message })
        toast.error(err.message)
      }
    } finally {
      setSaving(false)
    }
  }

  const save = () =>
    send(
      editing!.id,
      {
        dayStart: dayStart || null,
        lateAfterMinutes: lateAfter === '' ? null : Number(lateAfter),
        workingDays: days.length ? days : null,
      },
      'Custom timing saved',
    )

  const clear = (id: number) => send(id, { dayStart: null, lateAfterMinutes: null, workingDays: null }, 'Custom timing cleared')

  return (
    <Card
      title="Custom timings"
      subtitle="Use this for night shift or part-time people. Everyone else follows the attendance rules."
      icon="clock"
      action={
        !adding && (
          <Button variant="secondary" block={false} onClick={() => setAdding(true)}>
            <Icon name="plus" className="size-4" /> Add custom timing
          </Button>
        )
      }
    >
      {adding && (
        <div className="mb-5 flex flex-col gap-4 rounded-xl border border-line bg-canvas p-4">
          {!editing ? (
            <div className="flex flex-col gap-2">
              <Input label="Person" placeholder="Search by name or ID code" autoFocus value={search} onChange={(e) => setSearch(e.target.value)} />
              {matches.length > 0 && (
                <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-white">
                  {matches.map((m) => (
                    <li key={m.id}>
                      <button
                        type="button"
                        onClick={() => startEdit(m)}
                        className="flex w-full cursor-pointer items-center justify-between gap-3 px-3 py-2.5 text-left text-sm hover:bg-primary-subtle focus-visible:bg-primary-subtle focus-visible:outline-none"
                      >
                        <span className="font-medium">{m.name}</span>
                        {m.code && <span className="text-muted tabular-nums">{m.code}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {search.trim() && matches.length === 0 && <p className="text-xs text-muted">No matching people yet. Keep typing.</p>}
            </div>
          ) : (
            <>
              <p className="text-sm font-semibold">
                {editing.name} {editing.code && <span className="font-normal text-muted tabular-nums">· {editing.code}</span>}
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Day starts at"
                  hint="Leave empty to use the organization's time."
                  type="time"
                  value={dayStart}
                  onChange={(e) => setDayStart(e.target.value)}
                  error={errors.dayStart}
                />
                <Input
                  label="Late after (minutes)"
                  hint="Leave empty to use the organization's value."
                  type="number"
                  min={0}
                  max={240}
                  value={lateAfter}
                  onChange={(e) => setLateAfter(e.target.value)}
                  error={errors.lateAfterMinutes}
                />
              </div>
              <div>
                <WorkingDays value={days} onChange={setDays} error={errors.workingDays} />
                <p className="mt-2 text-xs text-muted">No days selected means the organization's working days.</p>
              </div>
            </>
          )}
          {errors.form && <p className="text-xs text-danger">{errors.form}</p>}
          <div className="flex justify-end gap-3">
            <Button variant="secondary" block={false} onClick={close}>
              Cancel
            </Button>
            {editing && (
              <Button block={false} loading={saving} onClick={save}>
                {saving ? 'Saving…' : 'Save'}
              </Button>
            )}
          </div>
        </div>
      )}

      {loadError ? (
        <ErrorCard title="Couldn't load custom timings" reason={loadError} onRetry={load} />
      ) : !rows ? (
        <TableSkeleton rows={3} />
      ) : rows.length === 0 ? (
        !adding && <EmptyState icon="clock" title="No custom timings yet" help="Everyone follows the organization's attendance rules." />
      ) : (
        <ul className="divide-y divide-line border-t border-line">
          {rows.map((r) => (
            <li key={r.id} className="flex min-h-14 flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold">
                  {r.name} {r.code && <span className="font-normal text-muted tabular-nums">· {r.code}</span>}
                </p>
                <p className="text-xs text-muted tabular-nums">
                  Starts {r.dayStart ?? 'as organization'} · Late after {r.lateAfterMinutes == null ? 'as organization' : `${r.lateAfterMinutes} min`} ·{' '}
                  {r.workingDays ? dayList(r.workingDays) : 'Organization days'}
                </p>
              </div>
              <div className="flex gap-1">
                <Button variant="ghost" block={false} onClick={() => startEdit(r, r)}>
                  Edit
                </Button>
                <Button variant="ghost" block={false} className="text-danger hover:bg-danger-subtle" onClick={() => clear(r.id)}>
                  Clear
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
