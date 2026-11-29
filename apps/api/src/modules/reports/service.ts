// The report tabs (overview, by class, by student, late, absent, leave). Only ENDED sessions count.
// The database does the counting (GROUP BY) so large classes stay fast.
import { Prisma, type AttendanceStatus, type Session } from "@prisma/client";
import { dateStr, dbDate } from "../../lib/localTime.js";
import { prisma } from "../../lib/prisma.js";
import { rate, type StatusCount } from "../../lib/rate.js";
import { ref } from "../../lib/sessionView.js";
import { rulesOf } from "../classes/service.js";

export type Filters = {
  orgId: number;
  groupIds: number[];
  from: string;
  to: string;
  studentId?: number;
  status?: AttendanceStatus;
  search?: string;
};
export type ReportType = "overview" | "by-class" | "by-student" | "late" | "absent" | "leave";


const empty = (): StatusCount => ({ present: 0, late: 0, absent: 0, leave: 0 });
const KEY = { PRESENT: "present", LATE: "late", ABSENT: "absent", LEAVE: "leave" } as const;

// Totals per group of lines
function totals<K>(lines: { status: AttendanceStatus; n: number }[], keyOf: (i: number) => K) {
  const map = new Map<K, StatusCount>();
  lines.forEach((l, i) => {
    const c = map.get(keyOf(i)) ?? empty();
    c[KEY[l.status]] += l.n;
    map.set(keyOf(i), c);
  });
  return map;
}

