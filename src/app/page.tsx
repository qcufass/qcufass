import Image from "next/image";
import Link from "next/link";
import { Wordmark } from "@/components/brand";
import { getSessionProfile } from "@/lib/supabase/server";

const FACTS = [
  "Faculty-published boards",
  "Join codes, not group chats",
  "Push on every change",
  "View-only for students",
];

const PREVIEW = [
  {
    day: "Mon",
    blocks: [
      { time: "8:00 – 9:30", label: "Lecture · Rm 304", bg: "#e6eaf1", bar: "#13294b" },
      { time: "13:00 – 14:30", label: "Lab · Rm 112", bg: "#f3eddb", bar: "#a8802f" },
    ],
  },
  {
    day: "Tue",
    blocks: [{ time: "10:00 – 11:30", label: "Lecture · Rm 304", bg: "#e6eaf1", bar: "#13294b" }],
  },
  {
    day: "Wed",
    blocks: [
      { time: "8:00 – 9:30", label: "Lecture · Rm 304", bg: "#e6eaf1", bar: "#13294b" },
      { time: "15:00 – 16:00", label: "Consultation", bg: "#e5ece5", bar: "#3f6b4a" },
    ],
  },
  {
    day: "Thu",
    blocks: [{ time: "10:00 – 11:30", label: "Lab · Rm 112", bg: "#f3eddb", bar: "#a8802f" }],
  },
  {
    day: "Fri",
    blocks: [{ time: "9:00 – 10:30", label: "Lecture · Rm 304", bg: "#e6eaf1", bar: "#13294b" }],
  },
  { day: "Sat", blocks: [] },
];

const ROLES = [
  {
    n: "01",
    t: "Faculty",
    d: "Build the section timetable entry by entry, publish it, and hand out a six-character code. Edits reach the students instantly.",
  },
  {
    n: "02",
    t: "Students",
    d: "Join a section with the code your professor gives. Read the board, comment on a class, add it to your own calendar.",
  },
  {
    n: "03",
    t: "Registrar",
    d: "Administrators keep the directory honest — roles, suspensions, and a full view of every active section.",
  },
];

