"use client";
// Assistente abrindo o painel "clique a clique": um cursor anda até o menu, clica e abre a função pedida.
// Se a função fica dentro de uma área (Marketing & Prospecção, Escritório Virtual), clica na área e depois no item.
import { HUBS } from "@/lib/hubs";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const visible = (el: Element) => { const r = el.getBoundingClientRect(); return r.width > 4 && r.height > 4 && r.bottom > 0 && r.top < window.innerHeight; };
function find(href: string): HTMLElement | null {
  const list = [...document.querySelectorAll<HTMLElement>(`a[href="${CSS.escape(href)}"]`)].filter(visible);
  return list.sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0] ?? null;
}
function cursor(): HTMLDivElement {
  let c = document.getElementById("ai-cursor") as HTMLDivElement | null;
  if (c) return c;
  c = document.createElement("div");
  c.id = "ai-cursor";
  c.innerHTML = `<span style="position:absolute;left:-12px;top:-12px;width:24px;height:24px;border-radius:9999px;border:2px solid #34d399;opacity:0" data-ring></span><svg width="30" height="30" viewBox="0 0 24 24" style="filter:drop-shadow(0 2px 4px rgba(0,0,0,.55))"><path d="M4 2l15 9-6.5 1.6L16 20l-3 1.4-3.4-7.3L4 18z" fill="#fff" stroke="#111" stroke-width="1.2" stroke-linejoin="round"/></svg>`;
  Object.assign(c.style, { position: "fixed", zIndex: "2147483600", pointerEvents: "none", left: `${window.innerWidth - 120}px`, top: `${window.innerHeight - 60}px`, transition: "left .7s cubic-bezier(.4,0,.2,1), top .7s cubic-bezier(.4,0,.2,1), opacity .3s", opacity: "0" });
  document.body.appendChild(c);
  return c;
}
async function clickOn(el: HTMLElement) {
  const c = cursor();
  el.scrollIntoView({ block: "nearest", behavior: "smooth" });
  await sleep(150);
  const r = el.getBoundingClientRect();
  c.style.opacity = "1";
  c.style.left = `${r.left + Math.min(r.width * 0.5, 60)}px`;
  c.style.top = `${r.top + r.height * 0.55}px`;
  await sleep(750);
  const ring = c.querySelector<HTMLElement>("[data-ring]");
  if (ring) ring.animate([{ transform: "scale(.4)", opacity: 0.9 }, { transform: "scale(2.2)", opacity: 0 }], { duration: 550 });
  const prev = el.style.outline;
  el.style.outline = "2px solid #34d399"; el.style.outlineOffset = "2px";
  setTimeout(() => { el.style.outline = prev; el.style.outlineOffset = ""; }, 900);
  await sleep(350);
}
async function waitFor(fn: () => HTMLElement | null, ms: number) {
  const end = Date.now() + ms;
  while (Date.now() < end) { const el = fn(); if (el) return el; await sleep(120); }
  return null;
}

export async function clickThrough(path: string, push: (p: string) => void) {
  const base = path.split(/[?#]/)[0];
  if (typeof window === "undefined" || window.location.pathname + window.location.search === path) return;
  const hub = Object.values(HUBS).find((h) => h.home !== base && h.items.some((i) => i.href === path || i.href.split("?")[0] === base));
  const direct = find(path) ?? (base !== path ? find(base) : null);
  const first = direct ?? (hub ? find(hub.home) : null);
  if (first) await clickOn(first);
  push(path);
  if (!direct && hub && first) {
    const second = await waitFor(() => find(path) ?? find(base), 3500);
    if (second) await clickOn(second);
  }
  await sleep(300);
  const c = document.getElementById("ai-cursor");
  if (c) c.style.opacity = "0";
}
