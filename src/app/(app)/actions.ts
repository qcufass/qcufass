"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type ActionState = { error?: string; ok?: string } | null;

export async function joinClass(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const code = String(formData.get("code") ?? "").trim();
  if (!code) return { error: "Enter the code your professor gave you." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("join_class_by_code", {
    p_code: code,
  });

  if (error) {
    return { error: error.message };
  }

  const row = Array.isArray(data) ? data[0] : data;
  revalidatePath("/dashboard");
  revalidatePath("/calendar");

  if (row?.class_code) {
    redirect(`/c/${row.class_code}`);
  }
  return { ok: "You are in." };
}

export async function leaveClass(formData: FormData) {
  const classId = String(formData.get("class_id") ?? "");
  if (!classId) return;

  const supabase = await createClient();
  await supabase.rpc("leave_class", { p_class: classId });

  revalidatePath("/dashboard");
  revalidatePath("/calendar");
  redirect("/dashboard");
}

export async function markAllRead() {
  const supabase = await createClient();
  await supabase.from("notifications").update({ is_read: true }).eq("is_read", false);
  revalidatePath("/notifications");
  revalidatePath("/dashboard");
}
