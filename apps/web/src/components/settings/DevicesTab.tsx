// Settings → Devices (plan D13): kiosks, fixed scanners and staff phones. Each has its OWN key (the shared KIOSK_KEY is retired).
// The key is shown ONCE after registering; after that only a name, place and "last seen" remain. Revoking stops a device at once.
import { useState } from 'react'
import type { Device } from '../../api/contracts'
import { createDevice, listDevices, revokeDevice } from '../../api/endpoints/reports'
import { ApiError } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { Button } from '../Button'
import { SelectField, TextField } from '../form'
import { Icon } from '../Icon'
import { Modal } from '../Modal'
import { EmptyState, ErrorCard, Skeleton } from '../States'
import { useToast } from '../Toast'
import { useFocusTrap } from '../useFocusTrap'

const KIND: Record<Device['kind'], string> = { KIOSK: 'Kiosk', FIXED_SCANNER: 'Fixed scanner', STAFF_PHONE: 'Staff phone' }
const ago = (iso?: string) => {
  if (!iso) return 'Never'
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  return m < 1 ? 'Just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`
}

export function DevicesTab() {
  const toast = useToast()
  const { data, error, reload } = useApi(listDevices, [])
  const [adding, setAdding] = useState(false)
  const [revoke, setRevoke] = useState<Device | null>(null)
  const [shown, setShown] = useState<{ name: string; deviceKey: string } | null>(null)

  async function doRevoke() {
    if (!revoke) return
    try { await revokeDevice(revoke.id); toast.success(`${revoke.name} revoked`); setRevoke(null); reload() } catch (e) { toast.error((e as Error).message) }
  }
  if (error) return <ErrorCard title="Couldn't load devices" reason={error.message} onRetry={reload} />
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-sm text-muted">Register every kiosk or scanner. Each one gets its own key, so you can stop one without touching the others.</p>
        <Button block={false} onClick={() => setAdding(true)}><Icon name="plus" className="size-4" /> Register device</Button>
      </div>
      {!data ? <Skeleton className="h-40 rounded-card" /> : data.length === 0 ? <EmptyState title="No devices yet" help="The kiosk needs one. Register it, then paste its key on the kiosk screen." action={<Button block={false} onClick={() => setAdding(true)}>Register device</Button>} /> : (
        <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-white shadow-card">
          {data.map((d) => (
            <li key={d.id} className={`flex flex-wrap items-center gap-3 px-4 py-3.5 ${d.revoked ? 'bg-surface-muted/60' : ''}`}>
              <span className={`size-2.5 shrink-0 rounded-full ${d.revoked ? 'bg-faint' : d.online ? 'bg-primary' : 'bg-warning'}`} aria-hidden />
              <div className="min-w-0 flex-1"><p className={`truncate text-sm font-semibold ${d.revoked ? 'text-muted line-through' : ''}`}>{d.name}</p>
                <p className="text-xs text-muted">{KIND[d.kind]}{d.place ? ` · ${d.place}` : ''}</p></div>
              <p className="text-label tabular-nums text-muted">{d.revoked ? 'Revoked' : d.online ? 'Online' : 'Offline'} · seen {ago(d.lastSeenAt)}</p>
              {!d.revoked && <Button variant="secondary" block={false} onClick={() => setRevoke(d)}>Revoke</Button>}
            </li>
          ))}
        </ul>
      )}
      {adding && <AddDevice onClose={() => setAdding(false)} onCreated={(name, key) => { setAdding(false); setShown({ name, deviceKey: key }); reload() }} />}
      {shown && <KeyOnce {...shown} onClose={() => setShown(null)} />}
      <Modal open={!!revoke} danger title={`Revoke ${revoke?.name}?`} confirmLabel="Revoke" onConfirm={doRevoke} onClose={() => setRevoke(null)}>The device stops working until you register a new one. Its past scans are kept.</Modal>
    </div>
  )
}

function Shell({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const { ref, onKeyDown } = useFocusTrap<HTMLDivElement>(onClose)
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" onClick={onClose}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} onKeyDown={onKeyDown} onClick={(e) => e.stopPropagation()} className="flex w-full max-w-[440px] flex-col gap-4 rounded-card border border-line bg-white shadow-card p-6 shadow-[var(--shadow-overlay)] max-md:p-4">
        <h2 className="text-xl font-bold tracking-[-0.01em]">{title}</h2>{children}
      </div>
    </div>
  )
}

function AddDevice({ onClose, onCreated }: { onClose: () => void; onCreated: (name: string, key: string) => void }) {
  const [f, setF] = useState({ name: '', kind: 'KIOSK' as Device['kind'], place: '' })
  const [err, setErr] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  async function go() {
    setBusy(true)
    try { const r = await createDevice({ name: f.name, kind: f.kind, place: f.place || undefined }); onCreated(r.device.name, r.key) }
    catch (e) { if (e instanceof ApiError) setErr(e.fields); else throw e } finally { setBusy(false) }
  }
  return (
    <Shell title="Register a device" onClose={onClose}>
      <TextField label="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} error={err.name} placeholder="e.g. Main gate kiosk" />
      <SelectField label="Kind" value={f.kind} onChange={(v) => setF({ ...f, kind: v as Device['kind'] })} options={Object.entries(KIND).map(([value, label]) => ({ value, label }))} />
      <TextField label="Place (optional)" value={f.place} onChange={(e) => setF({ ...f, place: e.target.value })} placeholder="e.g. Main gate" />
      <div className="flex justify-end gap-3"><Button variant="secondary" block={false} onClick={onClose}>Cancel</Button><Button block={false} loading={busy} onClick={go}>Register</Button></div>
    </Shell>
  )
}

// The device key, shown once. After closing this it cannot be read again (only revoked and replaced).
function KeyOnce({ name, deviceKey, onClose }: { name: string; deviceKey: string; onClose: () => void }) {
  const toast = useToast()
  return (
    <Shell title={`Key for ${name}`} onClose={onClose}>
      <p className="rounded-panel bg-warning-subtle p-3 text-label text-warning">Copy this key now. You can’t see it again. Paste it on the kiosk screen when it asks for a device key.</p>
      <code className="block rounded-panel border border-line bg-surface-muted p-3 text-sm break-all select-all">{deviceKey}</code>
      <div className="flex justify-end gap-3">
        <Button variant="secondary" block={false} onClick={() => navigator.clipboard.writeText(deviceKey).then(() => toast.success('Key copied')).catch(() => toast.error('Copy failed. Select the key and copy it.'))}>Copy key</Button>
        <Button block={false} onClick={onClose}>Done</Button>
      </div>
    </Shell>
  )
}