export default async function LandingPage() {
  const session = await getSessionProfile();
  const home = session
    ? session.profile.role === "professor"
      ? "/teach"
      : session.profile.role === "admin"
        ? "/admin"
        : "/dashboard"
    : null;

  return (
    <main className="bg-paper">
      {/* ---------------------------------------------------------------- hero */}
      <section className="relative flex min-h-[94svh] flex-col overflow-hidden">
        <Image
          src="/images/qcu.jpg"
          alt="The Quezon City University building in Batasan Hills"
          fill
          priority
          sizes="100vw"
          className="object-cover object-[50%_38%]"
        />
        <div className="absolute inset-0 bg-navy/80" />
        <div className="absolute inset-0 bg-gradient-to-b from-navy/95 via-navy/70 to-navy" />

        <header className="relative z-10">
          <div className="mx-auto w-full max-w-[1380px] px-5 sm:px-8">
            <div className="flex items-center justify-between gap-4 border-b border-paper/20 py-5">
              <Wordmark invert href="/" />
              <nav className="flex items-center gap-6">
                <a href="#board" className="label label-invert hidden md:block hover:text-paper">
                  The board
                </a>
                <a href="#roles" className="label label-invert hidden md:block hover:text-paper">
                  Who does what
                </a>
                <a href="#access" className="label label-invert hidden md:block hover:text-paper">
                  Access
                </a>
                <Link
                  href={home ?? "/login"}
                  className="btn btn-gold btn-sm"
                >
                  {home ? "Open board" : "Sign in"}
                </Link>
              </nav>
            </div>
          </div>
        </header>

        <div className="relative z-10 flex flex-1 flex-col justify-end">
          <div className="mx-auto w-full max-w-[1380px] px-5 pb-12 pt-24 sm:px-8">
            <p className="label label-invert">
              Quezon City University · Batasan Hills, Quezon City
            </p>

            <h1 className="mt-7 max-w-[15ch] font-display text-[clamp(3.2rem,9vw,8.4rem)] leading-[0.9] text-paper">
              Every class,
              <br />
              <em className="italic text-[#e6cb92]">one board.</em>
            </h1>

            <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,52ch)_auto] lg:items-end lg:justify-between">
              <p className="text-[15px] leading-relaxed text-paper/75">
                F.A.S.S is the official schedule board of Quezon City University.
                Professors publish the timetable for each section; students see
                exactly what was published, ask questions on the entry itself, and
                get a notification the moment anything moves. No screenshots in a
                group chat, no &ldquo;prof, what time ulit?&rdquo;.
              </p>

              <div className="flex flex-wrap gap-3">
                <Link href="/login/student" className="btn btn-gold">
                  Student portal
                  <span aria-hidden>→</span>
                </Link>
                <Link href="/login/professor" className="btn btn-outline-light">
                  Faculty portal
                  <span aria-hidden>→</span>
                </Link>
              </div>
            </div>
          </div>

          <div className="relative z-10 border-t border-paper/15">
            <div className="mx-auto grid w-full max-w-[1380px] grid-cols-2 divide-x divide-paper/15 px-5 sm:px-8 md:grid-cols-4">
              {FACTS.map((f) => (
                <p key={f} className="label label-invert py-4 pr-4 md:px-5">
                  {f}
                </p>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- board */}
      <section id="board" className="border-b border-line">
        <div className="mx-auto max-w-[1380px] px-5 py-20 sm:px-8 md:py-28">
          <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_1.15fr] lg:gap-20">
            <div>
              <p className="label">01 — The board</p>
              <h2 className="mt-5 text-[clamp(2.2rem,4vw,3.4rem)] leading-[1.02]">
                A timetable that belongs to the section, not to a chat thread.
              </h2>
              <p className="mt-6 max-w-[46ch] text-[15px] leading-relaxed text-ink-soft">
                Each class gets one board. Recurring lectures, one-off exams, room
                changes and consultations live in the same week view, in the same
                place, for everyone. Professors edit; students read.
              </p>

              <dl className="mt-10 divide-y divide-line border-y border-line">
                {[
                  ["Weekly view", "Monday to Saturday, 7:00 – 20:00, scaled to the real clock."],
                  ["Month view", "Recurring classes and one-off events on one calendar."],
                  ["Comment thread", "One thread per entry, so questions stay with the class."],
                ].map(([t, d]) => (
                  <div key={t} className="grid grid-cols-[minmax(0,150px)_1fr] gap-4 py-4">
                    <dt className="label pt-0.5">{t}</dt>
                    <dd className="text-[14px] leading-relaxed text-ink-soft">{d}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="relative">
              <div className="absolute -left-3 top-8 hidden h-[calc(100%-2rem)] w-px bg-gold/60 lg:block" />
              <div className="card overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
                  <span className="label">Sample board · BSCS 2-A · Data Structures</span>
                  <span className="chip">Code 7KQ2RM</span>
                </div>
                <div className="grid grid-cols-3 divide-x divide-line sm:grid-cols-6">
                  {PREVIEW.map((col) => (
                    <div key={col.day} className="min-h-[232px] px-2 py-3">
                      <p className="label text-center">{col.day}</p>
                      <div className="mt-3 space-y-2">
                        {col.blocks.map((b) => (
                          <div
                            key={b.time}
                            className="border-l-2 px-2 py-2"
                            style={{ background: b.bg, borderColor: b.bar }}
                          >
                            <p className="font-mono text-[9px] tracking-[0.06em] text-ink-soft">
                              {b.time}
                            </p>
                            <p className="mt-1 text-[11px] leading-tight text-ink">
                              {b.label}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3">
                  <p className="label">Published by Prof. A. Dela Cruz · 2h ago</p>
                  <p className="label text-red">Edited · notified 14 students</p>
                </div>
              </div>
              <p className="mt-3 text-right font-mono text-[10px] uppercase tracking-[0.16em] text-ink-soft">
                Illustration — not live data
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- roles */}
      <section id="roles" className="bg-paper-2 border-b border-line">
        <div className="mx-auto max-w-[1380px] px-5 py-20 sm:px-8 md:py-28">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="label">02 — Who does what</p>
              <h2 className="mt-5 max-w-[20ch] text-[clamp(2.2rem,4vw,3.4rem)] leading-[1.02]">
                Three roles. One source of truth.
              </h2>
            </div>
            <p className="label max-w-[30ch] leading-relaxed">
              Permissions are enforced in the database, not hidden in the interface.
            </p>
          </div>

          <div className="mt-14 grid gap-10 md:grid-cols-3 md:gap-0 md:divide-x md:divide-line">
            {ROLES.map((r) => (
              <div key={r.n} className="md:px-8 md:first:pl-0 md:last:pr-0">
                <div className="flex items-baseline justify-between border-t border-ink/70 pt-3">
                  <span className="label text-ink">{r.n}</span>
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-gold">
                    {r.t}
                  </span>
                </div>
                <h3 className="mt-6 text-[1.9rem] leading-none">{r.t}</h3>
                <p className="mt-4 text-[14px] leading-relaxed text-ink-soft">{r.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- access */}
      <section id="access" className="border-b border-line">
        <div className="mx-auto grid max-w-[1380px] gap-14 px-5 py-20 sm:px-8 md:py-28 lg:grid-cols-2 lg:gap-24">
          <div>
            <p className="label">03 — Getting in</p>
            <h2 className="mt-5 text-[clamp(2.2rem,4vw,3.4rem)] leading-[1.02]">
              Separate doors for faculty, students and the registrar.
            </h2>
            <p className="mt-6 max-w-[48ch] text-[15px] leading-relaxed text-ink-soft">
              Accounts are email-based. The portal you sign in through decides what
              you see; the database decides what you can do. A student account can
              never publish, and a faculty account signs in through its own page.
            </p>

            <div className="mt-10 flex flex-wrap gap-3">
              <Link href="/login/student" className="btn btn-primary">
                Student sign in
              </Link>
              <Link href="/login/professor" className="btn btn-outline">
                Faculty sign in
              </Link>
              <Link href="/login/admin" className="btn btn-outline">
                Administrator
              </Link>
            </div>
          </div>

          <ol className="divide-y divide-line border-y border-line">
            {[
              ["Create the account", "Sign up with your QCU email and the role you hold."],
              ["Faculty publish", "Create a section, add the weekly entries, publish."],
              ["Students join", "Enter the six-character code once; the section stays on your board."],
              ["Everyone stays current", "Edits and announcements send an in-app and device notification."],
            ].map(([t, d], i) => (
              <li key={t} className="grid grid-cols-[40px_1fr] items-start gap-4 py-5">
                <span className="font-mono text-[11px] tracking-[0.16em] text-gold">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div>
                  <p className="text-[15px] font-medium">{t}</p>
                  <p className="mt-1 text-[13.5px] leading-relaxed text-ink-soft">{d}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------------------------------------------------------------- footer */}
      <footer className="bg-navy text-paper">
        <div className="mx-auto max-w-[1380px] px-5 py-14 sm:px-8">
          <div className="grid gap-10 md:grid-cols-[1.3fr_1fr_1fr]">
            <div>
              <Wordmark invert />
              <p className="mt-5 max-w-[34ch] text-[13px] leading-relaxed text-paper/60">
                The faculty academic scheduling system of Quezon City University.
                Built for the sections that actually meet on campus.
              </p>
            </div>
            <div>
              <p className="label label-invert">Portals</p>
              <ul className="mt-4 space-y-2.5 text-[13px] text-paper/75">
                <li>
                  <Link href="/login/student" className="link-underline">
                    Student portal
                  </Link>
                </li>
                <li>
                  <Link href="/login/professor" className="link-underline">
                    Faculty portal
                  </Link>
                </li>
                <li>
                  <Link href="/login/admin" className="link-underline">
                    Administration
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <p className="label label-invert">Campus</p>
              <p className="mt-4 text-[13px] leading-relaxed text-paper/60">
                Quezon City University
                <br />
                Batasan Hills, Quezon City
                <br />
                Metro Manila, Philippines
              </p>
            </div>
          </div>
          <div className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-paper/15 pt-5">
            <p className="label label-invert">© {new Date().getFullYear()} QCU F.A.S.S</p>
            <p className="label label-invert">Schedule data is property of the sections that publish it</p>
          </div>
        </div>
      </footer>
    </main>
  );
}
