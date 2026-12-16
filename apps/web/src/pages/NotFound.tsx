// Shown for any address that doesn't exist (spec S21). Logged-in users see it inside the normal layout.
import { Link } from 'react-router-dom'
import { buttonClass } from '../components/Button'
import { Card } from '../components/Card'
import { EmptyState } from '../components/States'

export default function NotFound() {
  return (
    <Card className="max-w-xl">
      <EmptyState icon="alert" title="This page doesn't exist"
        help="The address may be mistyped, or the page has moved."
        action={<Link to="/" className={buttonClass('primary')}>Go to dashboard</Link>} />
    </Card>
  )
}
