import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { createClient, getSessionProfile } from "@/lib/supabase/server";
import { MonthCalendar, type CalItem } from "@/components/month-calendar";
import type { Entry } from "@/lib/types";

export const metadata: Metadata = { title: "Calendar" };

type Row = Entry & {
  classes: {
    code: string;
    name: string;
    course_code: string | null;
    section: string | null;
  } | null;
};

export default async function CalendarPage() {
  const session = await getSessionProfile();
  if (!session) redirect("/login");

  const supabase = await createClient();
  const { data } = await supabase
    .from("schedule_entries")
    .select("*, classes(code, name, course_code, section)")
    .order("day_of_week", { ascending: true });

  const rows = (data ?? []) as unknown as Row[];

  const classIds = [...new Set(rows.map((r) => r.class_id))];
  const tone = new Map(classIds.map((id, i) => [id, i]));

  const items: CalItem[] = rows
    .filter((r) => r.starts_at)
    .map((r) => ({
      id: r.id,
      title: r.title,
      date: r.event_date,
      day: r.day_of_week,
      start: r.starts_at,
      end: r.ends_at,
      room: r.room,
      classCode: r.classes?.course_code || r.classes?.name || "Section",
      className: r.classes?.name ?? "Section",
      tone: tone.get(r.class_id) ?? 0,
      href: `/c/${r.classes?.code ?? ""}#entry-${r.id}`,
    }));

  const legend = classIds.map((id) => {
    const row = rows.find((r) => r.class_id === id);
    return {
      id,
      label: row?.classes?.name ?? "Section",
      tone: tone.get(id) ?? 0,
    };
  });

  return (
    <div className="mx-auto max-w-[1300px]">
      <header className="border-b border-ink/70 pb-5">
        <p className="label">Month view</p>
        <h1 className="mt-3 text-[clamp(2.1rem,4.5vw,3rem)] leading-[0.98]">
          Calendar
        </h1>
        <p className="mt-2 max-w-[62ch] text-[13.5px] leading-relaxed text-ink-soft">
          Weekly classes repeat across every matching weekday; one-off dates — exams,
          deadlines, make-up sessions — appear only once.
        </p>
      </header>

      <div className="mt-6">
        <MonthCalendar items={items} legend={legend} />
      </div>
    </div>
  );
}
