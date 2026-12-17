/* Shows notifications sent by the Agrimika server and opens the right page when tapped. */
self.addEventListener("push", (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch { d = { body: event.data && event.data.text() }; }
  event.waitUntil(
    self.registration.showNotification(d.title || "Agrimika", {
      body: d.body || "",
      icon: "/assets/icons/icon-192x192.png",
      badge: "/assets/icons/icon-192x192.png",
      data: { link: d.link || "/taarifa" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const link = String((event.notification.data && event.notification.data.link) || "/");
  const url = new URL(link, self.location.origin);
  // Only ever open our own pages.
  const target = url.origin === self.location.origin ? url.href : self.location.origin;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (list) => {
      const open = list.find((c) => new URL(c.url).origin === self.location.origin);
      if (!open) return self.clients.openWindow(target);
      await open.focus();
      return open.navigate(target).catch(() => self.clients.openWindow(target));
    }),
  );
});
