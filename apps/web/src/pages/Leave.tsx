// "Leave requests" menu item: members apply, teachers/admins review.
import { useAuth } from '../auth/AuthContext'
import LeaveReview from './LeaveReview'
import MyLeaves from './MyLeaves'

export default function Leave() {
  const { user } = useAuth()
  return user?.role === 'MEMBER' ? <MyLeaves /> : <LeaveReview />
}
