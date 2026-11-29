// Paper copy of one session's records (a backup register): class, date, then one line per student.
import type { AttendanceRecord, Session } from '../api/contracts'
import { dateLong, timeOf } from './format'
import { esc, printHtml } from './print'

export function print(s: Session, rows: AttendanceRecord[]) {
  const body = `<h1>${esc(s.groupName)}</h1><p>${esc(dateLong(s.date))} · ${esc(timeOf(s.startsAt))}–${esc(timeOf(s.endsAt))}${s.room ? ` · ${esc(s.room)}` : ''}</p>
    <table><thead><tr><th>#</th><th>Student</th><th>ID</th><th>Status</th><th>Check-in</th><th>Late by</th><th>Signature</th></tr></thead><tbody>
    ${rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.student.name)}</td><td>${esc(r.student.code)}</td><td>${esc(r.status ?? '')}</td><td>${esc(r.checkInAt ? timeOf(r.checkInAt) : '')}</td><td>${r.lateByMin ? esc(r.lateByMin) + ' min' : ''}</td><td></td></tr>`).join('')}
    </tbody></table><p class="foot">Printed ${esc(new Date().toLocaleString())}</p>`
  printHtml(`${s.groupName} ${s.date}`, body)
}
