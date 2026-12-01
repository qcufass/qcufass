import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSessionProfile } from "@/lib/supabase/server";
import { PushToggle } from "@/components/push-toggle";
import { signOut } from "@/app/auth/actions";
import { humanDate } from "@/lib/time";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const session = await getSessionProfile();
  if (!session) redirect("/login");

  const { profile } = session;
  const roleLabel =
    profile.role === "professor"
      ? "Faculty"
      : profile.role === "admin"
        ? "Administrator"
        : "Student";

  return (
    <div className="mx-auto max-w-[960px]">
      <header className="border-b border-ink/70 pb-5">
        <p className="label">Account</p>
        <h1 className="mt-3 text-[clamp(2rem,4.4vw,2.9rem)] leading-[0.98]">
          Settings
        </h1>
        <p className="mt-2 text-[13.5px] text-ink-soft">
          {roleLabel} · member since {humanDate(profile.created_at)}
        </p>
      </header>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="card p-6">
          <h2 className="text-[1.4rem] leading-none">Profile</h2>
          <div className="mt-6">
            <ProfileForm profile={profile} />
          </div>
        </div>

        <aside className="space-y-6">
          <div className="card p-5">
            <p className="label">Notifications</p>
            <div className="mt-3">
              <PushToggle userId={session.userId} />
            </div>
          </div>

          <div className="card p-5">
            <p className="label">Session</p>
            <form action={signOut} className="mt-3">
              <button className="btn btn-outline btn-sm w-full">Sign out</button>
            </form>
          </div>
        </aside>
      </div>
    </div>
  );
}
