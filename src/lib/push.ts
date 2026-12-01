import * as webpush from "web-push";

export type PushSub = { endpoint: string; p256dh: string; auth_key: string };

let configured = false;

function configure() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return false;
  if (!configured) {
    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT || "mailto:registrar@qcu.edu.ph",
      publicKey,
      privateKey,
    );
    configured = true;
  }
  return true;
}

export async function sendPushToSubs(
  subs: PushSub[],
  payload: { title: string; body?: string; url?: string },
) {
  if (subs.length === 0 || !configure()) return;

  const dead: string[] = [];

  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth_key },
          },
          JSON.stringify({
            title: payload.title,
            body: payload.body ?? "",
            url: payload.url ?? "/",
          }),
          { TTL: 3600 },
        );
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) dead.push(sub.endpoint);
      }
    }),
  );

  if (dead.length > 0 && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    const { createClient } = await import("@supabase/supabase-js");
    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY,
      { auth: { persistSession: false } },
    );
    await admin.from("push_subscriptions").delete().in("endpoint", dead);
  }
}
