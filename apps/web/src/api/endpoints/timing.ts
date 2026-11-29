// Timing: the policy saved at one level, and the effective value (with its source) for a class / session / person.
import type { EffectiveTiming, Source, TimingFields, TimingPolicy } from '../contracts'
import { get, put, qs } from '../client'

export const getPolicy = (scopeType: Source, scopeId: number) => get<TimingPolicy>(`/timing/policies/${scopeType}/${scopeId}`)
export const savePolicy = (scopeType: Source, scopeId: number, fields: TimingFields) => put<TimingPolicy>(`/timing/policies/${scopeType}/${scopeId}`, fields)
export const getEffective = (q: { groupId: number; sessionId?: number; userId?: number; exclude?: string }) => get<EffectiveTiming>(`/timing/effective${qs(q)}`)
export const getInherited = (scopeType: Source, scopeId: number) => get<EffectiveTiming>(`/timing/inherited/${scopeType}/${scopeId}`)
