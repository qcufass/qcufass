"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) output[i] = raw.charCodeAt(i);
  return output;
}

type Status = "checking" | "unsupported" | "off" | "on" | "denied";

export function PushToggle({ userId }: { userId: string }) {
  const [status, setStatus] = useState<Status>("checking");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function check() {
      if (
        typeof window === "undefined" ||
        !("serviceWorker" in navigator) ||
        !("PushManager" in window)
      ) {
        if (active) setStatus("unsupported");
        return;
      }
      if (Notification.permission === "denied") {
        if (active) setStatus("denied");
        return;
      }
      const registration = await navigator.serviceWorker.getRegistration();
      const existing = await registration?.pushManager.getSubscription();
      if (active) setStatus(existing ? "on" : "off");
    }

    check().catch(() => active && setStatus("unsupported"));
    return () => {
      active = false;
    };
  }, []);

  async function enable() {
    setBusy(true);
    setMessage(null);
    try {
      const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!key) {
        setMessage("Push is not configured on this deployment.");
        setBusy(false);
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus("denied");
        setBusy(false);
        return;
      }

      const registration = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;

      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(key),
      });

      const json = subscription.toJSON();
      const supabase = createClient();
      const { error } = await supabase.from("push_subscriptions").upsert(
        {
          user_id: userId,
          endpoint: subscription.endpoint,
          p256dh: json.keys?.p256dh ?? "",
          auth_key: json.keys?.auth ?? "",
          user_agent: navigator.userAgent.slice(0, 240),
        },
        { onConflict: "endpoint" },
      );

      if (error) {
        setMessage(error.message);
        setBusy(false);
        return;
      }

      setStatus("on");
      setMessage("Device alerts are on.");
    } catch {
      setMessage("This browser refused the subscription.");
    }
    setBusy(false);
  }

  async function disable() {
    setBusy(true);
    setMessage(null);
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        const endpoint = subscription.endpoint;
        await subscription.unsubscribe();
        const supabase = createClient();
        await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
      }
      setStatus("off");
      setMessage("Device alerts are off.");
    } catch {
      setMessage("Could not unsubscribe.");
    }
    setBusy(false);
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[13.5px]">Device alerts</p>
          <p className="mt-0.5 text-[11.5px] text-ink-soft">
            {status === "on"
              ? "This device receives push notifications."
              : status === "denied"
                ? "Blocked in browser settings."
                : status === "unsupported"
                  ? "Not supported here. On iPhone, add F.A.S.S to your home screen first."
                  : "Get a push when a professor publishes."}
          </p>
        </div>
        {status === "on" ? (
          <button onClick={disable} disabled={busy} className="btn btn-outline btn-sm shrink-0">
            {busy ? "…" : "Turn off"}
          </button>
        ) : (
          <button
            onClick={enable}
            disabled={busy || status === "checking" || status === "unsupported" || status === "denied"}
            className="btn btn-primary btn-sm shrink-0"
          >
            {busy ? "…" : "Turn on"}
          </button>
        )}
      </div>
      {message && <p className="mt-2 text-[11.5px] text-ink-soft">{message}</p>}
    </div>
  );
}
