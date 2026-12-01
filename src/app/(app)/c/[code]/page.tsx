import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { createClient, getSessionProfile } from "@/lib/supabase/server";
import { EntryEditor, type EditableEntry } from "@/components/entry-editor";
import { CommentThread, type CommentItem } from "@/components/comment-thread";
import { CopyCode } from "@/components/copy-code";
import { ConfirmButton } from "@/components/confirm-button";
import { SectionEditor } from "@/components/section-editor";
import { JoinForm } from "../../join-form";
import { AnnouncementForm } from "./announcement-form";
import { leaveClass } from "../../actions";
import {
  deleteAnnouncement,
  deleteEntry,
  deleteSection,
  publishEntry,
  removeMember,
} from "../../teach/actions";
import {
  dayLong,
  dayShort,
  fmtTime,
  humanDate,
  toMinutes,
} from "@/lib/time";
import type {
  Announcement,
  ClassRow,
  CommentRow,
  Entry,
} from "@/lib/types";

export const metadata: Metadata = { title: "Section" };

type Params = { params: Promise<{ code: string }> };

type RosterRow = {
  id: string;
  joined_at: string;
  status: string;
  student: { id: string; full_name: string } | null;
};

const DELIVERY: Record<string, string> = {
  onsite: "Onsite",
  online: "Online",
  hybrid: "Hybrid",
};

