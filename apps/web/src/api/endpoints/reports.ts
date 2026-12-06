// Reports (v2 types), the dashboard, devices and the audit log.
import type { AuditEntry, DashboardTrend, DashboardV2, Device, Page, ReportFilters, ReportMap, ReportType } from '../contracts'
import { get, post, qs } from '../client'

export type ReportQuery = Partial<ReportFilters> & { search?: string }
export const report = <T extends ReportType>(type: T, q: ReportQuery) => get<ReportMap[T]>(`/reports/v2/${type}${qs(q)}`)
export const dashboard = () => get<DashboardV2>('/dashboard/v2')

export const listDevices = () => get<Device[]>('/devices')
export const lookupDevice = (key: string) => get<Device>(`/devices/lookup${qs({ key })}`)
export const createDevice = (b: { name: string; kind: Device['kind']; place?: string; boundGroupId?: number }) => post<{ device: Device; key: string }>('/devices', b)
export const revokeDevice = (id: number) => post<Device>(`/devices/${id}/revoke`)

export type AuditQuery = { from?: string; to?: string; actor?: string; action?: string; page?: number; pageSize?: number }
export const auditLog = (q: AuditQuery) => get<Page<AuditEntry>>(`/audit-log${qs(q)}`)
export const dashboardTrend = (days: 7 | 30) => get<DashboardTrend>(`/dashboard/trend?days=${days}`)
