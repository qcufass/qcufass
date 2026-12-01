"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  addMonths,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  addDays,
  isToday,
} from "date-fns";
import { fmtTime, isoDayOf, toMinutes, toneFor } from "@/lib/time";

export type CalItem = {
  id: string;
  title: string;
  date: string | null;
  day: number | null;
  start: string | null;
  end: string | null;
  room: string | null;
  classCode: string;
  className: string;
  tone: number;
  href: string;
};

type Props = {
  items: CalItem[];
  legend: { id: string; label: string; tone: number }[];
};

const WEEK_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function MonthCalendar({ items, legend }: Props) {
  const [cursor, setCursor] = useState(() => startOfMonth(new Date()));
  const [selected, setSelected] = useState<string>(() => format(new Date(), "yyyy-MM-dd"));

  const cells = useMemo(() => {
    const first = startOfWeek(startOfMonth(cursor), { weekStartsOn: 1 });
    return Array.from({ length: 42 }, (_, i) => addDays(first, i));
  }, [cursor]);

  const byDate = useMemo(() => {
    const map = new Map<string, CalItem[]>();
    for (const cell of cells) {
      const key = format(cell, "yyyy-MM-dd");
      const iso = isoDayOf(cell);
      const list = items
        .filter((item) => item.date === key || (item.day !== null && item.day === iso))
        .sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
      if (list.length > 0) map.set(key, list);
    }
    return map;
  }, [cells, items]);

  const selectedDate = new Date(`${selected}T00:00:00`);
  const selectedItems = byDate.get(selected) ?? [];

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-3 py-2.5">
          <button
            type="button"
            onClick={() => setCursor(addMonths(cursor, -1))}
            className="grid h-8 w-8 place-items-center border border-line-2 text-ink transition hover:border-navy hover:text-navy"
            aria-label="Previous month"
          >
            ←
          </button>
          <p className="font-display text-[1.35rem] leading-none">
            {format(cursor, "MMMM yyyy")}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setCursor(startOfMonth(new Date()));
                setSelected(format(new Date(), "yyyy-MM-dd"));
              }}
              className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-soft hover:text-navy"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setCursor(addMonths(cursor, 1))}
              className="grid h-8 w-8 place-items-center border border-line-2 text-ink transition hover:border-navy hover:text-navy"
              aria-label="Next month"
            >
              →
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 border-b border-line bg-paper">
          {WEEK_LABELS.map((d) => (
            <div key={d} className="px-1 py-1.5 text-center">
              <span className="label" style={{ fontSize: 9 }}>
                {d}
              </span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {cells.map((cell) => {
            const key = format(cell, "yyyy-MM-dd");
            const list = byDate.get(key) ?? [];
            const outside = !isSameMonth(cell, cursor);
            const today = isToday(cell);
            const active = key === selected;

            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelected(key)}
                className={`relative min-h-[64px] border-b border-r border-line p-1 text-left align-top transition last:border-r-0 sm:min-h-[96px] sm:p-1.5 ${
                  outside ? "bg-paper/60" : "bg-paper-2 hover:bg-paper"
                } ${active ? "ring-1 ring-inset ring-navy" : ""}`}
              >
                <span
                  className={`font-mono text-[10px] ${
                    today
                      ? "inline-grid h-[18px] w-[18px] place-items-center bg-navy text-paper"
                      : outside
                        ? "text-ink-soft/50"
                        : "text-ink-soft"
                  }`}
                >
                  {format(cell, "d")}
                </span>

                <span className="mt-1 hidden flex-col gap-[2px] sm:flex">
                  {list.slice(0, 2).map((item) => {
                    const tone = toneFor(item.tone);
                    return (
                      <span
                        key={item.id}
                        className="truncate border-l-2 px-1 text-[9.5px] leading-[1.5]"
                        style={{ background: tone.bg, borderColor: tone.bar, color: tone.fg }}
                      >
                        {fmtTime(item.start).replace(":00", "")} {item.classCode}
                      </span>
                    );
                  })}
                  {list.length > 2 && (
                    <span className="font-mono text-[8.5px] text-ink-soft">
                      +{list.length - 2} more
                    </span>
                  )}
                </span>

                {list.length > 0 && (
                  <span className="mt-1 flex gap-[3px] sm:hidden">
                    {list.slice(0, 3).map((item) => (
                      <span
                        key={item.id}
                        className="h-[5px] w-[5px] rounded-full"
                        style={{ background: toneFor(item.tone).bar }}
                      />
                    ))}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <aside className="space-y-5">
        <div>
          <p className="label">
            {format(selectedDate, "EEEE")} · {format(selectedDate, "d MMMM yyyy")}
          </p>
          {selectedItems.length === 0 ? (
            <p className="mt-3 text-[13px] text-ink-soft">
              Nothing scheduled. Recurring classes appear on every matching weekday.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-line border-y border-line">
              {selectedItems.map((item) => {
                const tone = toneFor(item.tone);
                return (
                  <li key={item.id}>
                    <Link href={item.href} className="group flex gap-3 py-3">
                      <span
                        className="mt-0.5 h-9 w-[3px] shrink-0"
                        style={{ background: tone.bar }}
                      />
                      <span className="min-w-0">
                        <span className="block font-mono text-[9.5px] uppercase tracking-[0.1em] text-ink-soft">
                          {fmtTime(item.start)} – {fmtTime(item.end)}
                        </span>
                        <span className="mt-0.5 block text-[13px] leading-tight group-hover:underline">
                          {item.title}
                        </span>
                        <span className="mt-0.5 block truncate text-[11px] text-ink-soft">
                          {item.className}
                          {item.room ? ` · ${item.room}` : ""}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {legend.length > 0 && (
          <div>
            <p className="label">Sections</p>
            <ul className="mt-3 space-y-1.5">
              {legend.map((c) => (
                <li key={c.id} className="flex items-center gap-2 text-[12px]">
                  <span
                    className="h-[3px] w-4"
                    style={{ background: toneFor(c.tone).bar }}
                  />
                  <span className="truncate text-ink-soft">{c.label}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </aside>
    </div>
  );
}
