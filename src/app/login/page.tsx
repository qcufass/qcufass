import Link from "next/link";
import type { Metadata } from "next";
import { Wordmark } from "@/components/brand";
import { PORTALS } from "@/lib/portals";

export const metadata: Metadata = { title: "Sign in" };

const ORDER = [
  { role: "student", note: "Class codes, timetable, comments" },
  { role: "professor", note: "Sections, publishing, roster" },
  { role: "admin", note: "Accounts and supervision" },
] as const;

export default function LoginPage() {
  return (
    <main className="min-h-dvh">
      <div className="mx-auto flex min-h-dvh max-w-[1080px] flex-col px-5 py-6 sm:px-8">
        <header className="flex items-center justify-between">
          <Wordmark />
          <Link href="/" className="label link-underline">
            ← Home
          </Link>
        </header>

        <div className="flex flex-1 flex-col justify-center py-16">
          <p className="label">Admissions & records · Access</p>
          <h1 className="mt-5 max-w-[18ch] text-[clamp(2.6rem,6vw,4.6rem)] leading-[0.98]">
            Choose the door that matches your record.
          </h1>
          <p className="mt-6 max-w-[54ch] text-[15px] leading-relaxed text-ink-soft">
            F.A.S.S issues three kinds of accounts. Your role decides what you can
            read and what you can change — a student account cannot publish, and a
            faculty account signs in through its own page.
          </p>

          <div className="mt-14 border-t border-ink/70">
            {ORDER.map(({ role, note }, i) => {
              const p = PORTALS[role];
              return (
                <Link
                  key={role}
                  href={`/login/${role}`}
                  className="group grid grid-cols-[36px_1fr_auto] items-center gap-4 border-b border-line py-6 transition hover:bg-paper-2 sm:grid-cols-[64px_1fr_auto] sm:gap-6"
                >
                  <span className="font-mono text-[11px] tracking-[0.16em] text-gold">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span>
                    <span className="block font-display text-[clamp(1.5rem,3vw,2.1rem)] leading-none transition group-hover:text-navy">
                      {p.title}
                    </span>
                    <span className="mt-2 block text-[13px] text-ink-soft">{note}</span>
                  </span>
                  <span className="label transition group-hover:text-navy">Enter →</span>
                </Link>
              );
            })}
          </div>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-5">
          <p className="label">Quezon City University · Batasan Hills</p>
          <p className="label">Faculty Academic Scheduling System</p>
        </footer>
      </div>
    </main>
  );
}
