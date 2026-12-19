// v4 · Service worker do Scala AI: notificações de venda (push) mesmo com o app fechado + app instalável
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {}); // necessário para alguns navegadores oferecerem "Instalar app"

self.addEventListener("push", (event) => {
  event.waitUntil((async () => {
    let d = null;
    try { const r = await fetch("/api/push/latest", { credentials: "include", cache: "no-store" }); if (r.ok) d = await r.json(); } catch (e) { /* offline */ }
    const title = (d && d.title) || "VENDA APROVADA";
    const body = (d && d.body) || "Um novo pagamento caiu na sua conta.";
    const tag = (d && d.tag) || "venda";
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    wins.forEach((w) => w.postMessage({ type: "sale", message: body, tag }));
    // Painel aberto na tela: o aviso verde com o som já aparece lá dentro
    if (wins.some((w) => w.visibilityState === "visible")) return;
    await self.registration.showNotification(title, {
      body, tag, renotify: true, silent: false, requireInteraction: false, icon: "/notif/venda.png", badge: "/notif/badge.png",
      vibrate: [180, 80, 180, 80, 420], data: { url: "/financeiro" },
    });
    // número de vendas novas no ícone do app (iPhone com app na Tela de Início, Android e PC)
    try { const n = (self.__badge || 0) + 1; self.__badge = n; if (self.navigator.setAppBadge) await self.navigator.setAppBadge(n); } catch (e) { /* sem suporte */ }
  })());
});

self.addEventListener("message", (e) => { if (e.data && e.data.type === "clear-badge") { self.__badge = 0; try { self.navigator.clearAppBadge && self.navigator.clearAppBadge(); } catch (x) { /* */ } } });

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  self.__badge = 0; try { self.navigator.clearAppBadge && self.navigator.clearAppBadge(); } catch (x) { /* */ }
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const w of wins) { if ("focus" in w) { await w.focus(); if ("navigate" in w) w.navigate(url).catch(() => {}); return; } }
    await self.clients.openWindow(url);
  })());
});
