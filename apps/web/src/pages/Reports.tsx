// Reports (plan D10). One filter bar (date range, department, class, student, status) shared by 7 report types.
// The filters stay in the URL so a report can be shared and reloaded. Every report can be exported as CSV and printed (A4 landscape).
// Types: Overview, By class, By student, Register (one class and month), Late, Absent, Leave.
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import type { AbsentRow, ByClassRow, ByStudentRow, LateRow, LeaveRow, ReportType } from '../api/contracts'
import { get } from '../api/client'
import { listClasses, listDepartments } from '../api/endpoints/classes'
import { report } from '../api/endpoints/reports'
import { useAuth } from '../auth/AuthContext'
import { dateShort, pct, rangeText, timeOf } from '../lib/format'
import { roleLabels } from '../lib/labels'
import { downloadCsv, downloadFile, esc, printHtml } from '../lib/print'
import { useApi } from '../lib/useApi'
import { useQuery } from '../lib/useQuery'
import { Avatar } from '../components/Avatar'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { DataTable } from '../components/DataTable'
import { DemoDataChip } from '../components/DemoDataChip'
import { DateRangePicker, FilterBar, FilterSelect, FilterToggle, SearchBox, presetRange } from '../components/FilterBar'
import { PageHeader } from '../components/PageHeader'
import { RegisterGrid } from '../components/reports/RegisterGrid'
import { RegisterSummary } from '../components/reports/RegisterSummary'
import { monthLabel, registerStats, sessionDayIndexes, type Register } from '../components/reports/register'
import { EmptyState, ErrorCard, Skeleton } from '../components/States'
import { StatCard, StatGroup } from '../components/StatCard'
import { StatusBadge } from '../components/StatusBadge'
import { StudentReportDrawer } from '../components/students/StudentReportDrawer'
import { Tabs } from '../components/Tabs'
import { useToast } from '../components/Toast'

type Tab = ReportType | 'register'
const month = presetRange('month')
const DEFAULTS = { from: month.from, to: month.to, departmentId: '', classId: '', search: '', status: '', month: month.from.slice(0, 7), grid: '1' }
const TABS: { value: Tab; label: string }[] = [{ value: 'overview', label: 'Overview' }, { value: 'by-class', label: 'By class' }, { value: 'by-student', label: 'By student' }, { value: 'register', label: 'Register' }, { value: 'late', label: 'Late' }, { value: 'absent', label: 'Absent' }, { value: 'leave', label: 'Leave' }]

