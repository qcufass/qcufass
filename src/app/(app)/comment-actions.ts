"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type CommentState = { error?: string; ok?: string } | null;

function text(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export async function addComment(
  _prev: CommentState,
  formData: FormData,
): Promise<CommentState> {
  const classId = text(formData, "class_id");
  const entryId = text(formData, "entry_id");
  const announcementId = text(formData, "announcement_id");
  const body = text(formData, "body");

  if (!body) return { error: "Write something first." };
  if (body.length > 2000) return { error: "Keep it under 2000 characters." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Session expired. Reload the page." };

  const { error } = await supabase.from("comments").insert({
    class_id: classId,
    schedule_entry_id: entryId || null,
    announcement_id: announcementId || null,
    author_id: user.id,
    body,
  });

  if (error) return { error: error.message };

  const { data: cls } = await supabase
    .from("classes")
    .select("code")
    .eq("id", classId)
    .maybeSingle<{ code: string }>();
  if (cls?.code) revalidatePath(`/c/${cls.code}`);

  return { ok: "posted" };
}

export async function deleteComment(formData: FormData) {
  const id = text(formData, "comment_id");
  const code = text(formData, "code");
  const supabase = await createClient();
  await supabase.from("comments").delete().eq("id", id);
  if (code) revalidatePath(`/c/${code}`);
}
