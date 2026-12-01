"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { notifyClass } from "@/lib/notify";
import { dayShort, fmtRange } from "@/lib/time";

export type FormState = { error?: string; ok?: string } | null;

type ClassRef = { id: string; code: string; name: string };

function text(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function refreshClass(code?: string) {
  revalidatePath("/teach");
  revalidatePath("/dashboard");
  revalidatePath("/calendar");
  if (code) revalidatePath(`/c/${code}`);
}

async function classRef(
  supabase: Awaited<ReturnType<typeof createClient>>,
  classId: string,
): Promise<ClassRef | null> {
  const { data } = await supabase
    .from("classes")
    .select("id, code, name")
    .eq("id", classId)
    .maybeSingle<ClassRef>();
  return data ?? null;
}

type EntryInput = {
  title: string;
  day_of_week: number | null;
  event_date: string | null;
  starts_at: string;
  ends_at: string;
  room: string | null;
  delivery: string;
  notes: string | null;
};

function parseEntry(
  formData: FormData,
):
  | { error: string }
  | { value: EntryInput; summary: string } {
  const title = text(formData, "title");
  if (!title) return { error: "Give the entry a title." };

  const kind = text(formData, "kind") === "once" ? "once" : "weekly";
  const start = text(formData, "start");
  const end = text(formData, "end");
  if (!start || !end) return { error: "Set a start and end time." };
  if (end <= start) return { error: "The end time has to be after the start time." };

  const room = text(formData, "room") || null;
  const rawDelivery = text(formData, "delivery");
  const delivery = ["onsite", "online", "hybrid"].includes(rawDelivery)
    ? rawDelivery
    : "onsite";
  const notes = text(formData, "notes") || null;

  let day_of_week: number | null = null;
  let event_date: string | null = null;

  if (kind === "weekly") {
    day_of_week = Number(text(formData, "day"));
    if (!Number.isInteger(day_of_week) || day_of_week < 1 || day_of_week > 7) {
      return { error: "Pick the day of the week." };
    }
  } else {
    event_date = text(formData, "event_date");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(event_date)) {
      return { error: "Pick a date for a one-off entry." };
    }
  }

  const when = day_of_week !== null ? dayShort(day_of_week) : event_date!;
  return {
    value: {
      title,
      day_of_week,
      event_date,
      starts_at: start,
      ends_at: end,
      room,
      delivery,
      notes,
    },
    summary: `${title} · ${when} · ${fmtRange(start, end)}`,
  };
}

/* ------------------------------------------------------------------ sections */

