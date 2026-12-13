// Empty page used for menu items that are not built yet. Each one gets a real page in a later roadmap step.
export default function Placeholder({ title }: { title: string }) {
  return (
    <div>
      <h1 className="text-title font-display font-semibold tracking-[-0.02em]">{title}</h1>
      <p className="mt-2 text-sm text-muted">Coming soon.</p>
    </div>
  )
}
