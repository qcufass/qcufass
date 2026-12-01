import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { createClient, getSessionProfile } from "@/lib/supabase/server";
import { PushToggle } from "@/components/push-toggle";
import { markAllRead } from "../actions";
import { relativeTime } from "@/lib/time";
import type { NotificationRow } from "@/lib/types";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const session = await getSessionProfile();
  if (!session) redirect("/login");

  const supabase = await createClient();
  const { data } = await supabase
    .from("notifications")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  const rows = (data ?? []) as NotificationRow[];
  const unread = rows.filter((r) => !r.is_read).length;

  return (
    <div className="mx-auto max-w-[900px]">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-ink/70 pb-5">
        <div>
          <p className="label">Inbox</p>
          <h1 className="mt-3 text-[clamp(2.1rem,4.5vw,3rem)] leading-[0.98]">
            Notifications
          </h1>
          <p className="mt-2 text-[13.5px] text-ink-soft">
            {unread > 0 ? `${unread} unread` : "All caught up"} · {rows.length} total
          </p>
        </div>
        {unread > 0 && (
          <form action={markAllRead}>
            <button className="btn btn-outline btn-sm">Mark all read</button>
          </form>
        )}
      </header>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <ul className="divide-y divide-line border-y border-line">
          {rows.length === 0 && (
            <li className="py-10 text-[13.5px] text-ink-soft">
              Nothing here yet. When a professor publishes or edits a schedule, the
              notice lands here.
            </li>
          )}
          {rows.map((n) => (
            <li
              key={n.id}
              className={`border-l-2 py-4 pl-4 ${
                n.is_read ? "border-transparent" : "border-navy bg-paper-2"
              }`}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-[14px] leading-snug">
                  {n.url ? (
                    <Link href={n.url} className="transition hover:text-navy hover:underline">
                      {n.title}
                    </Link>
                  ) : (
                    n.title
                  )}
                </p>
                <span className="font-mono text-[10px] text-ink-soft">
                  {relativeTime(n.created_at)}
                </span>
              </div>
              {n.body && (
                <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">{n.body}</p>
              )}
            </li>
          ))}
        </ul>

        <aside className="h-fit space-y-6">
          <div className="card p-5">
            <p className="label">Delivery</p>
            <div className="mt-3">
              <PushToggle userId={session.userId} />
            </div>
            <p className="mt-4 border-t border-line pt-3 text-[11.5px] leading-relaxed text-ink-soft">
              Push requires HTTPS (or localhost) and permission from the browser. The
              inbox above always records every notice, with or without push.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
