// Dates and clock times in the ORGANIZATION's time zone (never the server's). Uses only the built-in Intl.
// A "date" here is the text "2026-11-29"; a "time" is the text "09:00".
const cache = new Map<string, Intl.DateTimeFormat>();

function parts(at: Date, tz: string) {
  let f = cache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-CA", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
    cache.set(tz, f);
  }
  const p: Record<string, string> = {};
  for (const x of f.formatToParts(at)) p[x.type] = x.value;
  return p;
}

export const dateIn = (at: Date, tz: string) => {
  const p = parts(at, tz);
  return `${p.year}-${p.month}-${p.day}`;
};
export const hhmmIn = (at: Date, tz: string) => {
  const p = parts(at, tz);
  return `${p.hour}:${p.minute}`;
};
export const todayIn = (tz: string) => dateIn(new Date(), tz);

// The moment when the clock in `tz` shows `time` on `date`.
export function isoAt(date: string, time: string, tz: string): Date {
  const wanted = Date.parse(`${date}T${time}:00Z`);
  let guess = wanted;
  // correct the guess by the zone offset (twice, in case the offset changes around that moment)
  for (let i = 0; i < 2; i++) guess += wanted - Date.parse(`${dateIn(new Date(guess), tz)}T${hhmmIn(new Date(guess), tz)}:00Z`);
  return new Date(guess);
}

// Minutes from midnight of `date` (in `tz`) to `at`. Above 1440 when `at` is on a later day.
export const minutesSince = (date: string, at: Date, tz: string) => Math.floor((at.getTime() - isoAt(date, "00:00", tz).getTime()) / 60000);

// @db.Date columns are stored as midnight UTC
export const dbDate = (date: string) => new Date(`${date}T00:00:00.000Z`);
export const dateStr = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (date: string, n: number) => dateStr(new Date(dbDate(date).getTime() + n * 86400000));
export const weekdayOf = (date: string) => dbDate(date).getUTCDay() || 7; // 1 = Monday ... 7 = Sunday
export const monthStartOf = (date: string) => date.slice(0, 8) + "01";
