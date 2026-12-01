import Link from "next/link";
import { redirect } from "next/navigation";
import { Wordmark } from "@/components/brand";
import { NotificationBell } from "@/components/notification-bell";
import { signOut } from "@/app/auth/actions";
import { getSessionProfile } from "@/lib/supabase/server";
import type { Role } from "@/lib/types";
import { format } from "date-fns";

// Auth-gated shell: never prerender or cache, even when env vars are absent at build time.
export const dynamic = "force-dynamic";

type NavItem = { href: string; label: string; index: string };

const NAV: Record<Role, NavItem[]> = {
  student: [
    { href: "/dashboard", label: "Schedule board", index: "01" },
    { href: "/calendar", label: "Calendar", index: "02" },
    { href: "/notifications", label: "Notifications", index: "03" },
  ],
  professor: [
    { href: "/teach", label: "My sections", index: "01" },
    { href: "/calendar", label: "Calendar", index: "02" },
    { href: "/notifications", label: "Notifications", index: "03" },
  ],
  admin: [
    { href: "/admin", label: "Console", index: "01" },
    { href: "/calendar", label: "Calendar", index: "02" },
    { href: "/notifications", label: "Notifications", index: "03" },
  ],
};

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSessionProfile();
  if (!session) redirect("/login");

  const { profile } = session;
  const nav = NAV[profile.role];
  const roleLabel =
    profile.role === "professor"
      ? "Faculty"
      : profile.role === "admin"
        ? "Administrator"
        : "Student";

  if (profile.is_suspended) {
    return (
      <main className="grid min-h-dvh place-items-center px-5">
        <div className="card max-w-[440px] p-8">
          <p className="label text-red">Account suspended</p>
          <h1 className="mt-3 text-[2rem] leading-none">Access paused.</h1>
          <p className="mt-4 text-[14px] leading-relaxed text-ink-soft">
            This account has been suspended by the registrar. If you believe this is
            a mistake, contact the Office of the Registrar.
          </p>
          <form action={signOut} className="mt-6">
            <button className="btn btn-outline">Sign out</button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[260px_minmax(0,1fr)]">
      {/* desktop rail */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-paper-2 px-6 py-7 lg:flex">
        <Wordmark />

        <nav className="mt-12">
          <p className="label">Where to</p>
          <ul className="mt-4 border-t border-line">
            {nav.map((item) => (
              <li key={item.href} className="border-b border-line">
                <Link
                  href={item.href}
                  className="group flex items-center gap-3 py-3 transition hover:text-navy"
                >
                  <span className="font-mono text-[9.5px] tracking-[0.14em] text-gold">
                    {item.index}
                  </span>
                  <span className="text-[13.5px] transition group-hover:translate-x-0.5">
                    {item.label}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {profile.role === "professor" && (
          <Link href="/teach/new" className="btn btn-primary btn-sm mt-6 w-full">
            New section
          </Link>
        )}

        <div className="mt-auto">
          <Link
            href="/settings"
            className="mb-4 flex items-center gap-3 border-t border-line pt-4"
          >
            <span className="grid h-9 w-9 place-items-center border border-line-2 bg-paper font-display text-[13px] text-navy">
              {initials(profile.full_name)}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[13px]">{profile.full_name}</span>
              <span className="label block">{roleLabel}</span>
            </span>
          </Link>
          <form action={signOut}>
            <button className="label link-underline hover:text-red">Sign out</button>
          </form>
        </div>
      </aside>

      <div className="flex min-h-dvh flex-col">
        {/* mobile bar */}
        <header className="sticky top-0 z-40 border-b border-line bg-paper/95 backdrop-blur lg:hidden">
          <div className="flex items-center justify-between px-4 py-3">
            <Wordmark hideSubtitle />
            <div className="flex items-center gap-3">
              <NotificationBell userId={profile.id} />
              <form action={signOut}>
                <button className="grid h-9 w-9 place-items-center border border-line-2 font-display text-[13px] text-navy">
                  {initials(profile.full_name)}
                </button>
              </form>
            </div>
          </div>
          <nav className="no-scrollbar flex gap-4 overflow-x-auto border-t border-line px-4 py-2">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.12em] text-ink-soft"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </header>

        <div className="hidden items-center justify-between border-b border-line px-8 py-3 lg:flex">
          <p className="label">
            {format(new Date(), "EEEE, d MMMM yyyy")} · Quezon City University
          </p>
          <div className="flex items-center gap-3">
            <span className="label">Term {new Date().getMonth() < 6 ? "2" : "1"}</span>
            <NotificationBell userId={profile.id} />
          </div>
        </div>

        <main className="flex-1 px-4 pb-16 pt-6 sm:px-6 lg:px-8 lg:pt-8">
          {children}
        </main>
      </div>
    </div>
  );
}
