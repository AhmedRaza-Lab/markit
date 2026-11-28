// Monthly register: one row per person, one column per day, % at the end. Under 75% = "Short".
// The name column stays in place (sticky) while you scroll sideways across the days.
import { useEffect, useState } from 'react'
import { api } from '../lib/api'

type Group = { id: number; name: string }
type Status = 'PRESENT' | 'LATE' | 'ABSENT' | 'LEAVE'
type Register = {
  group: { id: number; name: string }
  month: string
  shortBelow: number
  days: { day: number; weekday: string }[]
  members: {
    userId: number
    name: string
    code: string | null
    cells: { status: Status | null; off: boolean }[]
    summary: { present: number; late: number; absent: number; leave: number; percent: number | null }
    short: boolean
  }[]
}

const CELL: Record<Status, { letter: string; cls: string }> = {
  PRESENT: { letter: 'P', cls: 'bg-green-100 text-green-700' },
  LATE: { letter: 'L', cls: 'bg-amber-100 text-amber-700' },
  ABSENT: { letter: 'A', cls: 'bg-red-100 text-danger' },
  LEAVE: { letter: 'LV', cls: 'bg-primary-light text-primary' },
}

export default function Reports() {
  const [groups, setGroups] = useState<Group[]>([])
  const [groupId, setGroupId] = useState('')
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7))
  const [data, setData] = useState<Register | null>(null)

  useEffect(() => {
    api<{ groups: Group[] }>('/sessions/groups').then((r) => {
      setGroups(r.groups)
      if (r.groups.length > 0) setGroupId(String(r.groups[0].id)) // start with the first class
    })
  }, [])

  useEffect(() => {
    if (!groupId) return
    api<Register>(`/reports/register?groupId=${groupId}&month=${month}`).then(setData)
  }, [groupId, month])

  const field = 'rounded-lg border border-line bg-white px-3 py-2 text-sm'
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[28px] font-bold">Reports</h1>
        <div className="flex flex-wrap gap-3">
          <select value={groupId} onChange={(e) => setGroupId(e.target.value)} className={field} aria-label="Class">
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
          <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className={field} aria-label="Month" />
          {/* A plain link: the browser sends the login cookie and downloads the file */}
          <a
            href={`/api/reports/register.xlsx?groupId=${groupId}&month=${month}`}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark"
          >
            Export Excel
          </a>
        </div>
      </div>

      {data && (
        <div className="overflow-x-auto rounded-xl border border-line bg-white">
          <table className="border-collapse text-sm">
            <thead>
              <tr className="text-xs text-muted">
                <th className="sticky left-0 z-10 min-w-[180px] border-b border-line bg-white px-4 py-2 text-left font-medium">Name</th>
                {data.days.map((d) => (
                  <th key={d.day} className="min-w-[30px] border-b border-line px-1 py-2 text-center font-medium">
                    <div>{d.day}</div>
                    <div className="text-[10px] font-normal text-faint">{d.weekday[0]}</div>
                  </th>
                ))}
                <th className="border-b border-line px-3 py-2 text-center font-medium">P</th>
                <th className="border-b border-line px-3 py-2 text-center font-medium">L</th>
                <th className="border-b border-line px-3 py-2 text-center font-medium">A</th>
                <th className="border-b border-line px-3 py-2 text-center font-medium">LV</th>
                <th className="border-b border-line px-3 py-2 text-center font-medium">%</th>
              </tr>
            </thead>
            <tbody>
              {data.members.map((m) => (
                <tr key={m.userId}>
                  <td className="sticky left-0 z-10 border-b border-line bg-white px-4 py-2">
                    <div className="font-medium">{m.name}</div>
                    <div className="text-xs text-muted">{m.code}</div>
                  </td>
                  {m.cells.map((c, i) => (
                    <td key={i} className={`border-b border-line px-0.5 py-1.5 text-center ${c.off ? 'bg-canvas' : ''}`}>
                      {c.status && <span className={`inline-block min-w-[22px] rounded px-1 text-[11px] font-semibold ${CELL[c.status].cls}`}>{CELL[c.status].letter}</span>}
                    </td>
                  ))}
                  <td className="border-b border-line px-3 text-center">{m.summary.present}</td>
                  <td className="border-b border-line px-3 text-center">{m.summary.late}</td>
                  <td className="border-b border-line px-3 text-center">{m.summary.absent}</td>
                  <td className="border-b border-line px-3 text-center">{m.summary.leave}</td>
                  <td className="whitespace-nowrap border-b border-line px-3 text-center font-semibold">
                    {m.summary.percent === null ? '–' : `${m.summary.percent}%`}
                    {m.short && <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-xs text-danger">Short</span>}
                  </td>
                </tr>
              ))}
              {data.members.length === 0 && (
                <tr>
                  <td className="px-4 py-6 text-muted" colSpan={data.days.length + 6}>
                    No members in this class.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-muted">P present · L late · A absent · LV leave · grey columns are non-working days · Short = under {data?.shortBelow ?? 75}%</p>
    </div>
  )
}
