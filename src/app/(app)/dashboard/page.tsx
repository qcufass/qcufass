import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { createClient, getSessionProfile } from "@/lib/supabase/server";
import { WeekGrid, type GridEntry } from "@/components/week-grid";
import { JoinForm } from "../join-form";
import {
  fmtTime,
  isoDayOf,
  relativeTime,
  toMinutes,
  toneFor,
  weekLabel,
} from "@/lib/time";
import type { ClassRow, Entry, NotificationRow } from "@/lib/types";

export const metadata: Metadata = { title: "Schedule board" };

function greeting(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export default async function DashboardPage() {
  const session = await getSessionProfile();
  if (!session) redirect("/login");
  if (session.profile.role === "professor") redirect("/teach");
  if (session.profile.role === "admin") redirect("/admin");

  const supabase = await createClient();

  const { data: memberships } = await supabase
    .from("class_members")
    .select("class_id")
    .eq("student_id", session.userId)
    .eq("status", "approved");

  const classIds = (memberships ?? []).map((m: { class_id: string }) => m.class_id);

  const [{ data: classRows }, { data: entryRows }, { data: notifications }] =
    await Promise.all([
      classIds.length
        ? supabase.from("classes").select("*").in("id", classIds).eq("is_archived", false)
        : Promise.resolve({ data: [] as ClassRow[] }),
      classIds.length
        ? supabase
            .from("schedule_entries")
            .select("*")
            .in("class_id", classIds)
            .eq("is_published", true)
        : Promise.resolve({ data: [] as Entry[] }),
      supabase
        .from("notifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(5),
    ]);

  const classes = ((classRows ?? []) as ClassRow[]).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
  const entries = (entryRows ?? []) as Entry[];
  const notes = (notifications ?? []) as NotificationRow[];

  const profIds = [...new Set(classes.map((c) => c.professor_id))];
  const { data: profRows } = profIds.length
    ? await supabase.from("profiles").select("id, full_name").in("id", profIds)
    : { data: [] as { id: string; full_name: string }[] };
  const profName = new Map(
    (profRows ?? []).map((p: { id: string; full_name: string }) => [p.id, p.full_name]),
  );

  const toneIndex = new Map(classes.map((c, i) => [c.id, i]));
  const classById = new Map(classes.map((c) => [c.id, c]));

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
        href: `/c/${cls?.code ?? ""}#entry-${e.id}`,
      };
    });

  const now = new Date();
  const todayDay = isoDayOf(now);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const todays = entries
    .filter((e) => e.day_of_week === todayDay && e.starts_at)
    .sort((a, b) => toMinutes(a.starts_at) - toMinutes(b.starts_at));

  const nextUp =
    todays.find((e) => toMinutes(e.starts_at) >= nowMin) ??
    null;

  const weeklyMinutes = entries.reduce(
    (total, e) =>
      e.starts_at && e.ends_at && e.day_of_week !== null
        ? total + (toMinutes(e.ends_at) - toMinutes(e.starts_at))
        : total,
    0,
  );
  const weeklyHours = Math.round((weeklyMinutes / 60) * 10) / 10;

  const firstName = session.profile.full_name.split(/\s+/)[0];
  const openClasses = classes.length;

  if (openClasses === 0) {
    return (
      <div className="mx-auto max-w-[1100px]">
        <div className="border-b border-ink/70 pb-5">
          <p className="label">Student board</p>
          <h1 className="mt-3 text-[clamp(2.2rem,5vw,3.4rem)] leading-[0.98]">
            {greeting(now.getHours())}, {firstName}.
          </h1>
          <p className="mt-3 max-w-[60ch] text-[14.5px] leading-relaxed text-ink-soft">
            Your board is empty. F.A.S.S does not list sections publicly — your
            professor gives you a six-character code, you enter it once, and the
            section stays on your board for the rest of the term.
          </p>
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-[1.1fr_0.9fr]">
          <ol className="divide-y divide-line border-y border-line">
            {[
              ["Ask your professor for the class code", "It looks like 7KQ2RM — six characters, no zeroes or ones."],
              ["Enter it in the panel", "You are added to that section immediately. No approval step."],
              ["Read the published board", "Weekly entries, one-off events, announcements and comments."],
              ["Turn on device alerts", "Notifications arrive the moment the professor changes something."],
            ].map(([t, d], i) => (
              <li key={t} className="grid grid-cols-[40px_1fr] gap-4 py-5">
                <span className="font-mono text-[11px] tracking-[0.16em] text-gold">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div>
                  <p className="text-[15px]">{t}</p>
                  <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">{d}</p>
                </div>
              </li>
            ))}
          </ol>

          <div className="card h-fit p-6">
            <p className="label">Step one</p>
            <h2 className="mt-3 text-[1.7rem] leading-none">Join a section</h2>
            <div className="mt-6">
              <JoinForm />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1300px]">
      <header className="flex flex-wrap items-end justify-between gap-6 border-b border-ink/70 pb-5">
        <div>
          <p className="label">
            Student board
            {session.profile.student_no ? ` · ${session.profile.student_no}` : ""}
          </p>
          <h1 className="mt-3 text-[clamp(2.2rem,4.5vw,3.2rem)] leading-[0.98]">
            {greeting(now.getHours())}, {firstName}.
          </h1>
          <p className="mt-2 text-[13.5px] text-ink-soft">
            {openClasses} {openClasses === 1 ? "section" : "sections"} on your board ·{" "}
            {weekLabel(now)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/calendar" className="btn btn-outline btn-sm">
            Month view
          </Link>
          <Link href="/notifications" className="btn btn-outline btn-sm">
            Notifications
            {notes.some((n) => !n.is_read) && (
              <span className="h-[6px] w-[6px] rounded-full bg-red" />
            )}
          </Link>
        </div>
      </header>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_318px]">
        <div className="min-w-0 space-y-6">
          <div className="grid grid-cols-3 divide-x divide-line border-y border-line">
            <Stat label="Sections" value={String(openClasses)} foot="enrolled" />
            <Stat label="Weekly contact" value={`${weeklyHours}h`} foot="lectures + labs" />
            <Stat
              label="Next up"
              value={nextUp ? fmtTime(nextUp.starts_at) : "—"}
              foot={nextUp ? nextUp.title : "nothing left today"}
            />
          </div>

          <WeekGrid entries={gridEntries} />

          <section>
            <div className="flex items-baseline justify-between border-b border-line pb-2">
              <h2 className="text-[1.5rem] leading-none">My sections</h2>
              <span className="label">{openClasses} total</span>
            </div>
            <ul className="divide-y divide-line">
              {classes.map((cls) => {
                const tone = toneFor(toneIndex.get(cls.id) ?? 0);
                return (
                  <li key={cls.id}>
                    <Link
                      href={`/c/${cls.code}`}
                      className="group flex items-center gap-4 py-4 transition hover:bg-paper-2"
                    >
                      <span
                        className="h-10 w-[3px] shrink-0"
                        style={{ background: tone.bar }}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px]">{cls.name}</span>
                        <span className="mt-0.5 block truncate text-[12px] text-ink-soft">
                          {[cls.course_code, cls.section, profName.get(cls.professor_id)]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </span>
                      <span className="hidden font-mono text-[10px] uppercase tracking-[0.14em] text-ink-soft sm:block">
                        {cls.code}
                      </span>
                      <span className="text-ink-soft transition group-hover:translate-x-0.5 group-hover:text-navy">
                        →
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        <aside className="space-y-6">
          <div className="card p-5">
            <p className="label">Join another</p>
            <div className="mt-4">
              <JoinForm />
            </div>
          </div>

          <div className="card p-5">
            <div className="flex items-baseline justify-between">
              <p className="label">Today</p>
              <span className="label">{todays.length} classes</span>
            </div>
            {todays.length === 0 ? (
              <p className="mt-4 text-[13px] leading-relaxed text-ink-soft">
                No classes scheduled today.
              </p>
            ) : (
              <ul className="mt-4 space-y-3">
                {todays.map((e) => {
                  const cls = classById.get(e.class_id);
                  const tone = toneFor(toneIndex.get(e.class_id) ?? 0);
                  return (
                    <li key={e.id} className="flex gap-3">
                      <span
                        className="mt-1 h-8 w-[3px] shrink-0"
                        style={{ background: tone.bar }}
                      />
                      <div className="min-w-0">
                        <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-soft">
                          {fmtTime(e.starts_at)} – {fmtTime(e.ends_at)}
                        </p>
                        <p className="truncate text-[13px]">{e.title}</p>
                        <p className="truncate text-[11.5px] text-ink-soft">
                          {cls?.course_code ?? cls?.name}
                          {e.room ? ` · ${e.room}` : ""}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="card p-5">
            <div className="flex items-baseline justify-between">
              <p className="label">Recent notices</p>
              <Link href="/notifications" className="label link-underline">
                All
              </Link>
            </div>
            {notes.length === 0 ? (
              <p className="mt-4 text-[13px] text-ink-soft">Nothing yet.</p>
            ) : (
              <ul className="mt-4 divide-y divide-line">
                {notes.map((n) => (
                  <li key={n.id} className="py-2.5">
                    {n.url ? (
                      <Link href={n.url} className="group block">
                        <p className="flex items-start gap-2 text-[12.5px] leading-snug">
                          {!n.is_read && (
                            <span className="mt-[5px] h-[5px] w-[5px] shrink-0 rounded-full bg-red" />
                          )}
                          <span className="group-hover:underline">{n.title}</span>
                        </p>
                        <p className="mt-0.5 pl-[13px] text-[11px] text-ink-soft">
                          {relativeTime(n.created_at)}
                        </p>
                      </Link>
                    ) : (
                      <p className="text-[12.5px]">{n.title}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  foot,
}: {
  label: string;
  value: string;
  foot: string;
}) {
  return (
    <div className="px-4 py-3.5 first:pl-0">
      <p className="label">{label}</p>
      <p className="mt-1.5 font-display text-[1.9rem] leading-none">{value}</p>
      <p className="mt-1 truncate text-[11px] text-ink-soft">{foot}</p>
    </div>
  );
}