export default function Reports() {
  const { type = 'overview' } = useParams()
  const tab = (TABS.some((t) => t.value === type) ? type : 'overview') as Tab
  const navigate = useNavigate()
  const { user } = useAuth()
  const toast = useToast()
  const labels = roleLabels(user?.org.type ?? 'COLLEGE')
  const { values: v, set, reset, active } = useQuery(DEFAULTS)
  const [open, setOpen] = useState<{ id: number; name: string; code?: string } | null>(null)
  const depts = useApi(listDepartments, [])
  const classes = useApi(() => listClasses({ pageSize: 100, status: 'ALL' }), [])
  const q = { from: v.from, to: v.to, departmentId: Number(v.departmentId) || undefined, classId: Number(v.classId) || undefined, search: v.search, status: (v.status || undefined) as 'LATE' | undefined }
  // The table to export: each tab fills this with its header + rows (set by the child through `exp`).
  const [exp, setExp] = useState<{ head: string[]; rows: (string | number)[][] } | null>(null)
  const title = `${TABS.find((t) => t.value === tab)!.label} report`
  const sub = `${rangeText(v.from, v.to)}${v.classId ? ` · ${classes.data?.items.find((c) => String(c.id) === v.classId)?.name ?? ''}` : ''}`

  function printIt() {
    if (!exp) return
    try {
      printHtml(title, `<h1>${esc(title)}</h1><p>${esc(user?.org.name)} · ${esc(sub)}</p><table><thead><tr>${exp.head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${exp.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="foot">Generated ${esc(new Date().toLocaleString())}</p>`, { landscape: true })
    } catch (e) { toast.error((e as Error).message) }
  }
  const csv = () => exp && downloadCsv(`${tab}-${v.from}-${v.to}.csv`, [exp.head, ...exp.rows])
  const [excelBusy, setExcelBusy] = useState(false)
  async function excel() {
    setExcelBusy(true)
    try { toast.success(`Downloaded ${await downloadFile(`/reports/register.xlsx?classId=${v.classId}&month=${v.month}`)}`) }
    catch (e) { toast.error(`Export failed: ${(e as Error).message}`) } finally { setExcelBusy(false) }
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Export and Print only show when the current report has a table to export (the Overview has none) */}
      <PageHeader title="Reports" subtitle={[`${sub}`]} actions={<><DemoDataChip />
        {tab === 'register' && v.classId && <Button variant="secondary" block={false} loading={excelBusy} onClick={excel}>Export Excel</Button>}
        {exp && <><Button variant="secondary" block={false} onClick={csv}>Export CSV</Button><Button variant="secondary" block={false} onClick={printIt}>Print</Button></>}</>} />
      {/* Pick the report first, then narrow it down */}
      <Tabs label="Report type" value={tab} onChange={(t) => navigate({ pathname: `/reports/${t}`, search: location.search })} items={TABS} />
      <FilterBar active={active} onClear={reset}>
        {tab === 'register'
          ? <label className="flex flex-col"><span className="sr-only">Month</span><input type="month" value={v.month} max={DEFAULTS.month} onChange={(e) => e.target.value && set({ month: e.target.value })} className="h-10 rounded-[10px] border border-line-strong bg-white px-3 text-sm tabular-nums outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" /></label>
          : <DateRangePicker value={{ from: v.from, to: v.to }} onChange={(r) => set({ from: r.from, to: r.to })} />}
        <FilterSelect label="Department" value={v.departmentId} onChange={(x) => set({ departmentId: x })} any="All departments" options={(depts.data ?? []).map((d) => ({ value: String(d.id), label: d.name }))} />
        <FilterSelect label="Class" value={v.classId} onChange={(x) => set({ classId: x })} any={tab === 'register' ? 'Pick a class' : 'All classes'} options={(classes.data?.items ?? []).filter((c) => !v.departmentId || String(c.departmentId) === v.departmentId).map((c) => ({ value: String(c.id), label: c.name }))} />
        {(tab === 'by-student' || tab === 'late' || tab === 'absent') && <SearchBox value={v.search} onChange={(s) => set({ search: s })} placeholder={`${labels.MEMBER.one} name or ID`} label="Search students" />}
        {tab === 'by-student' && <FilterSelect label="Status" value={v.status} onChange={(x) => set({ status: x })} any="Any record" options={[{ value: 'LATE', label: 'Has late' }, { value: 'ABSENT', label: 'Has absent' }, { value: 'LEAVE', label: 'Has leave' }]} />}
      </FilterBar>
      <div role="tabpanel" aria-label={title}>
        {tab === 'register'
          ? <RegisterTab classId={Number(v.classId)} month={v.month} grid={v.grid === '1'} onGrid={(g) => set({ grid: g ? '1' : '0' })} onExport={setExp} memberLabel={labels.MEMBER.one} />
          : <ReportBody key={tab} tab={tab as ReportType} q={q} onExport={setExp} onOpenStudent={setOpen} onOpenClass={(id) => { set({ classId: String(id) }); navigate({ pathname: '/reports/by-student', search: `?classId=${id}&from=${v.from}&to=${v.to}` }) }} empty={active} />}
      </div>
      {open && <StudentReportDrawer student={open} onClose={() => setOpen(null)} />}
    </div>
  )
}

