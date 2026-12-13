// Reports (plan D10). One filter bar (date range, department, class, student, status) shared by 7 report types.
// The filters stay in the URL so a report can be shared and reloaded. Every report can be exported as CSV and printed (A4 landscape).
// Overview redesigned 2026-12-13 (components/reports/Overview.tsx); the other tabs the same day (ReportTabs.tsx, parts.tsx), so every tab is a summary band and a list. Types: Overview, By class, By student, Register (one class and month), Late, Absent, Leave.
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import type { AbsentRow, ByClassRow, ByStudentRow, LateRow, LeaveRow, ReportType } from '../api/contracts'
import { get } from '../api/client'
import { listClasses, listDepartments } from '../api/endpoints/classes'
import { report } from '../api/endpoints/reports'
import { useAuth } from '../auth/AuthContext'
import { rangeText, timeOf } from '../lib/format'
import { roleLabels } from '../lib/labels'
import { downloadCsv, downloadFile, esc, printHtml } from '../lib/print'
import { useApi } from '../lib/useApi'
import { useQuery } from '../lib/useQuery'
import { Button } from '../components/Button'
import { DemoDataChip } from '../components/DemoDataChip'
import { DateRangePicker, FilterBar, FilterSelect, FilterToggle, SearchBox, presetRange, type Range } from '../components/FilterBar'
import { ReportOverview } from '../components/reports/Overview'
import { PageHeader } from '../components/PageHeader'
import { RegisterGrid, RegisterLegend } from '../components/reports/RegisterGrid'
import { AbsentReport, ByClassReport, ByStudentReport, LateReport, LeaveReport } from '../components/reports/ReportTabs'
import { ReportLoading, ReportSummary, TablePanel, TargetFlag, plural } from '../components/reports/parts'
import { RegisterSummary } from '../components/reports/RegisterSummary'
import { monthLabel, registerStats, sessionDayIndexes, type Register } from '../components/reports/register'
import { EmptyState, ErrorCard, Skeleton } from '../components/States'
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
          ? <label className="flex flex-col"><span className="sr-only">Month</span><input type="month" value={v.month} max={DEFAULTS.month} onChange={(e) => e.target.value && set({ month: e.target.value })} className="h-10 rounded-control border border-line-strong bg-white px-3 text-sm tabular-nums outline-none focus:border-primary focus:ring-2 focus:ring-focus/50" /></label>
          : <DateRangePicker value={{ from: v.from, to: v.to }} onChange={(r) => set({ from: r.from, to: r.to })} />}
        <FilterSelect label="Department" value={v.departmentId} onChange={(x) => set({ departmentId: x })} any="All departments" options={(depts.data ?? []).map((d) => ({ value: String(d.id), label: d.name }))} />
        <FilterSelect label="Class" value={v.classId} onChange={(x) => set({ classId: x })} any={tab === 'register' ? 'Pick a class' : 'All classes'} options={(classes.data?.items ?? []).filter((c) => !v.departmentId || String(c.departmentId) === v.departmentId).map((c) => ({ value: String(c.id), label: c.name }))} />
        {(tab === 'by-student' || tab === 'late' || tab === 'absent') && <SearchBox value={v.search} onChange={(s) => set({ search: s })} placeholder={`${labels.MEMBER.one} name or ID`} label="Search students" />}
        {tab === 'by-student' && <FilterSelect label="Status" value={v.status} onChange={(x) => set({ status: x })} any="Any record" options={[{ value: 'LATE', label: 'Has late' }, { value: 'ABSENT', label: 'Has absent' }, { value: 'LEAVE', label: 'Has leave' }]} />}
      </FilterBar>
      <div role="tabpanel" aria-label={title}>
        {tab === 'register'
          ? <RegisterTab classId={Number(v.classId)} month={v.month} grid={v.grid === '1'} onGrid={(g) => set({ grid: g ? '1' : '0' })} onExport={setExp} memberLabel={labels.MEMBER.one} />
          : <ReportBody key={tab} tab={tab as ReportType} q={q} onExport={setExp} onOpenStudent={setOpen} onOpenClass={(id) => { set({ classId: String(id) }); navigate({ pathname: '/reports/by-student', search: `?classId=${id}&from=${v.from}&to=${v.to}` }) }} empty={active} memberLabel={labels.MEMBER.one} onRange={(r) => set({ from: r.from, to: r.to })} onGo={(t) => navigate({ pathname: `/reports/${t}`, search: location.search })} />}
      </div>
      {open && <StudentReportDrawer student={open} onClose={() => setOpen(null)} />}
    </div>
  )
}

