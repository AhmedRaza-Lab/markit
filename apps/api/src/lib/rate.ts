// Attendance numbers, one rule everywhere (ADR-010):
// rate = (present + late) / (present + late + absent). Leave is not counted; null when nothing counts.
export type StatusCount = { present: number; late: number; absent: number; leave: number };

export function countStatuses(rows: { status: string | null }[]): StatusCount {
  const c = { present: 0, late: 0, absent: 0, leave: 0 };
  for (const r of rows) {
    if (r.status === "PRESENT") c.present++;
    else if (r.status === "LATE") c.late++;
    else if (r.status === "ABSENT") c.absent++;
    else if (r.status === "LEAVE") c.leave++;
  }
  return c;
}

export function rate(c: { present: number; late: number; absent: number }): number | null {
  const counted = c.present + c.late + c.absent;
  return counted === 0 ? null : Math.round(((c.present + c.late) / counted) * 100);
}

export const rateOf = (rows: { status: string | null }[]) => rate(countStatuses(rows));

// "PRESENT" -> "Present", empty -> "Not marked"
export const statusLabel = (s: string | null | undefined) => (s ? s[0] + s.slice(1).toLowerCase() : "Not marked");
