// TEMPORARY page (design branch only): shows every shared component and its states at /ui-kit,
// so they can be compared with the Figma "Components" frame. Remove it before merging to main.
import { useState } from 'react'
import { Avatar } from '../components/Avatar'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { Modal } from '../components/Modal'
import { PageHeader } from '../components/PageHeader'
import { StatCard } from '../components/StatCard'
import { EmptyState, ErrorCard, TableSkeleton } from '../components/States'
import { StatusBadge, type AnyStatus } from '../components/StatusBadge'
import { Tabs } from '../components/Tabs'
import { useToast } from '../components/Toast'

const STATUSES: AnyStatus[] = ['PRESENT', 'LATE', 'ABSENT', 'LEAVE', 'NOT_YET', 'PENDING', 'APPROVED', 'REJECTED']
const PEOPLE = ['Ali Raza', 'Fatima Noor', 'Hassan Javed', 'Muhammad Umar', 'Sana Iqbal', 'Imran Shah']

export default function UiKit() {
  const toast = useToast()
  const [tab, setTab] = useState<'students' | 'teachers' | 'admins'>('students')
  const [pill, setPill] = useState<'pending' | 'approved' | 'rejected'>('pending')
  const [modal, setModal] = useState<'none' | 'save' | 'danger'>('none')

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="UI kit"
        subtitle={[
          'Shared components for the design polish. Temporary page on the design/ui-polish branch.',
          'Names and numbers below are layout samples from Figma, not real data.',
        ]}
        actions={<>
          <Button variant="secondary" block={false}>Print QR cards</Button>
          <Button block={false}>+ Add member</Button>
        </>}
      />

      <Card title="Buttons" subtitle="Primary, secondary, ghost, danger, success; loading; disabled">
        <div className="flex flex-wrap gap-3">
          <Button block={false}>Save changes</Button>
          <Button block={false} variant="secondary">Discard</Button>
          <Button block={false} variant="ghost">View all</Button>
          <Button block={false} variant="danger">End session</Button>
          <Button block={false} variant="success">Approve</Button>
          <Button block={false} loading>Saving…</Button>
          <Button block={false} disabled>Disabled</Button>
        </div>
      </Card>

      <Card title="Status badges" subtitle="Icon + word + border; colour is never the only signal">
        <div className="flex flex-wrap gap-3">
          {STATUSES.map((s) => <StatusBadge key={s} status={s} />)}
        </div>
      </Card>

      <Card title="Avatars" subtitle="Initials; the colour comes from the name">
        <div className="flex flex-wrap items-center gap-3">
          {PEOPLE.map((p) => <Avatar key={p} name={p} />)}
          <Avatar name="Ayesha Khan" size="lg" />
          <Avatar name="Ali Raza" size="xl" />
        </div>
      </Card>

      <div className="grid grid-cols-4 gap-6 max-lg:grid-cols-2">
        <StatCard lead icon="chart" label="Attendance rate" value="86%" hint="Target 75%" />
        <StatCard icon="users" tone="success" label="Present today" value="1,872" hint="+3.2% vs yesterday" hintTone="good" />
        <StatCard icon="clock" tone="warning" label="Late arrivals" value="64" hint="+12 vs yesterday" hintTone="bad" />
        <StatCard icon="alert" tone="danger" label="Absent today" value="404" hint="+3 on leave" />
      </div>

      <Card title="Tabs">
        <div className="flex flex-col gap-6">
          <Tabs label="Member type" value={tab} onChange={setTab}
            items={[{ value: 'students', label: 'Students', count: 2340 }, { value: 'teachers', label: 'Teachers', count: 86 }, { value: 'admins', label: 'Admins', count: 4 }]} />
          <Tabs label="Leave status" style="pill" value={pill} onChange={setPill}
            items={[{ value: 'pending', label: 'Pending', count: 4 }, { value: 'approved', label: 'Approved', count: 18 }, { value: 'rejected', label: 'Rejected', count: 2 }]} />
        </div>
      </Card>

      <div className="grid grid-cols-3 gap-6 max-lg:grid-cols-1">
        <Card title="Empty state">
          <EmptyState title="No students yet" help="Add one member, or upload many from Excel." action={<Button block={false}>+ Add member</Button>} />
        </Card>
        <Card title="Error state">
          <ErrorCard title="Couldn't load members" reason="The server didn't answer." onRetry={() => toast.info('Retrying…')} />
        </Card>
        <Card title="Loading state" subtitle="Appears after 300 ms">
          <TableSkeleton rows={4} />
        </Card>
      </div>

      <Card title="Toasts and dialogs">
        <div className="flex flex-wrap gap-3">
          <Button block={false} variant="secondary" onClick={() => toast.success('Member added')}>Success toast</Button>
          <Button block={false} variant="secondary" onClick={() => toast.error("Couldn't save. Your changes are still here.")}>Error toast</Button>
          <Button block={false} variant="secondary" onClick={() => toast.info('41 marked Present', { label: 'Undo', onClick: () => toast.info('Undone') })}>Toast with action</Button>
          <Button block={false} variant="secondary" onClick={() => setModal('save')}>Save confirmation</Button>
          <Button block={false} variant="secondary" onClick={() => setModal('danger')}>Danger confirmation</Button>
        </div>
      </Card>

      <Modal open={modal === 'save'} title="Save attendance for BSCS 5th – A?" confirmLabel="Save"
        onClose={() => setModal('none')} onConfirm={() => { setModal('none'); toast.success('Attendance saved') }}>
        41 Present, 2 Late, 2 Absent.
      </Modal>
      <Modal open={modal === 'danger'} danger title="End BSCS 5th – A?" confirmLabel="End session"
        onClose={() => setModal('none')} onConfirm={() => { setModal('none'); toast.success('Session ended') }}>
        13 students without a status will be marked Absent. Students with approved leave will be marked Leave.
      </Modal>
    </div>
  )
}
