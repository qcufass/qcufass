"use client";

import Link from "next/link";
import { addDays, format, startOfWeek } from "date-fns";
import { fmtTime, isoDayOf, toMinutes, toneFor, WEEK_DAYS } from "@/lib/time";

export type GridEntry = {
  id: string;
  classCode: string;
  className: string;
  title: string;
  day: number;
  start: string;
  end: string;
  room?: string | null;
  delivery: string;
  tone: number;
  draft?: boolean;
  href: string;
};

const START_HOUR = 7;
const END_HOUR = 21;
const PX_PER_MIN = 0.92;
const CHART_HEIGHT = (END_HOUR - START_HOUR) * 60 * PX_PER_MIN;

type Positioned = GridEntry & { lane: number; lanes: number };

function layoutDay(list: GridEntry[]): Positioned[] {
  const sorted = [...list].sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
  const clusters: GridEntry[][] = [];
  let current: GridEntry[] = [];
  let clusterEnd = -1;

  for (const entry of sorted) {
    if (current.length === 0) {
      current = [entry];
      clusterEnd = toMinutes(entry.end);
      continue;
    }
    if (toMinutes(entry.start) < clusterEnd) {
      current.push(entry);
      clusterEnd = Math.max(clusterEnd, toMinutes(entry.end));
    } else {
      clusters.push(current);
      current = [entry];
      clusterEnd = toMinutes(entry.end);
    }
  }
  if (current.length > 0) clusters.push(current);

  const out: Positioned[] = [];
  for (const cluster of clusters) {
    const laneEnds: number[] = [];
    const placed: Positioned[] = cluster.map((entry) => {
      const s = toMinutes(entry.start);
      let lane = laneEnds.findIndex((end) => end <= s);
      if (lane === -1) {
        lane = laneEnds.length;
        laneEnds.push(toMinutes(entry.end));
      } else {
        laneEnds[lane] = toMinutes(entry.end);
      }
      return { ...entry, lane, lanes: 0 };
    });
    for (const p of placed) p.lanes = laneEnds.length;
    out.push(...placed);
  }
  return out;
}

