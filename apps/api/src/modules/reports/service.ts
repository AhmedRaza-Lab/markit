// Monthly register: every member of a class x every day of the month.
// A cell is the person's result for that day (PRESENT / LATE / ABSENT / LEAVE), or null = no session that day.
// `off` = that day is not a working day for this person (their own timing, ADR-006).
import ExcelJS from "exceljs";
import type { AttendanceStatus, Role } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../lib/errors.js";
import { dateKey, dayStatus, groupWhere, monthRange, summarize, SHORT_BELOW } from "../../lib/stats.js";
import { effectiveTiming, isWorkingDay } from "../../lib/timing.js";

type Caller = { id: number; orgId: number; role: Role };

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export async function register(caller: Caller, groupId: number, monthText?: string) {
  const group = await prisma.group.findFirst({ where: { id: groupId, ...groupWhere(caller) }, include: { org: true } });
  if (!group) throw new AppError(404, "Group not found");

  const { month, start, end, daysInMonth, year, monthIndex } = monthRange(monthText);

  const [members, rows] = await Promise.all([
    prisma.membership.findMany({
      where: { groupId, isManager: false, user: { role: "MEMBER", active: true } },
      include: { user: true },
    }),
    prisma.attendance.findMany({
      where: { session: { groupId, startsAt: { gte: start, lt: end } } },
      select: { userId: true, status: true, session: { select: { startsAt: true } } },
    }),
  ]);

  // userId -> day ("2026-11-25") -> that day's statuses
  const byUser = new Map<number, Map<string, AttendanceStatus[]>>();
  for (const r of rows) {
    const days = byUser.get(r.userId) ?? new Map<string, AttendanceStatus[]>();
    const key = dateKey(r.session.startsAt);
    days.set(key, [...(days.get(key) ?? []), r.status]);
    byUser.set(r.userId, days);
  }

  const days = Array.from({ length: daysInMonth }, (_, i) => {
    const date = new Date(year, monthIndex, i + 1);
    return { day: i + 1, weekday: WEEKDAYS[date.getDay()], date };
  });

  const people = members
    .map(({ user }) => {
      const timing = effectiveTiming(user, group.org);
      const mine = byUser.get(user.id);
      const cells = days.map((d) => ({
        status: dayStatus(mine?.get(dateKey(d.date)) ?? []),
        off: !isWorkingDay(d.date, timing),
      }));
      const summary = summarize(cells.map((c) => c.status));
      return {
        userId: user.id,
        name: user.name,
        code: user.code,
        cells,
        summary,
        short: summary.percent !== null && summary.percent < SHORT_BELOW,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  return {
    group: { id: group.id, name: group.name },
    month,
    shortBelow: SHORT_BELOW,
    days: days.map(({ day, weekday }) => ({ day, weekday })),
    members: people,
  };
}

// The same register as an Excel file (letters: P present, L late, A absent, LV leave).
export async function registerXlsx(caller: Caller, groupId: number, monthText?: string) {
  const data = await register(caller, groupId, monthText);
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet(data.month);

  sheet.addRow([`${data.group.name} - ${data.month}`]).font = { bold: true, size: 14 };
  const header = sheet.addRow(["Name", "ID", ...data.days.map((d) => d.day), "Present", "Late", "Absent", "Leave", "%"]);
  header.font = { bold: true };

  const LETTER: Record<AttendanceStatus, string> = { PRESENT: "P", LATE: "L", ABSENT: "A", LEAVE: "LV" };
  const COLOR: Record<AttendanceStatus, string> = { PRESENT: "FFD1FAE5", LATE: "FFFDE68A", ABSENT: "FFFECACA", LEAVE: "FFDBEAFE" };

  for (const m of data.members) {
    const row = sheet.addRow([
      m.name,
      m.code ?? "",
      ...m.cells.map((c) => (c.status ? LETTER[c.status] : "")),
      m.summary.present,
      m.summary.late,
      m.summary.absent,
      m.summary.leave,
      m.summary.percent ?? "",
    ]);
    m.cells.forEach((c, i) => {
      if (c.status) row.getCell(3 + i).fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLOR[c.status] } };
    });
    if (m.short) row.getCell(3 + data.days.length + 4).font = { bold: true, color: { argb: "FFB91C1C" } };
  }

  sheet.getColumn(1).width = 24;
  sheet.getColumn(2).width = 14;
  for (let i = 0; i < data.days.length; i++) sheet.getColumn(3 + i).width = 4;
  sheet.views = [{ state: "frozen", xSplit: 2, ySplit: 2 }]; // names + header stay visible

  return { name: `register-${data.group.name.replace(/[^\w-]+/g, "_")}-${data.month}.xlsx`, buffer: await book.xlsx.writeBuffer() };
}
