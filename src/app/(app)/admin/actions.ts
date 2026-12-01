"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

function text(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export async function setRole(formData: FormData) {
  const userId = text(formData, "user_id");
  const role = text(formData, "role");
  if (!["student", "professor", "admin"].includes(role)) return;

  const supabase = await createClient();
  await supabase.rpc("admin_set_role", { p_user: userId, p_role: role });
  revalidatePath("/admin");
}

export async function setSuspended(formData: FormData) {
  const userId = text(formData, "user_id");
  const suspended = text(formData, "suspended") === "true";

  const supabase = await createClient();
  await supabase.rpc("admin_set_suspended", {
    p_user: userId,
    p_suspended: suspended,
  });
  revalidatePath("/admin");
}
