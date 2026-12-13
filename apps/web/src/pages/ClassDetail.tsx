// One class (plan D7): Overview, Students, Teachers, Schedule, Timing, Custom timings, Rules, Sessions.
// The tab is in the URL (/classes/5/schedule), so a link opens the right tab. An admin edits everything; a teacher edits
// the classes they teach; anyone else gets a "not your class" message from the server.
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { archiveClass, getClass } from '../api/endpoints/classes'
import { useAuth } from '../auth/AuthContext'
import { useApi } from '../lib/useApi'
import { ClassDrawer } from '../components/classes/ClassDrawer'
import { CustomTimingsTab, OverviewTab, RulesTab, SessionsTab } from '../components/classes/MiscTabs'
import { ScheduleTab } from '../components/classes/ScheduleTab'
import { StudentsTab, TeachersTab } from '../components/classes/StudentsTab'
import { Button } from '../components/Button'
import { DemoDataChip } from '../components/DemoDataChip'
import { Icon } from '../components/Icon'
import { Modal } from '../components/Modal'
import { PageHeader } from '../components/PageHeader'
import { ErrorCard, Skeleton } from '../components/States'
import { Tabs } from '../components/Tabs'
import { TimingPanel } from '../components/timing/TimingPanel'
import { useToast } from '../components/Toast'

type Tab = 'overview' | 'students' | 'teachers' | 'schedule' | 'timing' | 'custom' | 'rules' | 'sessions'

export default function ClassDetail() {
  const { id, tab = 'overview' } = useParams()
  const classId = Number(id)
  const navigate = useNavigate()
  const toast = useToast()
  const { user } = useAuth()
  const { data: cls, error, reload } = useApi(() => getClass(classId), [classId])
  const [edit, setEdit] = useState(false)
  const [archiveOpen, setArchiveOpen] = useState(false)
  const admin = user?.role === 'ADMIN'

  if (error) return <div className="flex flex-col gap-4"><Link to="/classes" className="text-sm font-semibold text-primary-dark hover:underline">← Classes</Link><ErrorCard title="Couldn't open this class" reason={error.message} onRetry={reload} /></div>
  if (!cls) return <Skeleton className="h-96 rounded-card" />

  const mine = true // the server only sends a teacher the classes they may manage
  const items: { value: Tab; label: string; count?: number }[] = [
    { value: 'overview', label: 'Overview' }, { value: 'students', label: 'Students', count: cls.studentCount }, { value: 'teachers', label: 'Teachers', count: cls.teachers.length },
    { value: 'schedule', label: 'Schedule' }, { value: 'timing', label: 'Timing' }, { value: 'custom', label: 'Custom timings' }, { value: 'rules', label: 'Rules' }, { value: 'sessions', label: 'Sessions' },
  ]
  return (
    <div className="flex flex-col gap-5">
      <div><Link to="/classes" className="inline-flex items-center gap-1 text-sm font-semibold text-primary-dark hover:underline focus-visible:outline-3 focus-visible:outline-focus"><Icon name="chevronLeft" className="size-4" /> {admin ? 'Classes' : 'My classes'}</Link></div>
      <PageHeader title={cls.name} subtitle={[[cls.code, cls.departmentName, cls.room].filter(Boolean).join(' · '), cls.archived ? 'Archived' : '']}
        actions={<><DemoDataChip /><Button variant="secondary" block={false} onClick={() => setEdit(true)}>Edit</Button>
          {admin && <Button variant="secondary" block={false} onClick={() => (cls.archived ? archiveClass(cls.id, false).then(() => { toast.success('Class restored'); reload() }) : setArchiveOpen(true))}>{cls.archived ? 'Restore' : 'Archive'}</Button>}</>} />
      <Tabs label="Class sections" items={items} value={tab as Tab} onChange={(t) => navigate(`/classes/${cls.id}/${t}`, { replace: true })} />
      <div role="tabpanel" aria-label={tab}>
        {tab === 'overview' && <OverviewTab cls={cls} />}
        {tab === 'students' && <StudentsTab cls={cls} onChanged={reload} />}
        {tab === 'teachers' && <TeachersTab cls={cls} onChanged={reload} />}
        {tab === 'schedule' && <ScheduleTab groupId={cls.id} readOnly={!mine} room={cls.room} />}
        {tab === 'timing' && <div className="max-w-4xl rounded-card border border-line bg-white shadow-card p-6 max-md:p-4"><TimingPanel scope="GROUP" scopeId={cls.id} title={`Timing for ${cls.name}`} /></div>}
        {tab === 'custom' && <CustomTimingsTab cls={cls} readOnly={!mine} />}
        {tab === 'rules' && <RulesTab key={JSON.stringify(cls.rules)} cls={cls} readOnly={!mine} onChanged={reload} />}
        {tab === 'sessions' && <SessionsTab cls={cls} />}
      </div>
      {edit && <ClassDrawer cls={cls} onClose={() => setEdit(false)} onSaved={() => { setEdit(false); reload() }} />}
      <Modal open={archiveOpen} danger title={`Archive ${cls.name}?`} confirmLabel="Archive"
        onConfirm={() => archiveClass(cls.id).then(() => { toast.success('Class archived'); navigate('/classes') }).catch((e) => toast.error(e.message))} onClose={() => setArchiveOpen(false)}>
        History is kept. New sessions can’t start for an archived class. You can restore it from the Classes page.
      </Modal>
    </div>
  )
}
