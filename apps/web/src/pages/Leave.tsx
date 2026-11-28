// "Leave requests" menu item: members apply (MyLeaves), teachers/admins review (LeaveReview).
// A teacher's own "My leave" tab (spec S17) waits for the API: POST /leaves only accepts MEMBER today.
import { useAuth } from '../auth/AuthContext'
import LeaveReview from './LeaveReview'
import MyLeaves from './MyLeaves'

export default function Leave() {
  const { user } = useAuth()
  return user?.role === 'MEMBER' ? <MyLeaves /> : <LeaveReview />
}
