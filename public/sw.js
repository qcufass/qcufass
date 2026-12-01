/* QCU F.A.S.S — service worker for web push only. */

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "QCU F.A.S.S", body: event.data ? event.data.text() : "" };
  }

  const title = data.title || "QCU F.A.S.S";
  const options = {
    body: data.body || "Your board has been updated.",
    icon: "/images/qcu.jpg",
    badge: "/images/qcu.jpg",
    tag: "fass-schedule",
    renotify: true,
    data: { url: data.url || "/" },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || "/";

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windows) => {
        for (const client of windows) {
          const url = new URL(client.url);
          if (url.origin === self.location.origin) {
            client.navigate(target);
            return client.focus();
          }
        }
        return self.clients.openWindow(target);
      }),
  );
});
