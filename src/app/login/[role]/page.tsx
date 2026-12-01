import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";
import { Wordmark } from "@/components/brand";
import { PORTALS, isRole, roleHome } from "@/lib/portals";
import { getSessionProfile } from "@/lib/supabase/server";

type Props = {
  params: Promise<{ role: string }>;
  searchParams: Promise<{ error?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { role } = await params;
  return { title: isRole(role) ? PORTALS[role].title : "Sign in" };
}

const OTHERS = [
  { role: "student", label: "Student portal" },
  { role: "professor", label: "Faculty portal" },
  { role: "admin", label: "Registrar console" },
] as const;

export default async function RoleLoginPage({ params, searchParams }: Props) {
  const { role } = await params;
  if (!isRole(role)) notFound();
  const { error } = await searchParams;

  const session = await getSessionProfile();
  if (session && session.profile.role === role) redirect(roleHome[role]);

  const portal = PORTALS[role];
  const initial = role === "student" ? "S" : role === "professor" ? "F" : "R";

  return (
    <main className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
      <aside className="relative flex flex-col justify-between overflow-hidden bg-navy px-6 py-7 text-paper sm:px-10 lg:px-14 lg:py-10">
        <span
          aria-hidden
          className="pointer-events-none absolute -right-16 top-1/3 hidden select-none font-display text-[30rem] leading-none text-paper/[0.045] lg:block"
        >
          {initial}
        </span>

        <div className="relative">
          <Wordmark invert />
        </div>

        <div className="relative mt-16 lg:mt-0">
          <p className="label label-invert">{portal.kicker}</p>
          <h1 className="mt-5 max-w-[14ch] text-[clamp(2.6rem,5.4vw,4.4rem)] leading-[0.95]">
            {portal.headline}
          </h1>
          <p className="mt-6 max-w-[40ch] text-[14.5px] leading-relaxed text-paper/70">
            {portal.description}
          </p>

          <ul className="mt-10 max-w-[38ch] divide-y divide-paper/15 border-y border-paper/15">
            {portal.points.map((point, i) => (
              <li key={point} className="flex items-baseline gap-4 py-3">
                <span className="font-mono text-[10px] tracking-[0.16em] text-gold">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="text-[13px] text-paper/80">{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative mt-14 flex flex-wrap items-center justify-between gap-3 border-t border-paper/15 pt-5 lg:mt-0">
          <Link href="/" className="label label-invert link-underline">
            ← Back to home
          </Link>
          <span className="label label-invert">QCU F.A.S.S</span>
        </div>
      </aside>

      <section className="flex items-center justify-center px-5 py-14 sm:px-8 lg:px-16">
        <div className="w-full max-w-[430px]">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-[1.9rem] leading-none">{portal.title}</h2>
            <span className="label">Secure email access</span>
          </div>
          <div className="mt-3 h-px bg-line" />

          {error === "confirmation" && (
            <p className="mt-5 border-l-2 border-red bg-red/5 px-3 py-2 text-[13px] leading-relaxed text-red">
              That confirmation link is invalid or expired. Sign in, or create the
              account again.
            </p>
          )}

          <div className="mt-6">
            <AuthForm role={role} />
          </div>

          <div className="mt-10 border-t border-line pt-5">
            <p className="label">Other portals</p>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
              {OTHERS.filter((o) => o.role !== role).map((o) => (
                <Link
                  key={o.role}
                  href={`/login/${o.role}`}
                  className="text-[13px] text-ink-soft link-underline hover:text-ink"
                >
                  {o.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
