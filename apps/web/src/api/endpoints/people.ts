// Students (list, add, edit, bulk), cards (my QR, reissue, bulk print) and the student's own "today" and records.
import type { AttendanceRecord, MemberToday, MyQr, Page, Student, Teacher, TimingFields } from '../contracts'
import { get, patch, post, qs } from '../client'

export type StudentQuery = { search?: string; classId?: number; departmentId?: number; status?: 'ACTIVE' | 'INACTIVE'; card?: 'REISSUED'; customTiming?: boolean; below75?: boolean; sort?: string; page?: number; pageSize?: number }
export const pickStudents = (search: string) => get<{ id: number; name: string; code?: string }[]>(`/students/pick${qs({ search })}`)
export const listStudents = (q: StudentQuery) => get<Page<Student>>(`/students${qs(q)}`)
export type StudentInput = { name: string; code: string; email?: string; classIds: number[]; active?: boolean; custom?: TimingFields | null; password?: string }
export const createStudent = (b: StudentInput) => post<Student>('/students', b)
export const updateStudent = (id: number, b: Partial<StudentInput>) => patch<Student>(`/students/${id}`, b)
export const bulkStudents = (b: { ids: number[]; action: 'ACTIVATE' | 'DEACTIVATE' | 'ASSIGN' | 'UNASSIGN' | 'REISSUE'; classId?: number }) => post<{ changed: number }>('/students/bulk', b)

export const myQr = () => get<MyQr>('/me/qr')
export const myToday = () => get<MemberToday>('/me/today')
export type MyRecord = AttendanceRecord & { className: string; date: string }
export const myRecords = (from?: string, to?: string) => get<MyRecord[]>(`/me/records${qs({ from, to })}`)
export const reissueCard = (id: number) => post<{ version: number }>(`/members/${id}/credential/reissue`)
export type CardData = { id: number; name: string; code: string; orgName: string; svg: string; classes: string }
export const cardsFor = (ids: number[]) => get<CardData[]>(`/members/qr?ids=${ids.join(',')}`)
// Teachers page (admin)
export type TeacherInput = { name: string; email?: string; code?: string; classIds: number[]; active?: boolean; password?: string }
export const listTeacherAccounts = (q: { search?: string; status?: 'ACTIVE' | 'INACTIVE'; page?: number; pageSize?: number }) => get<Page<Teacher>>(`/teachers/list${qs(q)}`)
export const createTeacher = (b: TeacherInput) => post<Teacher>('/teachers', b)
export const updateTeacher = (id: number, b: Partial<TeacherInput>) => patch<Teacher>(`/teachers/${id}`, b)

export const studentRecords = (id: number, from?: string, to?: string) => get<MyRecord[]>(`/students/${id}/records${qs({ from, to })}`)
