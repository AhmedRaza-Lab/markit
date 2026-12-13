// Empty page used for menu items that are not built yet. Each one gets a real page in a later roadmap step.
import { PageHeader } from '../components/PageHeader'

export default function Placeholder({ title }: { title: string }) {
  return <PageHeader title={title} subtitle={['Coming soon.']} />
}
