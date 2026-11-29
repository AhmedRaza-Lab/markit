// Today's sessions, starting / ending / cancelling, scanning, and attendance records with corrections.
import type { AttendanceRecord, CorrectInput, Page, ScanRequest, ScanResponse, Session, StartSessionInput, Status } from '../contracts'
import { get, post, qs } from '../client'

export const todaySessions = () => get<Session[]>('/sessions/today')
export const getSession = (id: number) => get<Session>(`/sessions/${id}`)
export const startSession = (b: StartSessionInput & { sessionId?: number }) => post<Session>('/sessions', b)
export const endSession = (id: number) => post<Session>(`/sessions/${id}/end`)
export const cancelSession = (id: number, reason: string) => post<Session>(`/sessions/${id}/cancel`, { reason })
export const scan = (b: ScanRequest) => post<ScanResponse>('/scans', b)
export const kioskUndo = (scanEventId: number, undoToken: string, deviceKey: string) => post<{ ok: true }>('/kiosk/undo', { scanEventId, undoToken, deviceKey })

export type SessionQuery = { from?: string; to?: string; departmentId?: number; classId?: number; teacherId?: number; status?: string; page?: number; pageSize?: number }
export const listSessions = (q: SessionQuery) => get<Page<Session>>(`/attendance/sessions${qs(q)}`)
export const sessionRecords = (sessionId: number) => get<AttendanceRecord[]>(`/attendance/records${qs({ sessionId })}`)
export const correctRecord = (id: number, b: CorrectInput & { sessionId: number; userId: number }) => post<AttendanceRecord>(`/attendance/records/${id}/correct`, b)
export const bulkCorrect = (items: { sessionId: number; userId: number }[], status: Status, reason: string) =>
  post<{ changed: number }>('/attendance/records/bulk-correct', { items, status, reason })
