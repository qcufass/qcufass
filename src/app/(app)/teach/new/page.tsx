import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSessionProfile } from "@/lib/supabase/server";
import { CreateSectionForm } from "./create-form";

export const metadata: Metadata = { title: "New section" };

export default async function NewSectionPage() {
  const session = await getSessionProfile();
  if (!session) redirect("/login");
  if (session.profile.role !== "professor") redirect("/dashboard");

  return (
    <div className="mx-auto max-w-[1040px]">
      <div className="border-b border-ink/70 pb-5">
        <Link href="/teach" className="label link-underline">
          ← My sections
        </Link>
        <h1 className="mt-4 text-[clamp(2rem,4.5vw,3rem)] leading-[0.98]">
          New section
        </h1>
        <p className="mt-3 max-w-[60ch] text-[14px] leading-relaxed text-ink-soft">
          The section is the container for one class: its timetable, roster,
          announcements and comment threads. A six-character join code is generated
          for you once it is created.
        </p>
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="card p-6 sm:p-8">
          <CreateSectionForm />
        </div>

        <aside className="space-y-6">
          <div className="border-t border-ink/70 pt-3">
            <p className="label">Naming convention</p>
            <p className="mt-3 text-[13.5px] leading-relaxed text-ink-soft">
              Use the subject as it appears on the syllabus, then the course code and
              section. Example:{" "}
              <span className="text-ink">Data Structures — CS 210 · BSCS 2-A</span>.
            </p>
          </div>
          <div className="border-t border-line pt-3">
            <p className="label">Who sees it</p>
            <p className="mt-3 text-[13.5px] leading-relaxed text-ink-soft">
              Nobody. A section is invisible until a student enters its code. Draft
              entries stay hidden from students even after they join.
            </p>
          </div>
          <div className="border-t border-line pt-3">
            <p className="label">After creating</p>
            <p className="mt-3 text-[13.5px] leading-relaxed text-ink-soft">
              You land on the section board. Add the weekly entries, then share the
              code on the first day of class.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