function ReportBody({ tab, q, onExport, onOpenStudent, onOpenClass }: { tab: ReportType; q: Parameters<typeof report>[1]; onExport: (e: { head: string[]; rows: (string | number)[][] } | null) => void; onOpenStudent: (s: { id: number; name: string; code?: string }) => void; onOpenClass: (id: number) => void; empty: boolean }) {
  const { data, error, loading, reload } = useApi(async () => { const d = await report(tab, q); return d }, [tab, JSON.stringify(q)])
  const rows = useMemo(() => {
    if (!data) return null
    if (tab === 'by-class') return { head: ['Class', 'Department', 'Sessions', 'Rate %', 'Late', 'Absent', 'Below 75%'], rows: (data as ByClassRow[]).map((r) => [r.name, r.department ?? '', r.sessions, r.rate ?? '', r.late, r.absent, r.below75]) }
    if (tab === 'by-student') return { head: ['Student', 'ID', 'Present', 'Late', 'Absent', 'Leave', 'Rate %', 'Avg late (min)'], rows: (data as ByStudentRow[]).map((r) => [r.name, r.code ?? '', r.present, r.late, r.absent, r.leave, r.rate ?? '', r.avgLateMin ?? '']) }
    if (tab === 'late') return { head: ['Student', 'ID', 'Class', 'Date', 'Check-in', 'Late by (min)'], rows: (data as LateRow[]).map((r) => [r.student.name, r.student.code ?? '', r.className, r.date, timeOf(r.checkInAt), r.lateByMin]) }
    if (tab === 'absent') return { head: ['Student', 'ID', 'Class', 'Absences', 'Most in a row'], rows: (data as AbsentRow[]).map((r) => [r.student.name, r.student.code ?? '', r.className, r.dates.length, r.consecutive]) }
    if (tab === 'leave') return { head: ['Student', 'ID', 'Type', 'From', 'To', 'Status'], rows: (data as LeaveRow[]).map((r) => [r.student.name, r.student.code ?? '', r.type, r.from, r.to, r.status]) }
    return null
  }, [data, tab])
  // Tell the page what can be exported (after render, not during)
  useEffect(() => { onExport(rows) }, [rows]) // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <ErrorCard title="Couldn't load this report" reason={error.message} onRetry={reload} />
  if (loading && !data) return <div className="flex flex-col gap-4"><div className="grid grid-cols-5 gap-4 max-lg:grid-cols-2">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}</div><Skeleton className="h-64 rounded-2xl" /></div>
  const nothing = <section className="rounded-2xl border border-line bg-white"><EmptyState icon="chart" title="Nothing to report for these filters" help="Try a wider date range or fewer filters." /></section>

  if (tab === 'overview' && data && 'cards' in data) {
    const c = data.cards
    return (
      <div className="flex flex-col gap-5">
        <StatGroup label="Summary">
          <StatCard lead label="Average rate" value={pct(c.avgRate)} hint={c.avgRate !== null && c.avgRate < 75 ? 'Below the 75% target' : 'Target 75%'} hintTone={c.avgRate !== null && c.avgRate < 75 ? 'bad' : 'muted'} />
          <StatCard label="Sessions held" value={c.sessions} />
          <StatCard tone="warning" label="Late arrivals" value={c.late} />
          <StatCard tone="danger" label="Absences" value={c.absent} />
          <StatCard tone="leave" label="On leave" value={c.leave} />
        </StatGroup>
        {/* Plain ranked lists instead of bars that start at 0 (92% and 96% looked the same). Lowest class first: that is the one to act on. */}
        {c.sessions === 0 ? nothing : (
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <Card title="Classes, lowest rate first">
              <ul className="-my-2 divide-y divide-line">{[...data.byClass].sort((a, b) => (a.rate ?? 101) - (b.rate ?? 101)).map((b) => (
                <li key={b.classId}>
                  <button type="button" onClick={() => onOpenClass(b.classId)} className="flex w-full items-center justify-between gap-3 py-2.5 text-left text-sm hover:text-primary focus-visible:outline-2 focus-visible:outline-primary">
                    <span className="truncate">{b.name}</span>
                    <span className={`font-semibold tabular-nums ${b.rate !== null && b.rate < 75 ? 'text-danger' : ''}`}>{pct(b.rate)}</span>
                  </button>
                </li>))}</ul>
            </Card>
            <Card title="Week by week">
              <ul className="-my-2 divide-y divide-line">{data.byWeek.map((w, i) => {
                const prev = i > 0 ? data.byWeek[i - 1]!.rate : null
                const diff = w.rate !== null && prev !== null ? w.rate - prev : null
                return (
                  <li key={w.label} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <span>{w.label}</span>
                    <span className="flex items-baseline gap-3 tabular-nums">
                      {diff !== null && diff !== 0 && <span className={`text-xs ${diff < 0 ? 'text-danger' : 'text-success'}`}>{diff > 0 ? '+' : '−'}{Math.abs(diff)} pts</span>}
                      <span className={`font-semibold ${w.rate !== null && w.rate < 75 ? 'text-danger' : ''}`}>{pct(w.rate)}</span>
                    </span>
                  </li>
                )
              })}</ul>
            </Card>
          </div>
        )}
      </div>
    )
  }
  if (!Array.isArray(data)) return nothing
  const wrap = (child: React.ReactNode) => <section className="overflow-hidden rounded-2xl border border-line bg-white">{child}</section>
  if (tab === 'by-class') return wrap(<DataTable<ByClassRow> label="By class" rows={data as ByClassRow[]} rowKey={(r) => r.classId} onRowClick={(r) => onOpenClass(r.classId)} empty={nothing}
    columns={[{ key: 'n', header: 'Class', render: (r) => <div><p className="font-medium">{r.name}</p><p className="text-xs text-muted">{r.department}</p></div> }, { key: 's', header: 'Sessions', align: 'right', render: (r) => r.sessions },
      { key: 'r', header: 'Rate', align: 'right', render: (r) => <span className={r.rate !== null && r.rate < 75 ? 'font-semibold text-danger' : ''}>{pct(r.rate)}</span> }, { key: 'l', header: 'Late', align: 'right', render: (r) => r.late }, { key: 'a', header: 'Absent', align: 'right', render: (r) => r.absent }, { key: 'b', header: 'Below 75%', align: 'right', hideBelow: 'md', render: (r) => r.below75 }]}
    card={(r) => <div className="flex justify-between gap-2"><div><p className="font-medium">{r.name}</p><p className="text-xs text-muted">{r.sessions} sessions · {r.late} late · {r.absent} absent</p></div><span className="text-sm font-semibold tabular-nums">{pct(r.rate)}</span></div>} />)
  if (tab === 'by-student') return wrap(<DataTable<ByStudentRow> label="By student" rows={data as ByStudentRow[]} rowKey={(r) => r.studentId} onRowClick={(r) => onOpenStudent({ id: r.studentId, name: r.name, code: r.code })} empty={nothing}
    columns={[{ key: 'n', header: 'Student', render: (r) => <div className="flex items-center gap-3"><Avatar name={r.name} /><div><p className="font-medium">{r.name}</p><p className="text-xs text-muted tabular-nums">{r.code}</p></div></div> },
      { key: 'p', header: 'Present', align: 'right', hideBelow: 'md', render: (r) => r.present }, { key: 'l', header: 'Late', align: 'right', render: (r) => r.late }, { key: 'a', header: 'Absent', align: 'right', render: (r) => r.absent }, { key: 'lv', header: 'Leave', align: 'right', hideBelow: 'lg', render: (r) => r.leave },
      { key: 'r', header: 'Rate', align: 'right', render: (r) => <span className={r.rate !== null && r.rate < 75 ? 'font-semibold text-danger' : ''}>{pct(r.rate)}</span> }, { key: 'm', header: 'Avg late', align: 'right', hideBelow: 'lg', render: (r) => (r.avgLateMin ? `${r.avgLateMin} min` : '—') },
      // Only "Short" is worth a badge; "Regular" on every other row was noise
      { key: 'st', header: 'Standing', render: (r) => (r.rate !== null && r.rate < 75 ? <span className="inline-flex h-6 items-center rounded-md border border-danger/40 bg-danger-subtle px-2 text-xs font-medium text-danger">Short</span> : <span className="text-[13px] text-muted">Regular</span>) }]}
    card={(r) => <div className="flex justify-between gap-2"><div><p className="font-medium">{r.name}</p><p className="text-xs text-muted tabular-nums">{r.code} · {r.late} late · {r.absent} absent</p></div><span className="text-sm font-semibold tabular-nums">{pct(r.rate)}</span></div>} />)
  if (tab === 'late') return wrap(<DataTable<LateRow> label="Late arrivals" rows={data as LateRow[]} rowKey={(r) => r.recordId} empty={nothing}
    columns={[{ key: 'n', header: 'Student', render: (r) => <div><p className="font-medium">{r.student.name}</p><p className="text-xs text-muted tabular-nums">{r.student.code}</p></div> }, { key: 'c', header: 'Class', hideBelow: 'md', render: (r) => r.className }, { key: 'd', header: 'Date', render: (r) => dateShort(r.date) }, { key: 'ci', header: 'Check-in', render: (r) => <span className="tabular-nums">{timeOf(r.checkInAt)}</span> }, { key: 'lb', header: 'Late by', align: 'right', render: (r) => <span className="font-semibold text-warning">{r.lateByMin} min</span> }]}
    card={(r) => <div className="flex justify-between gap-2"><div><p className="font-medium">{r.student.name}</p><p className="text-xs text-muted">{r.className} · {dateShort(r.date)} · {timeOf(r.checkInAt)}</p></div><span className="text-sm font-semibold text-warning">{r.lateByMin} min</span></div>} />)
  if (tab === 'absent') return wrap(<DataTable<AbsentRow> label="Absences" rows={data as AbsentRow[]} rowKey={(r) => r.student.id} onRowClick={(r) => onOpenStudent({ id: r.student.id, name: r.student.name, code: r.student.code })} empty={nothing}
    columns={[{ key: 'n', header: 'Student', render: (r) => <div><p className="font-medium">{r.student.name}</p><p className="text-xs text-muted tabular-nums">{r.student.code}</p></div> }, { key: 'c', header: 'Class', hideBelow: 'md', render: (r) => r.className }, { key: 'a', header: 'Absences', align: 'right', render: (r) => r.dates.length },
      { key: 'k', header: 'In a row', align: 'right', render: (r) => (r.consecutive >= 3 ? <span className="rounded-md border border-danger/40 bg-danger-subtle px-1.5 py-0.5 text-xs font-semibold text-danger" title="Three or more in a row">{r.consecutive} in a row</span> : r.consecutive) }]}
    card={(r) => <div className="flex justify-between gap-2"><div><p className="font-medium">{r.student.name}</p><p className="text-xs text-muted">{r.className} · {r.dates.length} absences</p></div>{r.consecutive >= 3 && <span className="text-xs font-semibold text-danger">{r.consecutive} in a row</span>}</div>} />)
  return wrap(<DataTable<LeaveRow> label="Leave" rows={data as LeaveRow[]} rowKey={(r) => `${r.student.id}${r.from}`} empty={nothing}
    columns={[{ key: 'n', header: 'Student', render: (r) => <div><p className="font-medium">{r.student.name}</p><p className="text-xs text-muted">{r.student.code}</p></div> }, { key: 't', header: 'Type', render: (r) => r.type }, { key: 'd', header: 'Dates', render: (r) => rangeText(r.from, r.to) }, { key: 's', header: 'Status', render: (r) => <StatusBadge status={r.status} /> }]}
    card={(r) => <div className="flex justify-between gap-2"><div><p className="font-medium">{r.student.name}</p><p className="text-xs text-muted">{r.type} · {rangeText(r.from, r.to)}</p></div><StatusBadge status={r.status} /></div>} />)
}

