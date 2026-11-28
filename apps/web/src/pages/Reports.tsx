// Attendance reports (spec S16, Figma 04): pick a class and a month, see four numbers worked out from the
// register, then the monthly register grid (one row per person, one column per day with sessions, % at the end).
// Under 75% = "Short". Export Excel downloads the same register as an .xlsx file.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { api } from '../lib/api'
import { roleLabels } from '../lib/labels'
import { Button } from '../components/Button'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/PageHeader'
import { StatCard } from '../components/StatCard'
import { EmptyState, ErrorCard, Skeleton, TableSkeleton } from '../components/States'
import { useToast } from '../components/Toast'
import { RegisterGrid, RegisterLegend } from '../components/reports/RegisterGrid'
import { RegisterSummary } from '../components/reports/RegisterSummary'
import { monthLabel, registerStats, sessionDayIndexes, type Register } from '../components/reports/register'

type Group = { id: number; name: string }

const fieldClass =
  'h-10 w-full rounded-[10px] border border-line-strong bg-white px-3 text-sm text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 max-md:h-11'

export default function Reports() {
  const { user } = useAuth()
  const toast = useToast()
  const [groups, setGroups] = useState<Group[] | null>(null)
  const [groupsFailed, setGroupsFailed] = useState('')
  const [groupId, setGroupId] = useState('')
  const [month, setMonth] = useState(() => new Date().toLocaleDateString('en-CA').slice(0, 7)) // "2026-11"
  const [data, setData] = useState<Register | null>(null)
  const [failed, setFailed] = useState('')
  const [shortOnly, setShortOnly] = useState(false)
  const [search, setSearch] = useState('')
  const [phoneView, setPhoneView] = useState<'summary' | 'grid'>('summary')
  const [exporting, setExporting] = useState(false)

  // The classes this person may see (a teacher only gets their own)
  const loadGroups = useCallback(() => {
    setGroupsFailed('')
    api<{ groups: Group[] }>('/sessions/groups')
      .then((r) => {
        setGroups(r.groups)
        if (r.groups.length === 1) setGroupId(String(r.groups[0]!.id)) // only one class: pick it
      })
      .catch((e: Error) => setGroupsFailed(e.message))
  }, [])
  useEffect(loadGroups, [loadGroups])

  // The register for the chosen class + month. `cancelled` ignores an old answer if the filters changed meanwhile.
  const [reloadKey, setReloadKey] = useState(0)
  useEffect(() => {
    if (!groupId) return
    let cancelled = false
    setData(null)
    setFailed('')
    api<Register>(`/reports/register?groupId=${groupId}&month=${month}`)
      .then((r) => !cancelled && setData(r))
      .catch((e: Error) => !cancelled && setFailed(e.message))
    return () => {
      cancelled = true
    }
  }, [groupId, month, reloadKey])

  const dayIndexes = useMemo(() => (data ? sessionDayIndexes(data) : []), [data])
  const stats = useMemo(() => (data ? registerStats(data) : null), [data])
  const members = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (data?.members ?? []).filter(
      (m) => (!shortOnly || m.short) && (!q || m.name.toLowerCase().includes(q) || (m.code ?? '').toLowerCase().includes(q)),
    )
  }, [data, search, shortOnly])

  if (!user) return null
  const labels = roleLabels(user.org.type)
  const classLabel = user.org.type === 'OFFICE' ? 'Department' : 'Class'
  const people = (n: number) => `${n} ${(n === 1 ? labels.MEMBER.one : labels.MEMBER.many).toLowerCase()}`
  const group = groups?.find((g) => String(g.id) === groupId)

  // Download the .xlsx with fetch, so we can show "Preparing…" and a toast with the file name
  async function exportExcel() {
    setExporting(true)
    try {
      const res = await fetch(`/api/reports/register.xlsx?groupId=${groupId}&month=${month}`)
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error ?? 'The file could not be made.')
      }
      const blob = await res.blob()
      const name = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? 'register.xlsx'
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = name
      link.click()
      URL.revokeObjectURL(link.href)
      toast.success(`Downloaded ${name}`)
    } catch (e) {
      toast.error(`Export failed: ${(e as Error).message}`)
    } finally {
      setExporting(false)
    }
  }

  const monthShort = new Date(Number(month.slice(0, 4)), Number(month.slice(5)) - 1, 1).toLocaleDateString('en-GB', { month: 'short' })

  return (
    <div className="flex flex-col">
      <PageHeader
        title="Attendance Reports"
        subtitle={[group ? `${group.name} · ${monthLabel(month)}` : monthLabel(month)]}
        actions={
          <Button block={false} onClick={exportExcel} loading={exporting} disabled={!groupId || !data}>
            {exporting ? 'Preparing…' : 'Export Excel'}
          </Button>
        }
      />

      {groupsFailed && <ErrorCard title="Couldn't load your classes" reason={groupsFailed} onRetry={loadGroups} />}

      {groups?.length === 0 && (
        <div className="rounded-2xl border border-line bg-white px-4">
          <EmptyState icon="users" title={classLabel === 'Class' ? 'No classes yet' : 'No departments yet'}
            help="Reports appear once you have members and sessions." />
        </div>
      )}

      {groups && groups.length > 0 && (
        <div className="flex flex-col gap-6">
          {/* Filters: labels above the fields, like Figma */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_1.4fr]">
            <label className="flex flex-col gap-1.5 text-[13px] font-medium">
              {classLabel}
              <select value={groupId} onChange={(e) => setGroupId(e.target.value)} className={fieldClass}>
                <option value="" disabled>Pick a {classLabel.toLowerCase()}</option>
                {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-medium">
              Month
              <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className={fieldClass} />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-medium">
              Show
              <select value={shortOnly ? 'SHORT' : 'ALL'} onChange={(e) => setShortOnly(e.target.value === 'SHORT')} className={fieldClass}>
                <option value="ALL">All {labels.MEMBER.many.toLowerCase()}</option>
                <option value="SHORT">Short only (under {data?.shortBelow ?? 75}%)</option>
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-medium">
              Search
              <span className="relative">
                <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={`Search ${labels.MEMBER.one.toLowerCase()} or ID`}
                  className={`${fieldClass} pl-9 placeholder:text-faint`} />
              </span>
            </label>
          </div>

          {!groupId && (
            <div className="rounded-2xl border border-line bg-white px-4">
              <EmptyState icon="chart" title={`Pick a ${classLabel.toLowerCase()} to see its register`} help="Choose one in the filter above." />
            </div>
          )}

          {groupId && failed && (
            <ErrorCard title="Couldn't load the register" reason={failed} onRetry={() => setReloadKey((k) => k + 1)} />
          )}

          {groupId && !failed && !data && <ReportSkeleton />}

          {data && stats && (
            <>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <StatCard label="Average attendance" icon="chart" tone="primary"
                  value={stats.average === null ? '—' : `${stats.average.toFixed(1)}%`} />
                <StatCard label="Session days" icon="calendar" tone="primary" value={stats.sessionDays}
                  hint={stats.firstDay === null ? undefined
                    : stats.firstDay === stats.lastDay ? `${stats.firstDay} ${monthShort}` : `${stats.firstDay}–${stats.lastDay} ${monthShort}`} />
                <StatCard label={`Below ${data.shortBelow}%`} icon="alert" tone="danger" value={people(stats.short)}
                  hint="Short attendance" hintTone={stats.short > 0 ? 'bad' : 'muted'} />
                <StatCard label="Perfect attendance" icon="check" tone="success" value={people(stats.perfect)}
                  hint="No absent or late days" hintTone="good" />
              </div>

              <section aria-labelledby="register-title" className="overflow-hidden rounded-2xl border border-line bg-white">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-6 py-4 max-md:px-4">
                  <h2 id="register-title" className="text-base font-semibold">Monthly register</h2>
                  <RegisterLegend />
                  {/* Phones: Summary list by default, Grid on request */}
                  <div role="group" aria-label="View" className="flex w-full rounded-[10px] border border-line p-0.5 md:hidden">
                    {(['summary', 'grid'] as const).map((v) => (
                      <button key={v} type="button" aria-pressed={phoneView === v} onClick={() => setPhoneView(v)}
                        className={`h-10 flex-1 rounded-lg text-sm font-semibold capitalize focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${phoneView === v ? 'bg-primary-subtle text-primary' : 'text-muted'}`}>
                        {v}
                      </button>
                    ))}
                  </div>
                </div>

                {dayIndexes.length === 0 ? (
                  <div className="px-4">
                    <EmptyState icon="calendar" title={`No sessions in ${monthLabel(month)}`}
                      help="Pick another month, or start a session for this class." />
                  </div>
                ) : data.members.length === 0 ? (
                  <div className="px-4">
                    <EmptyState icon="users" title={`No ${labels.MEMBER.many.toLowerCase()} in this ${classLabel.toLowerCase()}`} />
                  </div>
                ) : members.length === 0 ? (
                  <div className="px-4">
                    <EmptyState icon="search" title="No one matches" help={shortOnly ? 'Nobody is short this month.' : 'Try another name or ID.'} />
                  </div>
                ) : (
                  <>
                    <div className={phoneView === 'summary' ? 'md:hidden' : 'hidden'}>
                      <RegisterSummary members={members} />
                    </div>
                    <div className={phoneView === 'summary' ? 'max-md:hidden' : ''}>
                      <RegisterGrid data={data} members={members} dayIndexes={dayIndexes} memberLabel={labels.MEMBER.one} />
                    </div>
                  </>
                )}
                <p className="border-t border-line px-6 py-3 text-xs text-muted max-md:px-4">
                  Only days with sessions are shown. Shaded cells are non-working days for that person. Leave days don't count
                  for or against the %. Short means under {data.shortBelow}%.
                </p>
              </section>
            </>
          )}
        </div>
      )}
      {!groups && !groupsFailed && <ReportSkeleton />}
    </div>
  )
}

// Grey placeholders in the shape of the page: four stat cards, then the register card
function ReportSkeleton() {
  return (
    <div className="flex flex-col gap-6" role="status" aria-label="Loading">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-6 max-md:p-4">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-8 w-20" />
          </div>
        ))}
      </div>
      <div className="rounded-2xl border border-line bg-white">
        <TableSkeleton rows={8} />
      </div>
    </div>
  )
}
