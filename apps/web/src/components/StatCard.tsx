// One number card on the dashboard (white box, label on top, big number).
export function StatCard({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-line bg-white p-5">
      <span className="text-[13px] font-medium text-muted">{label}</span>
      <span className="text-3xl font-bold">{value}</span>
      {hint && <span className="text-xs text-faint">{hint}</span>}
    </div>
  )
}
