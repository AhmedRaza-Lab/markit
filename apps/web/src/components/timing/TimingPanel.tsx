// Loads one level's saved timing and what it inherits, shows the TimingEditor, and saves. Used by Settings
// (organization, department) and Class detail (class). The server writes an audit entry for each change.
import { useState } from 'react'
import type { Source, TimingFields, TimingKey } from '../../api/contracts'
import { getInherited, getPolicy, savePolicy } from '../../api/endpoints/timing'
import { ApiError } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { ErrorCard, Skeleton } from '../States'
import { useToast } from '../Toast'
import { TimingEditor } from './TimingEditor'

export function TimingPanel({ scope, scopeId, title, readOnly, keys }: { scope: Source; scopeId: number; title?: string; readOnly?: boolean; keys?: TimingKey[] }) {
  const toast = useToast()
  const own = useApi(() => getPolicy(scope, scopeId), [scope, scopeId])
  const up = useApi(() => getInherited(scope, scopeId), [scope, scopeId])
  const [serverErrors, setErrors] = useState<Partial<Record<TimingKey, string>>>({})

  if (own.error || up.error) return <ErrorCard title="Couldn't load the timing" reason={(own.error ?? up.error)!.message} onRetry={() => { own.reload(); up.reload() }} />
  if (!own.data) return <Skeleton className="h-64 rounded-panel" />

  async function save(fields: TimingFields) {
    try {
      await savePolicy(scope, scopeId, fields)
      setErrors({})
      toast.success('Timing saved')
      own.reload(); up.reload()
    } catch (e) {
      if (e instanceof ApiError) { setErrors(e.fields as Partial<Record<TimingKey, string>>); toast.error(e.message) } else throw e
    }
  }
  // key = saved values, so the editor resets its draft after a save
  return <TimingEditor key={JSON.stringify(own.data.fields)} scope={scope} title={title} own={own.data.fields} inherited={up.data} readOnly={readOnly} keys={keys} serverErrors={serverErrors} onSave={save} />
}
