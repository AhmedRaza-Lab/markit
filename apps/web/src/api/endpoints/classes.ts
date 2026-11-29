// Classes, departments, enrollments, schedules, class sessions and custom timings (D6, D7, D8).
import type { PersonRef, ClassGroup, ClassInput, Department, EnrollmentRow, Page, ScheduleSlot, Session, TimingFields } from '../contracts'
import { del, get, patch, post, put, qs } from '../client'

export type ClassQuery = { search?: string; departmentId?: number; teacherId?: number; status?: 'ACTIVE' | 'ARCHIVED' | 'ALL'; attention?: boolean; page?: number; pageSize?: number; sort?: string }
export const listClasses = (q: ClassQuery) => get<Page<ClassGroup>>(`/classes${qs(q)}`)
export const getClass = (id: number) => get<ClassGroup>(`/classes/${id}`)
export const createClass = (b: ClassInput) => post<ClassGroup>('/classes', b)
export const updateClass = (id: number, b: Partial<ClassInput> & { rules?: Record<string, unknown> }) => patch<ClassGroup>(`/classes/${id}`, b)
export const archiveClass = (id: number, archived = true) => post<ClassGroup>(`/classes/${id}/archive`, { archived })

export const listDepartments = () => get<Department[]>('/departments')
export const createDepartment = (name: string) => post<Department>('/departments', { name })
export const updateDepartment = (id: number, b: { name?: string; archived?: boolean }) => patch<Department>(`/departments/${id}`, b)

export const listEnrollments = (id: number) => get<EnrollmentRow[]>(`/classes/${id}/enrollments`)
export const changeEnrollments = (id: number, b: { add?: number[]; remove?: number[]; moveTo?: number; teachers?: number[] }) =>
  patch<{ ok: true; studentCount: number }>(`/classes/${id}/enrollments`, b)

export const getSchedule = (id: number) => get<ScheduleSlot[]>(`/classes/${id}/schedule`)
export const saveSchedule = (id: number, slots: ScheduleSlot[], force = false) => put<ScheduleSlot[]>(`/classes/${id}/schedule`, { slots, force })
export const classSessions = (id: number) => get<Session[]>(`/classes/${id}/sessions`)

export type CustomTiming = { student: { id: number; name: string; code?: string }; fields: TimingFields }
export const listCustomTimings = (id: number) => get<CustomTiming[]>(`/classes/${id}/custom-timings`)
export const saveCustomTiming = (id: number, userId: number, f: TimingFields) => put<{ ok: true }>(`/classes/${id}/custom-timings/${userId}`, f)
export const clearCustomTiming = (id: number, userId: number) => del<{ ok: true }>(`/classes/${id}/custom-timings/${userId}`)
export const listTeachers = () => get<PersonRef[]>('/teachers')
