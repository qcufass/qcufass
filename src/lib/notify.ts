import type { SupabaseClient } from "@supabase/supabase-js";
import { sendPushToSubs, type PushSub } from "./push";

/**
 * Writes an inbox notification for every enrolled student and pushes to their
 * devices. The RPC verifies that the caller owns the section.
 */
export async function notifyClass(
  supabase: SupabaseClient,
  classId: string,
  payload: { title: string; body?: string; url?: string },
) {
  const { data, error } = await supabase.rpc("notify_class_members", {
    p_class: classId,
    p_title: payload.title,
    p_body: payload.body ?? null,
    p_url: payload.url ?? null,
  });

  if (error) {
    console.error("notify_class_members failed:", error.message);
    return;
  }

  await sendPushToSubs((data ?? []) as PushSub[], payload);
}
