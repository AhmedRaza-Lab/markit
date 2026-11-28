// The "Check-in" menu item. Teachers/admins get the live-session page, members get the scan page.
import { useAuth } from '../auth/AuthContext'
import ScanCheckIn from './ScanCheckIn'
import TeacherCheckIn from './TeacherCheckIn'

export default function CheckIn() {
  const { user } = useAuth()
  return user?.role === 'MEMBER' ? <ScanCheckIn /> : <TeacherCheckIn />
}
