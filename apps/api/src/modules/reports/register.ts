// The monthly register: every student of a class × every day of the month, as JSON and as an Excel file.
// A cell is the day's result (null = no ended session that day); `off` = not a working day for the class.
import ExcelJS from "exceljs";
import type { AttendanceStatus, Group } from "@prisma/client";
import { dbDate, dateStr, weekdayOf } from "../../lib/localTime.js";
import { prisma } from "../../lib/prisma.js";
import { countStatuses, rate } from "../../lib/rate.js";
import { activeMember } from "../../lib/sessionView.js";
import { WEEKDAYS } from "../../lib/timing.js";
import { loadTiming } from "../../lib/timingLayers.js";
import { rulesOf } from "../classes/service.js";

// Several sessions on one day -> one result. PRESENT beats LATE beats LEAVE beats ABSENT.
const ORDER: AttendanceStatus[] = ["PRESENT", "LATE", "LEAVE", "ABSENT"];

export async function register(group: Group, monthText?: string) {
  const t = await loadTiming(group.orgId);
  const month = monthText ?? dateStr(new Date()).slice(0, 7);
  const [year, m] = month.split("-").map(Number);
  const count = new Date(Date.UTC(year, m, 0)).getUTCDate();
  const dates = Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
  const letters = ["M", "T", "W", "T", "F", "S", "S"];
  const [enrollments, rows] = await Promise.all([
    prisma.enrollment.findMany({ where: { groupId: group.id, ...activeMember }, include: { user: true }, orderBy: { user: { name: "asc" } } }),
    prisma.attendance.findMany({
      where: { session: { groupId: group.id, status: "ENDED", date: { gte: dbDate(dates[0]), lte: dbDate(dates[count - 1]) } } },
      select: { userId: true, status: true, session: { select: { date: true } } },
    }),
  ]);
  const byCell = new Map<string, AttendanceStatus[]>();
  for (const r of rows) {
    const key = `${r.userId}:${dateStr(r.session.date)}`;
    byCell.set(key, [...(byCell.get(key) ?? []), r.status]);
  }
  const working = t.effective(group.id).workingDays.value;
  const minPct = rulesOf(group).minPct;

  const members = enrollments.map(({ user }) => {
    const cells = dates.map((date) => {
      const found = byCell.get(`${user.id}:${date}`) ?? [];
      return { status: ORDER.find((s) => found.includes(s)) ?? null, off: !working.includes(WEEKDAYS[weekdayOf(date) - 1]) };
    });
    const c = countStatuses(cells);
    const percent = rate(c);
    return { userId: user.id, name: user.name, code: user.code, cells, summary: { ...c, percent }, short: percent !== null && percent < minPct };
  });

  return {
    group: { id: group.id, name: group.name },
    month,
    shortBelow: minPct,
    days: dates.map((date, i) => ({ day: i + 1, weekday: letters[weekdayOf(date) - 1] })),
    members,
  };
}

// The same register as an Excel file (letters: P present, L late, A absent, LV leave).
export async function registerXlsx(group: Group, monthText?: string) {
  const data = await register(group, monthText);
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