export function WeekGrid({ entries }: { entries: GridEntry[] }) {
  const today = new Date();
  const weekStart = startOfWeek(today, { weekStartsOn: 1 });
  const todayIso = isoDayOf(today);
  const includeSunday = entries.some((e) => e.day === 7);
  const days = WEEK_DAYS.filter((d) => d.iso <= 6 || includeSunday);

  if (entries.length === 0) {
    return <EmptyBoard />;
  }

  const hours: number[] = [];
  for (let h = START_HOUR; h <= END_HOUR; h++) hours.push(h);

  const nowTop = (today.getHours() * 60 + today.getMinutes() - START_HOUR * 60) * PX_PER_MIN;
  const showNow = nowTop >= 0 && nowTop <= CHART_HEIGHT;

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
        <p className="label">Week view · {format(weekStart, "d MMM")} – {format(addDays(weekStart, days.length - 1), "d MMM yyyy")}</p>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5 label">
            <span className="h-[3px] w-4 bg-gold" /> Now
          </span>
        </div>
      </div>

      {/* desktop grid */}
      <div className="hidden overflow-x-auto md:block">
        <div className="min-w-[820px]">
          <div
            className="grid border-b border-line"
            style={{ gridTemplateColumns: `58px repeat(${days.length}, minmax(0,1fr))` }}
          >
            <div className="border-r border-line px-2 py-2">
              <span className="label" style={{ fontSize: 9 }}>Time</span>
            </div>
            {days.map((d) => {
              const isToday = d.iso === todayIso;
              const date = addDays(weekStart, d.iso - 1);
              return (
                <div
                  key={d.iso}
                  className={`border-r border-line px-2 py-2 last:border-r-0 ${isToday ? "bg-navy/[0.04]" : ""}`}
                >
                  <div className="flex items-baseline justify-between">
                    <span className={`label ${isToday ? "text-navy" : ""}`}>{d.short}</span>
                    <span className={`font-mono text-[10px] ${isToday ? "text-navy" : "text-ink-soft"}`}>
                      {format(date, "d")}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <div
            className="grid"
            style={{ gridTemplateColumns: `58px repeat(${days.length}, minmax(0,1fr))` }}
          >
            {/* time gutter */}
            <div className="relative border-r border-line" style={{ height: CHART_HEIGHT }}>
              {hours.map((h) => (
                <div
                  key={h}
                  className="absolute right-2 -translate-y-1/2 font-mono text-[9.5px] text-ink-soft"
                  style={{ top: (h - START_HOUR) * 60 * PX_PER_MIN }}
                >
                  {format(new Date(2000, 0, 1, h), "h a").toLowerCase()}
                </div>
              ))}
            </div>

            {days.map((d) => {
              const positioned = layoutDay(entries.filter((e) => e.day === d.iso));
              const isToday = d.iso === todayIso;
              return (
                <div
                  key={d.iso}
                  className={`relative border-r border-line last:border-r-0 ${isToday ? "bg-navy/[0.025]" : ""}`}
                  style={{ height: CHART_HEIGHT }}
                >
                  {hours.map((h) => (
                    <div
                      key={h}
                      className="absolute inset-x-0 border-t border-line/70"
                      style={{ top: (h - START_HOUR) * 60 * PX_PER_MIN }}
                    />
                  ))}

                  {isToday && showNow && (
                    <div
                      className="pointer-events-none absolute inset-x-0 z-10 flex items-center"
                      style={{ top: nowTop }}
                    >
                      <span className="h-[7px] w-[7px] rounded-full bg-gold" />
                      <span className="h-px flex-1 bg-gold/70" />
                    </div>
                  )}

                  {positioned.map((entry) => {
                    const top = Math.max(
                      0,
                      (toMinutes(entry.start) - START_HOUR * 60) * PX_PER_MIN,
                    );
                    const height = Math.max(
                      34,
                      (toMinutes(entry.end) - toMinutes(entry.start)) * PX_PER_MIN - 4,
                    );
                    const width = 100 / entry.lanes;
                    const left = entry.lane * width;
                    const tone = toneFor(entry.tone);
                    const compact = height < 58;

                    return (
                      <Link
                        key={entry.id}
                        href={entry.href}
                        className="absolute z-[5] block overflow-hidden border border-black/[0.06] transition hover:z-20 hover:shadow-[0_6px_18px_rgba(18,22,27,0.14)]"
                        style={{
                          top: top + 2,
                          height,
                          left: `calc(${left}% + 2px)`,
                          width: `calc(${width}% - 4px)`,
                          background: tone.bg,
                          borderLeft: `3px solid ${tone.bar}`,
                          color: tone.fg,
                          borderRadius: 2,
                        }}
                      >
                        <span className="block px-2 py-1.5">
                          <span className="block font-mono text-[8.5px] uppercase tracking-[0.06em] opacity-80">
                            {fmtTime(entry.start)} – {fmtTime(entry.end)}
                          </span>
                          <span className="mt-0.5 block text-[11.5px] font-medium leading-[1.15]">
                            {entry.title}
                          </span>
                          {!compact && (
                            <span className="mt-1 block text-[10px] leading-tight opacity-75">
                              {entry.classCode}
                              {entry.room ? ` · ${entry.room}` : ""}
                            </span>
                          )}
                          {entry.draft && !compact && (
                            <span className="mt-1 inline-block border border-current px-1 font-mono text-[7.5px] uppercase tracking-[0.12em] opacity-70">
                              draft
                            </span>
                          )}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* mobile agenda */}
      <ul className="divide-y divide-line md:hidden">
        {days
          .map((d) => ({ d, list: entries.filter((e) => e.day === d.iso).sort((a, b) => toMinutes(a.start) - toMinutes(b.start)) }))
          .filter((group) => group.list.length > 0)
          .map(({ d, list }) => (
            <li key={d.iso} className="px-4 py-3">
              <div className="flex items-baseline justify-between">
                <span className={`label ${d.iso === todayIso ? "text-navy" : ""}`}>{d.long}</span>
                <span className="font-mono text-[10px] text-ink-soft">
                  {format(addDays(weekStart, d.iso - 1), "d MMM")}
                </span>
              </div>
              <ul className="mt-2 space-y-2">
                {list.map((entry) => {
                  const tone = toneFor(entry.tone);
                  return (
                    <li key={entry.id}>
                      <Link
                        href={entry.href}
                        className="flex gap-3 border-l-[3px] px-3 py-2"
                        style={{ background: tone.bg, borderColor: tone.bar, color: tone.fg }}
                      >
                        <span className="w-[76px] shrink-0 font-mono text-[9.5px] leading-tight opacity-80">
                          {fmtTime(entry.start)}
                          <br />
                          {fmtTime(entry.end)}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[12.5px] font-medium leading-tight">
                            {entry.title}
                          </span>
                          <span className="mt-0.5 block text-[10.5px] opacity-75">
                            {entry.classCode}
                            {entry.room ? ` · ${entry.room}` : ""}
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
      </ul>
    </div>
  );
}

function EmptyBoard() {
  return (
    <div className="card border-dashed px-6 py-16 text-center">
      <p className="label">Nothing on the board yet</p>
      <p className="mx-auto mt-3 max-w-[42ch] text-[14px] leading-relaxed text-ink-soft">
        Recurring lectures and one-off sessions will appear here as soon as they are
        published to a section you belong to.
      </p>
    </div>
  );
}
