// The "Dashboard" menu item. Staff get the dashboard, a student gets their own home (My QR, today, history).
import { useAuth } from '../auth/AuthContext'
import { MemberHome } from '../components/member/MemberHome'
import { PageHeader } from '../components/PageHeader'
import StaffDashboard from './StaffDashboard'

const greeting = (name: string) => {
  const h = new Date().getHours()
  return `${h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'}, ${name.split(' ')[0]}`
}

export default function Home() {
  const { user } = useAuth()
  if (!user) return null
  if (user.role !== 'MEMBER') return <StaffDashboard />
  return (
    <div className="flex flex-col gap-2">
      <PageHeader title={greeting(user.name)} subtitle={[new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })]} />
      <MemberHome />
    </div>
  )
}
