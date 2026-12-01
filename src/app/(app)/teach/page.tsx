import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { createClient, getSessionProfile } from "@/lib/supabase/server";
import { WeekGrid, type GridEntry } from "@/components/week-grid";
import { CopyCode } from "@/components/copy-code";
import { toneFor, weekLabel } from "@/lib/time";
import type { ClassRow, Entry } from "@/lib/types";

export const metadata: Metadata = { title: "My sections" };

export default async function TeachPage() {
  const session = await getSessionProfile();
  if (!session) redirect("/login");
  if (session.profile.role === "student") redirect("/dashboard");
  if (session.profile.role === "admin") redirect("/admin");

  const supabase = await createClient();

  const { data: classRows } = await supabase
    .from("classes")
    .select("*")
    .eq("professor_id", session.userId)
    .order("created_at", { ascending: false });

  const classes = (classRows ?? []) as ClassRow[];
  const classIds = classes.map((c) => c.id);

  const [{ data: entryRows }, { data: memberRows }] = await Promise.all([
    classIds.length
      ? supabase.from("schedule_entries").select("*").in("class_id", classIds)
      : Promise.resolve({ data: [] as Entry[] }),
    classIds.length
      ? supabase
          .from("class_members")
          .select("class_id")
          .in("class_id", classIds)
          .eq("status", "approved")
      : Promise.resolve({ data: [] as { class_id: string }[] }),
  ]);

  const entries = (entryRows ?? []) as Entry[];
  const members = (memberRows ?? []) as { class_id: string }[];

  const toneIndex = new Map(classes.map((c, i) => [c.id, i]));
  const classById = new Map(classes.map((c) => [c.id, c]));
  const countByClass = new Map<string, number>();
  for (const m of members) {
    countByClass.set(m.class_id, (countByClass.get(m.class_id) ?? 0) + 1);
  }

  const gridEntries: GridEntry[] = entries
    .filter((e) => e.day_of_week !== null && e.starts_at && e.ends_at)
    .map((e) => {
      const cls = classById.get(e.class_id);
      return {
        id: e.id,
        classCode: cls?.course_code || cls?.name || "Section",
        className: cls?.name ?? "Section",
        title: e.title,
        day: e.day_of_week as number,
        start: e.starts_at as string,
        end: e.ends_at as string,
        room: e.room,
        delivery: e.delivery,
        tone: toneIndex.get(e.class_id) ?? 0,
        draft: !e.is_published,
        href: `/c/${cls?.code ?? ""}#entry-${e.id}`,
      };
    });

  const drafts = entries.filter((e) => !e.is_published).length;
  const published = entries.length - drafts;
  const firstName = session.profile.full_name.split(/\s+/)[0];

  return (
    <div className="mx-auto max-w-[1300px]">
      <header className="flex flex-wrap items-end justify-between gap-6 border-b border-ink/70 pb-5">
        <div>
          <p className="label">
            Faculty board
            {session.profile.employee_no ? ` · ${session.profile.employee_no}` : ""}
          </p>
          <h1 className="mt-3 text-[clamp(2.2rem,4.5vw,3.2rem)] leading-[0.98]">
            {firstName}&rsquo;s sections.
          </h1>
          <p className="mt-2 text-[13.5px] text-ink-soft">
            {classes.length} {classes.length === 1 ? "section" : "sections"} ·{" "}
            {weekLabel()} — edits reach students the moment you publish.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/calendar" className="btn btn-outline btn-sm">
            Month view
          </Link>
          <Link href="/teach/new" className="btn btn-primary btn-sm">
            + New section
          </Link>
        </div>
      </header>

      {classes.length === 0 ? (
        <div className="mt-10 grid gap-10 lg:grid-cols-[1.05fr_0.95fr]">
          <div>
            <h2 className="text-[clamp(1.8rem,3.4vw,2.6rem)] leading-[1.02]">
              Start with one section.
            </h2>
            <p className="mt-4 max-w-[52ch] text-[14.5px] leading-relaxed text-ink-soft">
              A section holds the timetable, the roster, the announcements and the
              comment threads for one class. Create it once, add the weekly entries,
              and give the code to your students.
            </p>
            <ol className="mt-8 divide-y divide-line border-y border-line">
              {[
                ["Create the section", "Subject name, course code, section, term."],
                ["Add entries", "Weekly lecture, lab, consultation — or a one-off exam."],
                ["Share the code", "Six characters. Students enter it once."],
              ].map(([t, d], i) => (
                <li key={t} className="grid grid-cols-[40px_1fr] gap-4 py-4">
                  <span className="font-mono text-[11px] tracking-[0.16em] text-gold">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <p className="text-[14.5px]">{t}</p>
                    <p className="mt-0.5 text-[13px] text-ink-soft">{d}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <div className="card flex flex-col justify-between p-8">
            <div>
              <p className="label">Nothing published yet</p>
              <p className="mt-4 font-display text-[2rem] leading-[1.05]">
                Your board is a blank page.
              </p>
              <p className="mt-3 text-[13.5px] leading-relaxed text-ink-soft">
                Sections you create appear here with their join code, roster and
                weekly timetable.
              </p>
            </div>
            <Link href="/teach/new" className="btn btn-primary mt-8 w-full">
              Create the first section
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-2 divide-x divide-line border-y border-line md:grid-cols-4">
            <Stat label="Sections" value={String(classes.length)} foot="active" />
            <Stat label="Students" value={String(members.length)} foot="enrolled" />
            <Stat label="Published" value={String(published)} foot="entries live" />
            <Stat label="Drafts" value={String(drafts)} foot="not visible" />
          </div>

          <WeekGrid entries={gridEntries} />

          <section>
            <div className="flex items-baseline justify-between border-b border-line pb-2">
              <h2 className="text-[1.5rem] leading-none">Sections</h2>
              <span className="label">Week of your board</span>
            </div>
            <ul className="divide-y divide-line">
              {classes.map((cls) => {
                const tone = toneFor(toneIndex.get(cls.id) ?? 0);
                return (
                  <li key={cls.id} className="flex flex-wrap items-center gap-4 py-4">
                    <span className="h-10 w-[3px] shrink-0" style={{ background: tone.bar }} />
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/c/${cls.code}`}
                        className="block truncate text-[15px] hover:underline"
                      >
                        {cls.name}
                      </Link>
                      <p className="mt-0.5 truncate text-[12px] text-ink-soft">
                        {[cls.course_code, cls.section, cls.term].filter(Boolean).join(" · ") ||
                          "No course code"}
                        {" · "}
                        {countByClass.get(cls.id) ?? 0} students
                      </p>
                    </div>
                    <CopyCode code={cls.code} />
                    <Link
                      href={`/c/${cls.code}`}
                      className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-soft transition hover:text-navy"
                    >
                      Open →
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, foot }: { label: string; value: string; foot: string }) {
  return (
    <div className="px-4 py-3.5 first:pl-0">
      <p className="label">{label}</p>
      <p className="mt-1.5 font-display text-[1.9rem] leading-none">{value}</p>
      <p className="mt-1 truncate text-[11px] text-ink-soft">{foot}</p>
    </div>
  );
}
