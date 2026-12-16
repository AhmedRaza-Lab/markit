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

  // overview and by-class: the database counts, so only small grouped tables come back
  if (sessionIds.length === 0) return type === "overview" ? { cards: { avgRate: null, sessions: 0, present: 0, late: 0, absent: 0, leave: 0 }, byClass: [], byWeek: [] } : [];
  const only = f.studentId ? Prisma.sql`AND a.userId = ${f.studentId}` : Prisma.empty;
  const groups = await prisma.group.findMany({ where: { id: { in: [...new Set(sessions.map((s) => s.groupId))] } }, include: { department: true } });

  if (type === "overview") {
    // per (class, week, status): a few thousand lines at most, whatever the number of students
    const grouped = await prisma.$queryRaw<{ groupId: number; weekDate: Date; status: AttendanceStatus; n: bigint }[]>(Prisma.sql`
      SELECT s.groupId, DATE_SUB(s.date, INTERVAL WEEKDAY(s.date) DAY) AS weekDate, a.status, COUNT(*) AS n
      FROM Attendance a JOIN Session s ON s.id = a.sessionId
      WHERE a.sessionId IN (${Prisma.join(sessionIds)}) ${only}
      GROUP BY s.groupId, weekDate, a.status`);
    const lines = grouped.map((g) => ({ ...g, n: Number(g.n) }));
    const byClass = totals(lines, (i) => lines[i].groupId);
    const all = totals(lines, () => 0).get(0) ?? empty();
    const weeks = totals(lines, (i) => dateStr(lines[i].weekDate));
    return {
      cards: { avgRate: rate(all), sessions: sessions.length, present: all.present, late: all.late, absent: all.absent, leave: all.leave },
      byClass: groups
        .map((g) => ({ classId: g.id, name: g.name, rate: rate(byClass.get(g.id) ?? empty()) }))
        .sort((a, b) => (a.rate ?? 101) - (b.rate ?? 101)),
      byWeek: [...weeks.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([week, c]) => ({ label: `Week of ${week.slice(8)}/${week.slice(5, 7)}`, rate: rate(c) })),
    };
  }

  // by-class: per (class, student, status), so "below the minimum" can be counted per student
  const grouped = await prisma.$queryRaw<{ groupId: number; userId: number; status: AttendanceStatus; n: bigint }[]>(Prisma.sql`
    SELECT s.groupId, a.userId, a.status, COUNT(*) AS n
    FROM Attendance a JOIN Session s ON s.id = a.sessionId
    WHERE a.sessionId IN (${Prisma.join(sessionIds)}) ${only}
    GROUP BY s.groupId, a.userId, a.status`);
  const linesByClass = new Map<number, { groupId: number; userId: number; status: AttendanceStatus; n: number }[]>();
  for (const g of grouped) {
    const list = linesByClass.get(g.groupId) ?? [];
    list.push({ ...g, n: Number(g.n) });
    linesByClass.set(g.groupId, list);
  }
  const sessionsPerClass = new Map<number, number>();
  for (const s of sessions) sessionsPerClass.set(s.groupId, (sessionsPerClass.get(s.groupId) ?? 0) + 1);

  return groups
    .map((g) => {
      const mine = linesByClass.get(g.id) ?? [];
      const students = totals(mine, (i) => mine[i].userId);
      const c = totals(mine, () => 0).get(0) ?? empty();
      const minPct = rulesOf(g).minPct;
      return {
        classId: g.id,
        name: g.name,
        department: g.department?.name,
        sessions: sessionsPerClass.get(g.id) ?? 0,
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
  const avgLate = new Map(lines.filter((l) => l.status === "LATE").map((l) => [l.userId, l._avg.lateByMin]));
  const people = await prisma.user.findMany({ where: { id: { in: [...counts.keys()] } }, select: { id: true, name: true, code: true } });
  return people
    .map((u) => {
      const c = counts.get(u.id)!;
      const avg = avgLate.get(u.id);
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
  const absent = await prisma.attendance.findMany({ where: { ...where, status: "ABSENT" }, select: { userId: true }, distinct: ["userId"] });
  const userIds = absent.map((a) => a.userId);
  if (userIds.length === 0) return [];
  // only the columns the report needs; people and classes are loaded once, not once per row
  const [rows, people] = await Promise.all([
    prisma.attendance.findMany({
      where: { ...where, userId: { in: userIds } },
      select: { userId: true, status: true, session: { select: { date: true, groupId: true } } },
      orderBy: { session: { startsAt: "asc" } },
    }),
    prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, name: true, code: true } }),
  ]);
  const byUser = new Map<number, typeof rows>();
  for (const r of rows) {
    const list = byUser.get(r.userId) ?? [];
    list.push(r);
    byUser.set(r.userId, list);
  }
  const groupNames = new Map(
    (await prisma.group.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.session.groupId))] } }, select: { id: true, name: true } })).map((g) => [g.id, g.name]),
  );
  const personById = new Map(people.map((p) => [p.id, p]));
  return userIds
    .map((userId) => {
      const mine = byUser.get(userId) ?? [];
      const missed = mine.filter((r) => r.status === "ABSENT");
      let best = 0;
      let run = 0;
      for (const r of mine) {
        run = r.status === "ABSENT" ? run + 1 : 0;
        best = Math.max(best, run);
      }
      return { student: ref(personById.get(userId)!), className: groupNames.get(missed[0].session.groupId) ?? "", dates: missed.map((r) => dateStr(r.session.date)), consecutive: best };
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
    select: { userId: true, user: { select: { id: true, name: true, code: true } }, session: { select: { date: true } } },
    orderBy: { session: { date: "asc" } },
  });
  const markedBy = new Map<number, typeof marked>();
  for (const m of marked) {
    const list = markedBy.get(m.userId) ?? [];
    list.push(m);
    markedBy.set(m.userId, list);
  }
  const extra = [...markedBy.keys()].map((userId) => {
    const mine = markedBy.get(userId)!;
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

