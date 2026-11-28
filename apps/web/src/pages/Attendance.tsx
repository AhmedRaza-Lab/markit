// "Attendance" menu item: members see their own month, teachers/admins see past sessions.
import { useAuth } from '../auth/AuthContext'
import MyAttendance from './MyAttendance'
import PastSessions from './PastSessions'

export default function Attendance() {
  const { user } = useAuth()
  return user?.role === 'MEMBER' ? <MyAttendance /> : <PastSessions />
}