export async function report(type: ReportType, f: Filters) {
  const sessions = await prisma.session.findMany({
    where: { orgId: f.orgId, groupId: { in: f.groupIds }, status: "ENDED", date: { gte: dbDate(f.from), lte: dbDate(f.to) } },
  });
  const sessionById = new Map(sessions.map((s) => [s.id, s]));
  const sessionIds = sessions.map((s) => s.id);
  const where: Prisma.AttendanceWhereInput = {
    sessionId: { in: sessionIds },
    userId: f.studentId,
    user: f.search ? { OR: [{ name: { contains: f.search } }, { code: { contains: f.search } }] } : undefined,
  };

  if (type === "leave") return leaveReport(f, where);
  if (type === "late") return lateReport(where, sessionById);
  if (type === "absent") return absentReport(where);
  if (type === "by-student") return byStudent(where, f.status);

  // overview and by-class count per (class, student, status), grouped by the database
  const grouped = sessionIds.length
    ? await prisma.$queryRaw<{ groupId: number; weekDate: Date; userId: number; status: AttendanceStatus; n: bigint }[]>(Prisma.sql`
        SELECT s.groupId, DATE_SUB(s.date, INTERVAL WEEKDAY(s.date) DAY) AS weekDate, a.userId, a.status, COUNT(*) AS n
        FROM Attendance a JOIN Session s ON s.id = a.sessionId
        WHERE a.sessionId IN (${Prisma.join(sessionIds)}) ${f.studentId ? Prisma.sql`AND a.userId = ${f.studentId}` : Prisma.empty}
        GROUP BY s.groupId, weekDate, a.userId, a.status`)
    : [];
  const lines = grouped.map((g) => ({ ...g, n: Number(g.n) }));
  const groups = await prisma.group.findMany({ where: { id: { in: [...new Set(sessions.map((s) => s.groupId))] } }, include: { department: true } });
  const byClass = totals(lines, (i) => lines[i].groupId);

  if (type === "overview") {
    const all = totals(lines, () => 0).get(0) ?? empty();
    const weeks = totals(lines, (i) => dateStr(lines[i].weekDate));
    return {
      cards: { avgRate: rate(all), sessions: sessions.length, late: all.late, absent: all.absent, leave: all.leave },
      byClass: groups
        .map((g) => ({ classId: g.id, name: g.name, rate: rate(byClass.get(g.id) ?? empty()) }))
        .sort((a, b) => (a.rate ?? 101) - (b.rate ?? 101)),
      byWeek: [...weeks.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([week, c]) => ({ label: `Week of ${week.slice(8)}/${week.slice(5, 7)}`, rate: rate(c) })),
    };
  }

  return groups
    .map((g) => {
      const mine = lines.filter((l) => l.groupId === g.id);
      const students = totals(mine, (i) => mine[i].userId);
      const c = byClass.get(g.id) ?? empty();
      const minPct = rulesOf(g).minPct;
      return {
        classId: g.id,
        name: g.name,
        department: g.department?.name,
        sessions: sessions.filter((s) => s.groupId === g.id).length,
        rate: rate(c),
        late: c.late,
        absent: c.absent,
        below75: [...students.values()].filter((s) => (rate(s) ?? 100) < minPct).length,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

async function byStudent(where: Prisma.AttendanceWhereInput, status?: AttendanceStatus) {
  const grouped = await prisma.attendance.groupBy({ by: ["userId", "status"], where, _count: { _all: true }, _avg: { lateByMin: true } });
  const lines = grouped.map((g) => ({ ...g, n: g._count._all }));
  const counts = totals(lines, (i) => lines[i].userId);
  const people = await prisma.user.findMany({ where: { id: { in: [...counts.keys()] } } });
  return people
    .map((u) => {
      const c = counts.get(u.id)!;
      const avg = lines.find((l) => l.userId === u.id && l.status === "LATE")?._avg.lateByMin;
      return { studentId: u.id, name: u.name, code: u.code ?? undefined, ...c, rate: rate(c), avgLateMin: c.late ? Math.round(avg ?? 0) : null };
    })
    .filter((r) => !status || r[KEY[status]] > 0)
    .sort((a, b) => (a.rate ?? 101) - (b.rate ?? 101));
}

async function lateReport(where: Prisma.AttendanceWhereInput, sessions: Map<number, Session>) {
  const rows = await prisma.attendance.findMany({
    where: { ...where, status: "LATE" },
    include: { user: true, session: { include: { group: true } } },
    orderBy: [{ lateByMin: "desc" }, { id: "desc" }],
    take: 300,
  });
  return rows.map((r) => ({
    recordId: r.id,
    student: ref(r.user),
    className: r.session.group.name,
    date: dateStr(sessions.get(r.sessionId)!.date),
    checkInAt: (r.checkedInAt ?? r.session.startsAt).toISOString(),
    lateByMin: r.lateByMin ?? 0,
  }));
}

// "consecutive" = the longest run of this student's sessions that were all missed
async function absentReport(where: Prisma.AttendanceWhereInput) {
  const absent = await prisma.attendance.findMany({ where: { ...where, status: "ABSENT" }, select: { userId: true } });
  const userIds = [...new Set(absent.map((a) => a.userId))];
  const rows = await prisma.attendance.findMany({
    where: { ...where, userId: { in: userIds } },
    include: { user: true, session: { include: { group: true } } },
    orderBy: { session: { startsAt: "asc" } },
  });
  return userIds
    .map((userId) => {
      const mine = rows.filter((r) => r.userId === userId);
      const missed = mine.filter((r) => r.status === "ABSENT");
      let best = 0;
      let run = 0;
      for (const r of mine) {
        run = r.status === "ABSENT" ? run + 1 : 0;
        best = Math.max(best, run);
      }
      return { student: ref(missed[0].user), className: missed[0].session.group.name, dates: missed.map((r) => dateStr(r.session.date)), consecutive: best };
    })
    .sort((a, b) => b.consecutive - a.consecutive || b.dates.length - a.dates.length);
}

async function leaveReport(f: Filters, where: Prisma.AttendanceWhereInput) {
  const requests = await prisma.leaveRequest.findMany({
    where: {
      fromDate: { lte: dbDate(f.to) },
      toDate: { gte: dbDate(f.from) },
      userId: f.studentId,
      user: {
        orgId: f.orgId,
        role: "MEMBER",
        enrollments: { some: { groupId: { in: f.groupIds }, role: "MEMBER", active: true } },
        ...(f.search ? { OR: [{ name: { contains: f.search } }, { code: { contains: f.search } }] } : {}),
      },
    },
    include: { user: true },
    orderBy: { fromDate: "desc" },
  });
  const label = (s: string) => s[0] + s.slice(1).toLowerCase();
  const rows = requests.map((l) => ({ student: ref(l.user), type: label(l.type), from: dateStr(l.fromDate), to: dateStr(l.toDate), status: l.status }));
  // days a teacher marked as Leave without a request
  const marked = await prisma.attendance.findMany({
    where: { ...where, status: "LEAVE", userId: { notIn: rows.map((r) => r.student.id) } },
    include: { user: true, session: true },
    orderBy: { session: { date: "asc" } },
  });
  const extra = [...new Set(marked.map((m) => m.userId))].map((userId) => {
    const mine = marked.filter((m) => m.userId === userId);
    return {
      student: ref(mine[0].user),
      type: "Casual",
      from: dateStr(mine[0].session.date),
      to: dateStr(mine[mine.length - 1].session.date),
      status: "APPROVED" as const,
    };
  });
  return [...rows, ...extra];
}