export async function createClass(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const name = text(formData, "name");
  if (!name) return { error: "Give the section a subject name." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Session expired. Sign in again." };

  const { data, error } = await supabase
    .from("classes")
    .insert({
      name,
      course_code: text(formData, "course_code") || null,
      section: text(formData, "section") || null,
      term: text(formData, "term") || null,
      description: text(formData, "description") || null,
      professor_id: user.id,
    })
    .select("code")
    .single<{ code: string }>();

  if (error) return { error: error.message };

  refreshClass(data.code);
  redirect(`/c/${data.code}`);
}

export async function updateSection(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const classId = text(formData, "class_id");
  const name = text(formData, "name");
  if (!name) return { error: "The subject name cannot be empty." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("classes")
    .update({
      name,
      course_code: text(formData, "course_code") || null,
      section: text(formData, "section") || null,
      term: text(formData, "term") || null,
      description: text(formData, "description") || null,
    })
    .eq("id", classId);

  if (error) return { error: error.message };
  refreshClass(text(formData, "code"));
  return { ok: "Section updated." };
}

export async function deleteSection(formData: FormData) {
  const classId = text(formData, "class_id");
  const supabase = await createClient();
  await supabase.from("classes").delete().eq("id", classId);
  refreshClass();
  redirect("/teach");
}

export async function removeMember(formData: FormData) {
  const membershipId = text(formData, "membership_id");
  const code = text(formData, "code");
  const supabase = await createClient();
  await supabase.from("class_members").delete().eq("id", membershipId);
  refreshClass(code);
}

/* -------------------------------------------------------------------- entries */

export async function createEntry(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const classId = text(formData, "class_id");
  const supabase = await createClient();
  const cls = await classRef(supabase, classId);
  if (!cls) return { error: "Section not found." };

  const parsed = parseEntry(formData);
  if ("error" in parsed) return parsed;

  const publish = text(formData, "publish") === "on";
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data, error } = await supabase
    .from("schedule_entries")
    .insert({
      ...parsed.value,
      class_id: classId,
      is_published: publish,
      created_by: user?.id ?? null,
    })
    .select("id")
    .single<{ id: string }>();

  if (error) return { error: error.message };

  if (publish) {
    await notifyClass(supabase, classId, {
      title: `New on the board — ${cls.name}`,
      body: parsed.summary,
      url: `/c/${cls.code}#entry-${data.id}`,
    });
  }

  refreshClass(cls.code);
  return { ok: publish ? "Published. Students were notified." : "Saved as a draft." };
}

export async function updateEntry(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const entryId = text(formData, "entry_id");
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("schedule_entries")
    .select("id, class_id, is_published")
    .eq("id", entryId)
    .maybeSingle<{ id: string; class_id: string; is_published: boolean }>();
  if (!existing) return { error: "Entry not found." };

  const cls = await classRef(supabase, existing.class_id);
  if (!cls) return { error: "Section not found." };

  const parsed = parseEntry(formData);
  if ("error" in parsed) return parsed;

  const publish = text(formData, "publish") === "on";
  const wasPublished = existing.is_published;

  const { error } = await supabase
    .from("schedule_entries")
    .update({ ...parsed.value, is_published: publish })
    .eq("id", entryId);

  if (error) return { error: error.message };

  if (publish && wasPublished) {
    await notifyClass(supabase, existing.class_id, {
      title: `Schedule changed — ${cls.name}`,
      body: parsed.summary,
      url: `/c/${cls.code}#entry-${entryId}`,
    });
  } else if (publish && !wasPublished) {
    await notifyClass(supabase, existing.class_id, {
      title: `New on the board — ${cls.name}`,
      body: parsed.summary,
      url: `/c/${cls.code}#entry-${entryId}`,
    });
  }

  refreshClass(cls.code);
  return { ok: publish ? "Updated. Students were notified." : "Updated as a draft." };
}

export async function publishEntry(formData: FormData) {
  const entryId = text(formData, "entry_id");
  const supabase = await createClient();

  const { data: entry } = await supabase
    .from("schedule_entries")
    .select("id, class_id, title, starts_at, ends_at, day_of_week, event_date")
    .eq("id", entryId)
    .maybeSingle<{
      id: string;
      class_id: string;
      title: string;
      starts_at: string;
      ends_at: string;
      day_of_week: number | null;
      event_date: string | null;
    }>();
  if (!entry) return;

  const { error } = await supabase
    .from("schedule_entries")
    .update({ is_published: true })
    .eq("id", entryId);
  if (error) return;

  const cls = await classRef(supabase, entry.class_id);
  if (cls) {
    await notifyClass(supabase, entry.class_id, {
      title: `New on the board — ${cls.name}`,
      body: `${entry.title} · ${entry.day_of_week ? dayShort(entry.day_of_week) : entry.event_date} · ${fmtRange(entry.starts_at, entry.ends_at)}`,
      url: `/c/${cls.code}#entry-${entry.id}`,
    });
  }

  refreshClass(cls?.code);
}

export async function deleteEntry(formData: FormData) {
  const entryId = text(formData, "entry_id");
  const code = text(formData, "code");
  const supabase = await createClient();
  await supabase.from("schedule_entries").delete().eq("id", entryId);
  refreshClass(code);
}

/* -------------------------------------------------------------- announcements */

export async function createAnnouncement(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const classId = text(formData, "class_id");
  const title = text(formData, "title");
  const body = text(formData, "body");
  if (!title || !body) return { error: "Both a title and a message are required." };

  const supabase = await createClient();
  const cls = await classRef(supabase, classId);
  if (!cls) return { error: "Section not found." };

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { error } = await supabase.from("announcements").insert({
    class_id: classId,
    author_id: user!.id,
    title,
    body,
  });

  if (error) return { error: error.message };

  const excerpt = body.length > 140 ? `${body.slice(0, 140)}…` : body;
  await notifyClass(supabase, classId, {
    title: `${cls.name} — announcement`,
    body: `${title}: ${excerpt}`,
    url: `/c/${cls.code}#announcement-${Date.now()}`,
  });

  refreshClass(cls.code);
  return { ok: "Announcement posted and students notified." };
}

export async function deleteAnnouncement(formData: FormData) {
  const id = text(formData, "announcement_id");
  const code = text(formData, "code");
  const supabase = await createClient();
  await supabase.from("announcements").delete().eq("id", id);
  refreshClass(code);
}