export default async function ClassPage({ params }: Params) {
  const { code: rawCode } = await params;
  const code = rawCode.toUpperCase();

  const session = await getSessionProfile();
  if (!session) redirect(`/login/student`);

  const supabase = await createClient();

  const { data: cls } = await supabase
    .from("classes")
    .select("*")
    .eq("code", code)
    .maybeSingle<ClassRow>();

  // RLS hides the row entirely when the viewer is not a member.
  if (!cls) return <CodeGate code={code} />;

  const isOwner = cls.professor_id === session.userId;
  const isAdmin = session.profile.role === "admin";

  const { data: membership } = await supabase
    .from("class_members")
    .select("id, status")
    .eq("class_id", cls.id)
    .eq("student_id", session.userId)
    .maybeSingle<{ id: string; status: string }>();

  const isMember = membership?.status === "approved";

  if (!isOwner && !isAdmin && !isMember) {
    return <CodeGate code={code} className={cls.name} />;
  }

  const [
    { data: entryRows },
    { data: announcementRows },
    { data: commentRows },
    { data: rosterRows },
    { data: professor },
  ] = await Promise.all([
    supabase.from("schedule_entries").select("*").eq("class_id", cls.id),
    supabase
      .from("announcements")
      .select("*")
      .eq("class_id", cls.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("comments")
      .select(
        "id, class_id, schedule_entry_id, announcement_id, author_id, body, created_at, author:profiles(id, full_name, role)",
      )
      .eq("class_id", cls.id)
      .order("created_at", { ascending: true }),
    isOwner || isAdmin
      ? supabase
          .from("class_members")
          .select("id, joined_at, status, student:profiles(id, full_name)")
          .eq("class_id", cls.id)
          .eq("status", "approved")
          .order("joined_at", { ascending: true })
      : Promise.resolve({ data: [] as RosterRow[] }),
    supabase
      .from("profiles")
      .select("full_name, department")
      .eq("id", cls.professor_id)
      .maybeSingle<{ full_name: string; department: string | null }>(),
  ]);

  const entries = (entryRows ?? []) as Entry[];
  const announcements = (announcementRows ?? []) as Announcement[];
  const roster = (rosterRows ?? []) as RosterRow[];
  const comments = (commentRows ?? []) as unknown as CommentRow[];

  const toItem = (c: CommentRow): CommentItem => ({
    id: c.id,
    body: c.body,
    created_at: c.created_at,
    author_id: c.author_id,
    author_name: c.author?.full_name ?? "Member",
    author_role: c.author?.role ?? "student",
  });

  const entryComments = new Map<string, CommentItem[]>();
  const announcementComments = new Map<string, CommentItem[]>();
  for (const c of comments) {
    if (c.schedule_entry_id) {
      const list = entryComments.get(c.schedule_entry_id) ?? [];
      list.push(toItem(c));
      entryComments.set(c.schedule_entry_id, list);
    }
    if (c.announcement_id) {
      const list = announcementComments.get(c.announcement_id) ?? [];
      list.push(toItem(c));
      announcementComments.set(c.announcement_id, list);
    }
  }

  const weekly = entries
    .filter((e) => e.day_of_week !== null)
    .sort(
      (a, b) =>
        (a.day_of_week as number) - (b.day_of_week as number) ||
        toMinutes(a.starts_at) - toMinutes(b.starts_at),
    );

  const oneOff = entries
    .filter((e) => e.event_date !== null)
    .sort((a, b) => (a.event_date ?? "").localeCompare(b.event_date ?? ""));

  const dayGroups = new Map<number, Entry[]>();
  for (const entry of weekly) {
    const day = entry.day_of_week as number;
    const list = dayGroups.get(day) ?? [];
    list.push(entry);
    dayGroups.set(day, list);
  }

  const canPost = isOwner || isMember || isAdmin;

  return (
    <div className="mx-auto max-w-[1220px]">
      <header className="border-b border-ink/70 pb-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <Link href={isOwner || isAdmin ? "/teach" : "/dashboard"} className="label link-underline">
              ← Back
            </Link>
            <span className="label text-ink">{cls.code}</span>
            {cls.section && <span className="chip">{cls.section}</span>}
            {cls.term && <span className="chip">{cls.term}</span>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isOwner && <CopyCode code={cls.code} />}
            {!isOwner && isMember && (
              <form action={leaveClass}>
                <input type="hidden" name="class_id" value={cls.id} />
                <ConfirmButton
                  message="Leave this section? You will need the code again to rejoin."
                  className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-soft hover:text-red"
                >
                  Leave section
                </ConfirmButton>
              </form>
            )}
          </div>
        </div>

        <h1 className="mt-4 text-[clamp(2rem,4.4vw,3.1rem)] leading-[0.98]">
          {cls.name}
        </h1>
        <p className="mt-2 text-[13.5px] text-ink-soft">
          {[cls.course_code, professor?.full_name, professor?.department]
            .filter(Boolean)
            .join(" · ")}
          {!isOwner && isMember && " · you are enrolled"}
        </p>
      </header>

      <div className="mt-6 grid gap-8 xl:grid-cols-[minmax(0,1fr)_336px]">
        <div className="min-w-0">
          <section>
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-2">
              <h2 className="text-[1.6rem] leading-none">Timetable</h2>
              <div className="flex items-center gap-4">
                <span className="label">{entries.length} entries</span>
                {isOwner && <EntryEditor classId={cls.id} />}
              </div>
            </div>

            {entries.length === 0 && (
              <p className="py-8 text-[13.5px] text-ink-soft">
                Nothing on this board yet.
                {isOwner ? " Add the first weekly entry above." : ""}
              </p>
            )}

            {[...dayGroups.entries()].map(([day, list]) => (
              <div key={day} className="mt-6 first:mt-4">
                <div className="flex items-center gap-3">
                  <p className="label">{dayLong(day)}</p>
                  <span className="h-px flex-1 bg-line" />
                  <span className="font-mono text-[9.5px] text-ink-soft">
                    {list.length}
                  </span>
                </div>
                {list.map((entry) => (
                  <EntryRow
                    key={entry.id}
                    entry={entry}
                    classId={cls.id}
                    code={cls.code}
                    isOwner={isOwner}
                    currentUserId={session.userId}
                    comments={entryComments.get(entry.id) ?? []}
                    canPost={canPost}
                  />
                ))}
              </div>
            ))}

            {oneOff.length > 0 && (
              <div className="mt-8">
                <div className="flex items-center gap-3">
                  <p className="label">Dated</p>
                  <span className="h-px flex-1 bg-line" />
                </div>
                {oneOff.map((entry) => (
                  <EntryRow
                    key={entry.id}
                    entry={entry}
                    classId={cls.id}
                    code={cls.code}
                    isOwner={isOwner}
                    currentUserId={session.userId}
                    comments={entryComments.get(entry.id) ?? []}
                    canPost={canPost}
                  />
                ))}
              </div>
            )}
          </section>

          <section className="mt-12">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-2">
              <h2 className="text-[1.6rem] leading-none">Announcements</h2>
              {isOwner && <AnnouncementForm classId={cls.id} />}
            </div>

            {announcements.length === 0 ? (
              <p className="py-6 text-[13.5px] text-ink-soft">
                No announcements yet.
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {announcements.map((a) => (
                  <li
                    key={a.id}
                    id={`announcement-${a.id}`}
                    className="scroll-mt-28 py-5"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-[16px] leading-tight">{a.title}</h3>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-[10px] text-ink-soft">
                          {humanDate(a.created_at)}
                        </span>
                        {isOwner && (
                          <form action={deleteAnnouncement}>
                            <input type="hidden" name="announcement_id" value={a.id} />
                            <input type="hidden" name="code" value={cls.code} />
                            <ConfirmButton
                              message="Delete this announcement?"
                              className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-ink-soft hover:text-red"
                            >
                              Delete
                            </ConfirmButton>
                          </form>
                        )}
                      </div>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-[13.5px] leading-relaxed text-ink/85">
                      {a.body}
                    </p>
                    <CommentThread
                      classId={cls.id}
                      code={cls.code}
                      announcementId={a.id}
                      comments={announcementComments.get(a.id) ?? []}
                      currentUserId={session.userId}
                      canPost={canPost}
                      canModerate={isOwner || isAdmin}
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          {isOwner && (
            <div className="card p-5">
              <p className="label">Join code</p>
              <p className="mt-2 font-mono text-[26px] tracking-[0.24em]">{cls.code}</p>
              <p className="mt-3 text-[12px] leading-relaxed text-ink-soft">
                Give this to your students once. Anyone with the code joins
                immediately — remove a name from the roster if someone should not be
                here.
              </p>
            </div>
          )}

          {isOwner && (
            <div className="card p-5">
              <div className="flex items-baseline justify-between">
                <p className="label">Roster</p>
                <span className="label">{roster.length} students</span>
              </div>
              {roster.length === 0 ? (
                <p className="mt-4 text-[12.5px] text-ink-soft">
                  No one has joined yet.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-line">
                  {roster.map((row) => (
                    <li key={row.id} className="flex items-center gap-2 py-2.5">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px]">
                          {row.student?.full_name ?? "Student"}
                        </span>
                        <span className="font-mono text-[9.5px] text-ink-soft">
                          joined {humanDate(row.joined_at)}
                        </span>
                      </span>
                      <form action={removeMember}>
                        <input type="hidden" name="membership_id" value={row.id} />
                        <input type="hidden" name="code" value={cls.code} />
                        <ConfirmButton
                          message={`Remove ${row.student?.full_name ?? "this student"} from the section?`}
                          className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-soft hover:text-red"
                        >
                          Remove
                        </ConfirmButton>
                      </form>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="card p-5">
            <p className="label">About</p>
            {cls.description ? (
              <p className="mt-2 whitespace-pre-wrap text-[13px] leading-relaxed text-ink/85">
                {cls.description}
              </p>
            ) : (
              <p className="mt-2 text-[12.5px] text-ink-soft">
                No description on file.
              </p>
            )}
            <dl className="mt-4 space-y-2 border-t border-line pt-3 text-[12px]">
              <div className="flex justify-between gap-3">
                <dt className="text-ink-soft">Course</dt>
                <dd>{cls.course_code ?? "—"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-soft">Section</dt>
                <dd>{cls.section ?? "—"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-soft">Term</dt>
                <dd className="text-right">{cls.term ?? "—"}</dd>
              </div>
            </dl>

            {isOwner && (
              <div className="mt-4 space-y-4 border-t border-line pt-3">
                <SectionEditor
                  classId={cls.id}
                  code={cls.code}
                  name={cls.name}
                  courseCode={cls.course_code}
                  section={cls.section}
                  term={cls.term}
                  description={cls.description}
                />
                <form action={deleteSection}>
                  <input type="hidden" name="class_id" value={cls.id} />
                  <ConfirmButton
                    message="Delete this section permanently? Timetables, comments and the roster go with it."
                    className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-red/80 hover:text-red"
                  >
                    Delete section
                  </ConfirmButton>
                </form>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

function EntryRow({
  entry,
  classId,
  code,
  isOwner,
  currentUserId,
  comments,
  canPost,
}: {
  entry: Entry;
  classId: string;
  code: string;
  isOwner: boolean;
  currentUserId: string;
  comments: CommentItem[];
  canPost: boolean;
}) {
  const editable: EditableEntry = {
    id: entry.id,
    title: entry.title,
    day_of_week: entry.day_of_week,
    event_date: entry.event_date,
    starts_at: entry.starts_at,
    ends_at: entry.ends_at,
    room: entry.room,
    delivery: entry.delivery,
    notes: entry.notes,
    is_published: entry.is_published,
  };

  return (
    <article
      id={`entry-${entry.id}`}
      className="scroll-mt-28 border-b border-line py-5"
    >
      <div className="flex gap-4">
        <div className="w-[86px] shrink-0">
          <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink-soft">
            {entry.day_of_week ? dayShort(entry.day_of_week) : "Once"}
          </p>
          <p className="mt-1 font-mono text-[11.5px] leading-tight">
            {fmtTime(entry.starts_at)}
          </p>
          <p className="font-mono text-[11.5px] leading-tight text-ink-soft">
            {fmtTime(entry.ends_at)}
          </p>
          {entry.event_date && (
            <p className="mt-1 font-mono text-[9.5px] text-gold">
              {humanDate(entry.event_date)}
            </p>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h3 className="text-[16px] leading-tight">{entry.title}</h3>
            <div className="flex flex-wrap items-center gap-2">
              {!entry.is_published && (
                <span className="chip border-red/40 text-red">Draft</span>
              )}
              <span className="chip">{DELIVERY[entry.delivery] ?? entry.delivery}</span>
              {entry.room && <span className="chip">{entry.room}</span>}
            </div>
          </div>

          {entry.notes && (
            <p className="mt-2 whitespace-pre-wrap text-[13px] leading-relaxed text-ink/80">
              {entry.notes}
            </p>
          )}

          <CommentThread
            classId={classId}
            code={code}
            entryId={entry.id}
            comments={comments}
            currentUserId={currentUserId}
            canPost={canPost}
            canModerate={isOwner}
          />

          {isOwner && (
            <div className="mt-2 flex flex-wrap items-center gap-4">
              <EntryEditor classId={classId} entry={editable} variant="edit" />
              {!entry.is_published && (
                <form action={publishEntry}>
                  <input type="hidden" name="entry_id" value={entry.id} />
                  <button className="font-mono text-[10px] uppercase tracking-[0.12em] text-navy hover:underline">
                    Publish
                  </button>
                </form>
              )}
              <form action={deleteEntry}>
                <input type="hidden" name="entry_id" value={entry.id} />
                <input type="hidden" name="code" value={code} />
                <ConfirmButton
                  message="Remove this entry from the board?"
                  className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-soft hover:text-red"
                >
                  Delete
                </ConfirmButton>
              </form>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

function CodeGate({ code, className }: { code: string; className?: string }) {
  return (
    <div className="mx-auto max-w-[560px] py-16">
      <p className="label">Section access</p>
      <h1 className="mt-4 text-[clamp(2rem,5vw,2.9rem)] leading-[1]">
        {className ?? "Enter the code to open this board."}
      </h1>
      <p className="mt-4 text-[14px] leading-relaxed text-ink-soft">
        F.A.S.S does not publish section schedules publicly. If your professor gave
        you this code, enter it below and the board opens immediately.
      </p>
      <div className="card mt-8 p-6">
        <JoinForm defaultCode={code} submitLabel="Open board" />
      </div>
      <Link href="/dashboard" className="label link-underline mt-6 inline-block">
        ← Back to my board
      </Link>
    </div>
  );
}
