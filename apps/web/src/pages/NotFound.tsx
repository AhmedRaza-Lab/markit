// Shown for any address that doesn't exist (spec S21). Logged-in users see it inside the normal layout.
import { Link } from 'react-router-dom'
import { Card } from '../components/Card'
import { EmptyState } from '../components/States'

export default function NotFound() {
  return (
    <Card className="max-w-xl">
      <EmptyState icon="alert" title="This page doesn't exist"
        help="The address may be mistyped, or the page has moved."
        action={<Link to="/" className="inline-flex h-10 items-center rounded-control bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-dark">Go to dashboard</Link>} />
    </Card>
  )
}
