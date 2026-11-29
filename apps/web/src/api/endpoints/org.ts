// Organization details: name, type and time zone (the timing defaults live under /timing).
import type { Org } from '../contracts'
import { get, patch } from '../client'

export const getOrg = () => get<Org>('/org')
export const updateOrg = (b: { name?: string; timezone?: string }) => patch<Org>('/org', b)
