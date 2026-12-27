export function todayBangkok(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(now);
}

export function toDateOnly(ymd: string): Date {
  return new Date(ymd + "T00:00:00.000Z");
}

export function isValidDateParam(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = toDateOnly(s);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s);
}
