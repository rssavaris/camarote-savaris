// Service worker do admin do Camarote: só recebe notificações push.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { titulo: "Camarote Savaris", texto: e.data ? e.data.text() : "" }; }
  e.waitUntil(
    self.registration.showNotification(d.titulo || "Camarote Savaris", {
      body: d.texto || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/badge.png",
      tag: d.tag,
      data: { url: d.url || "/admin" },
    }).then(() =>
      // avisa o admin aberto pra atualizar a lista na hora
      self.clients.matchAll({ type: "window" }).then((cs) => cs.forEach((c) => c.postMessage({ tipo: "aviso", ...d })))
    )
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "/admin";
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => {
      const aberto = cs.find((c) => new URL(c.url).pathname === url);
      return aberto ? aberto.focus() : self.clients.openWindow(url);
    })
  );
});