function ReportBody({ tab, q, onExport, onOpenStudent, onOpenClass, onRange, onGo, memberLabel }: { tab: ReportType; q: Parameters<typeof report>[1]; onExport: (e: { head: string[]; rows: (string | number)[][] } | null) => void; onOpenStudent: (s: { id: number; name: string; code?: string }) => void; onOpenClass: (id: number) => void; onRange: (r: Range) => void; onGo: (t: ReportType) => void; memberLabel: string; empty: boolean }) {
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
  if (loading && !data) return tab === 'overview'
    ? <div className="flex flex-col gap-4"><Skeleton className="h-40 rounded-card" /><Skeleton className="h-48 rounded-card" /><div className="grid gap-4 xl:grid-cols-2"><Skeleton className="h-72 rounded-card" /><Skeleton className="h-72 rounded-card" /></div></div>
    : <ReportLoading />
  const nothing = <section className="rounded-card border border-line bg-white shadow-card"><EmptyState icon="chart" title="Nothing to report for these filters" help="Try a wider date range or fewer filters." /></section>

  if (tab === 'overview' && data && 'cards' in data) {
    return <ReportOverview data={data} q={q} memberLabel={memberLabel} onOpenClass={onOpenClass} onRange={onRange} onGo={onGo} />
  }
  if (!Array.isArray(data) || data.length === 0) return nothing
  if (tab === 'by-class') return <ByClassReport rows={data as ByClassRow[]} onOpenClass={onOpenClass} empty={nothing} />
  if (tab === 'by-student') return <ByStudentReport rows={data as ByStudentRow[]} memberLabel={memberLabel} onOpenStudent={onOpenStudent} empty={nothing} />
  if (tab === 'late') return <LateReport rows={data as LateRow[]} memberLabel={memberLabel} empty={nothing} />
  if (tab === 'absent') return <AbsentReport rows={data as AbsentRow[]} memberLabel={memberLabel} onOpenStudent={onOpenStudent} empty={nothing} />
  return <LeaveReport rows={data as LeaveRow[]} memberLabel={memberLabel} empty={nothing} />
}

// Register: one class, one month. Reuses the grid built earlier (sticky name column, P / L / A / Lv squares, % and standing).
function RegisterTab({ classId, month, grid, onGrid, onExport, memberLabel }: { classId: number; month: string; grid: boolean; onGrid: (g: boolean) => void; onExport: (e: { head: string[]; rows: (string | number)[][] } | null) => void; memberLabel: string }) {
  const [search, setSearch] = useState('')
  const [shortOnly, setShortOnly] = useState(false)
  const { data, error, loading, reload } = useApi(() => (classId ? get<Register>(`/reports/register-v2?classId=${classId}&month=${month}`) : Promise.resolve(null)), [classId, month])
  const days = useMemo(() => (data ? sessionDayIndexes(data) : []), [data])
  const members = useMemo(() => (data?.members ?? []).filter((m) => (!shortOnly || m.short) && (!search || (m.name + (m.code ?? '')).toLowerCase().includes(search.toLowerCase()))), [data, search, shortOnly])
  useEffect(() => { onExport(data ? { head: ['Student', 'ID', ...days.map((i) => String(data.days[i]!.day)), 'Present', 'Late', 'Absent', 'Leave', 'Rate %'], rows: data.members.map((m) => [m.name, m.code ?? '', ...days.map((i) => m.cells[i]?.status?.[0] ?? ''), m.summary.present, m.summary.late, m.summary.absent, m.summary.leave, m.summary.percent ?? '']) } : null) }, [data, days]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!classId) return <section className="rounded-card border border-line bg-white shadow-card"><EmptyState icon="chart" title="Pick a class to see its register" help="Choose one in the Class filter above." /></section>
  if (error) return <ErrorCard title="Couldn't load the register" reason={error.message} onRetry={reload} />
  if (loading || !data) return <ReportLoading />
  const st = registerStats(data)
  const avg = st.average === null ? null : Math.round(st.average)
  return (
    <div className="flex flex-col gap-4">
      <ReportSummary label="Average attendance" value={avg === null ? '—' : `${avg}%`} badge={<TargetFlag rate={avg} />} note={`${data.group.name} · ${monthLabel(data.month)}`}
        stats={[
          { label: 'Class days', value: st.sessionDays, note: st.firstDay ? `${st.firstDay} to ${st.lastDay} ${monthLabel(data.month, 'short')}` : 'none yet' },
          { label: `${memberLabel}s`, value: data.members.length },
          { label: `Below ${data.shortBelow}%`, value: st.short, dot: 'bg-danger', note: 'Short' },
          { label: 'Perfect', value: st.perfect, dot: 'bg-present', note: 'never late or absent' },
        ]} />
      <TablePanel title={`${monthLabel(data.month)} register`} note={`${data.group.name} · ${plural(members.length, memberLabel.toLowerCase())} shown`} side={<div className="max-lg:hidden"><RegisterLegend /></div>}>
        <div className="mb-3 flex flex-wrap items-center gap-3 px-1">
          <SearchBox value={search} onChange={setSearch} placeholder="Search name or ID" label="Search the register" />
          <FilterToggle label="Short only" checked={shortOnly} onChange={setShortOnly} />
          <div role="group" aria-label="View" className="ml-auto inline-flex gap-1 rounded-panel bg-canvas p-1 md:hidden">{[['Summary', false], ['Grid', true]].map(([l, g]) => <button key={String(l)} type="button" aria-pressed={grid === g} onClick={() => onGrid(g as boolean)} className={`h-8 rounded-lg px-3 text-label font-semibold ${grid === g ? 'bg-primary text-white' : 'text-primary-deep'}`}>{l as string}</button>)}</div>
        </div>
        <div className="overflow-hidden rounded-panel border border-line bg-white">
          {days.length === 0 ? <EmptyState icon="calendar" title={`No sessions in ${monthLabel(data.month)} for this class`} help="Pick another month in the filter above." />
            : members.length === 0 ? <EmptyState icon="search" title="Nobody matches" help={shortOnly ? 'Nobody in this class is Short this month.' : 'Try another name or ID.'} />
            : <><div className={grid ? '' : 'max-md:hidden'}><RegisterGrid data={data} members={members} dayIndexes={days} memberLabel={memberLabel} /></div>{!grid && <div className="md:hidden"><RegisterSummary members={members} /></div>}</>}
        </div>
      </TablePanel>
    </div>
  )
}