// Register: one class, one month. Reuses the grid built earlier (sticky name column, P / L / A / Lv squares, % and standing).
function RegisterTab({ classId, month, grid, onGrid, onExport, memberLabel }: { classId: number; month: string; grid: boolean; onGrid: (g: boolean) => void; onExport: (e: { head: string[]; rows: (string | number)[][] } | null) => void; memberLabel: string }) {
  const [search, setSearch] = useState('')
  const [shortOnly, setShortOnly] = useState(false)
  const { data, error, loading, reload } = useApi(() => (classId ? get<Register>(`/reports/register-v2?classId=${classId}&month=${month}`) : Promise.resolve(null)), [classId, month])
  const days = useMemo(() => (data ? sessionDayIndexes(data) : []), [data])
  const members = useMemo(() => (data?.members ?? []).filter((m) => (!shortOnly || m.short) && (!search || (m.name + (m.code ?? '')).toLowerCase().includes(search.toLowerCase()))), [data, search, shortOnly])
  useEffect(() => { onExport(data ? { head: ['Student', 'ID', ...days.map((i) => String(data.days[i]!.day)), 'Present', 'Late', 'Absent', 'Leave', 'Rate %'], rows: data.members.map((m) => [m.name, m.code ?? '', ...days.map((i) => m.cells[i]?.status?.[0] ?? ''), m.summary.present, m.summary.late, m.summary.absent, m.summary.leave, m.summary.percent ?? '']) } : null) }, [data, days]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!classId) return <section className="rounded-2xl border border-line bg-white"><EmptyState icon="chart" title="Pick a class to see its register" help="Choose one in the Class filter above." /></section>
  if (error) return <ErrorCard title="Couldn't load the register" reason={error.message} onRetry={reload} />
  if (loading || !data) return <Skeleton className="h-96 rounded-2xl" />
  const st = registerStats(data)
  return (
    <div className="flex flex-col gap-5">
      <StatGroup label="Register summary">
        <StatCard lead label="Average attendance" value={st.average === null ? '—' : `${Math.round(st.average)}%`} hint={`Below ${data.shortBelow}% is Short`} />
        <StatCard label="Class days" value={st.sessionDays} />
        <StatCard tone="danger" label={`Below ${data.shortBelow}%`} value={st.short} />
        <StatCard tone="success" label="Perfect attendance" value={st.perfect} />
      </StatGroup>
      <section className="overflow-hidden rounded-2xl border border-line bg-white">
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4"><h2 className="mr-auto text-base font-semibold">{monthLabel(data.month)} · {data.group.name}</h2>
          <SearchBox value={search} onChange={setSearch} placeholder="Search name or ID" label="Search the register" />
          <FilterToggle label="Short only" checked={shortOnly} onChange={setShortOnly} />
          <div role="group" aria-label="View" className="flex overflow-hidden rounded-[10px] border border-line-strong md:hidden">{[['Summary', false], ['Grid', true]].map(([l, g]) => <button key={String(l)} type="button" aria-pressed={grid === g} onClick={() => onGrid(g as boolean)} className={`h-9 px-3 text-[13px] font-semibold ${grid === g ? 'bg-ink text-white' : 'text-muted'}`}>{l as string}</button>)}</div></div>
        {days.length === 0 ? <EmptyState icon="calendar" title={`No sessions in ${monthLabel(data.month)} for this class`} /> : (
          <><div className={grid ? '' : 'max-md:hidden'}><RegisterGrid data={data} members={members} dayIndexes={days} memberLabel={memberLabel} /></div>{!grid && <div className="md:hidden"><RegisterSummary members={members} /></div>}</>
        )}
      </section>
    </div>
  )
}
