// "Leave requests" menu item: students apply (MyLeaves), admins review (LeaveReview).
// A teacher has both, as two tabs: review their students' requests, and ask for their own leave.
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { Tabs } from '../components/Tabs'
import LeaveReview from './LeaveReview'
import MyLeaves from './MyLeaves'

export default function Leave() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  if (user?.role === 'MEMBER') return <MyLeaves />
  if (user?.role !== 'MANAGER') return <LeaveReview />
  const tab = params.get('tab') === 'mine' ? 'mine' : 'review'
  return (
    <div className={`flex flex-col gap-5 ${tab === 'mine' ? 'mx-auto w-full max-w-[760px]' : 'max-w-4xl'}`}>
      <Tabs label="Leave" value={tab} onChange={(t) => setParams(t === 'mine' ? { tab: t } : {}, { replace: true })}
        items={[{ value: 'review', label: 'Review' }, { value: 'mine', label: 'My leave' }]} />
      {tab === 'mine' ? <MyLeaves /> : <LeaveReview />}
    </div>
  )
}
