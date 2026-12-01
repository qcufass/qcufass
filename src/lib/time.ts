import { format, startOfWeek } from "date-fns";

export const WEEK_DAYS = [
  { iso: 1, short: "Mon", long: "Monday" },
  { iso: 2, short: "Tue", long: "Tuesday" },
  { iso: 3, short: "Wed", long: "Wednesday" },
  { iso: 4, short: "Thu", long: "Thursday" },
  { iso: 5, short: "Fri", long: "Friday" },
  { iso: 6, short: "Sat", long: "Saturday" },
  { iso: 7, short: "Sun", long: "Sunday" },
] as const;

export function toMinutes(time: string | null | undefined): number {
  if (!time) return 0;
  const [h, m] = time.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function fmtTime(time: string | null | undefined): string {
  if (!time) return "—";
  const [h, m] = time.split(":").map(Number);
  const d = new Date();
  d.setHours(h || 0, m || 0, 0, 0);
  return format(d, "h:mm a");
}

export function fmtRange(
  start: string | null | undefined,
  end: string | null | undefined,
): string {
  if (!start || !end) return "—";
  return `${fmtTime(start)} – ${fmtTime(end)}`;
}

export function dayLong(iso: number | null): string {
  return WEEK_DAYS.find((d) => d.iso === iso)?.long ?? "—";
}

export function dayShort(iso: number | null): string {
  return WEEK_DAYS.find((d) => d.iso === iso)?.short ?? "—";
}

/** ISO weekday where Monday = 1 ... Sunday = 7. */
export function isoDayOf(date: Date): number {
  const js = date.getDay();
  return js === 0 ? 7 : js;
}

export function weekLabel(reference = new Date()): string {
  const start = startOfWeek(reference, { weekStartsOn: 1 });
  const end = new Date(start);
  end.setDate(start.getDate() + 5);
  const sameMonth = start.getMonth() === end.getMonth();
  return sameMonth
    ? `${format(start, "MMM d")} – ${format(end, "d, yyyy")}`
    : `${format(start, "MMM d")} – ${format(end, "MMM d, yyyy")}`;
}

export type Tone = {
  bg: string;
  bar: string;
  fg: string;
};

export const TONES: Tone[] = [
  { bg: "#e6eaf1", bar: "#13294b", fg: "#16233a" },
  { bg: "#f4e6e2", bar: "#9b2c25", fg: "#3d1a17" },
  { bg: "#f3eddb", bar: "#a8802f", fg: "#3a2e12" },
  { bg: "#e5ece5", bar: "#3f6b4a", fg: "#1e2f23" },
  { bg: "#e9e8e3", bar: "#4a525b", fg: "#22272c" },
  { bg: "#eee4e9", bar: "#6b3550", fg: "#31202a" },
];

export function toneFor(index: number): Tone {
  return TONES[Math.abs(index) % TONES.length];
}

export function humanDate(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return format(d, "MMM d, yyyy");
}

export function relativeTime(value: string): string {
  const then = new Date(value).getTime();
  const diff = Date.now() - then;
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return humanDate(value);
}
