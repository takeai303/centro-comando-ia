// Extensão do Chrome "Scala AI – Captura do Google Maps": roda no computador do cliente, rola a lista do Maps
// e manda as empresas (nome, telefone, nota, endereço e se tem site) para a Prospecção do painel.
// Cada conta baixa a extensão já configurada com o endereço do painel e um token próprio.
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { getConfig, saveSettings, appUrl } from "./settings";
import { currentOrgId } from "./context";
import { makeZip } from "./zip";

export async function mapsToken(regenerate = false) {
  const cfg = await getConfig();
  if (cfg.MAPS_EXT_TOKEN && !regenerate) return cfg.MAPS_EXT_TOKEN;
  const token = `${currentOrgId()}.${randomBytes(18).toString("base64url")}`;
  await saveSettings({ MAPS_EXT_TOKEN: token });
  return token;
}

const MATCHES = ["https://www.google.com/maps/*", "https://www.google.com.br/maps/*", "https://maps.google.com/*", "https://maps.google.com.br/*"];

const BG = `importScripts("config.js");
chrome.runtime.onMessage.addListener((m, _s, reply) => {
  if (m && m.type === "send") {
    fetch(SCALA.url + "/api/public/maps-capture", { method: "POST", headers: { "Content-Type": "application/json", "x-scala-token": SCALA.token }, body: JSON.stringify(m.payload) })
      .then((r) => r.json().catch(() => ({ error: "Resposta inválida do painel (" + r.status + ")" })))
      .then(reply).catch((e) => reply({ error: String(e) }));
    return true;
  }
});
`;

const CONTENT = `(() => {
  if (window.__scalaMaps) return; window.__scalaMaps = 1;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let running = false;
  const box = document.createElement("div");
  box.innerHTML = '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><b style="font-size:14px">Scala AI · Captura do Maps</b><button id="sc-min" style="border:0;background:none;color:#fff;font-size:18px;cursor:pointer">–</button></div>'
    + '<div id="sc-body"><p style="margin:6px 0 8px;font-size:12px;opacity:.85">1) Pesquise no Maps (ex.: farmácia em Aracaju). 2) Clique em Capturar.</p>'
    + '<label style="font-size:12px">Quantas empresas: <input id="sc-lim" type="number" value="100" min="5" max="500" style="width:70px;border-radius:6px;border:0;padding:3px 6px;color:#0b1a2e"></label>'
    + '<label style="display:flex;gap:6px;align-items:flex-start;margin:8px 0;font-size:12px"><input id="sc-site" type="checkbox" checked> Criar prévia de site para quem NÃO tem site</label>'
    + '<button id="sc-go" style="width:100%;border:0;border-radius:10px;padding:9px;font-weight:800;cursor:pointer;background:#1FBF73;color:#0b1a2e">Capturar</button>'
    + '<div id="sc-st" style="margin-top:8px;font-size:12px;line-height:1.4"></div></div>';
  Object.assign(box.style, { position: "fixed", right: "16px", bottom: "16px", zIndex: 2147483647, width: "260px", background: "#0B1A2E", color: "#fff", borderRadius: "16px", padding: "12px 14px", boxShadow: "0 12px 40px rgba(0,0,0,.35)", fontFamily: "Arial, sans-serif", border: "2px solid #1FBF73" });
  document.body.appendChild(box);
  const $ = (id) => box.querySelector("#" + id);
  const status = (t) => { $("sc-st").innerHTML = t; };
  $("sc-min").onclick = () => { const b = $("sc-body"); b.style.display = b.style.display === "none" ? "" : "none"; };

  function parseCard(a) {
    const card = a.parentElement || a;
    const name = (a.getAttribute("aria-label") || "").trim();
    const href = a.href || "";
    const placeId = (href.match(/!19s(ChIJ[\\w-]+)/) || [])[1] || "";
    const txt = card.innerText || "";
    const phone = (txt.match(/\\(?\\d{2}\\)?\\s?9?\\d{4}[-\\s]?\\d{4}/) || [])[0] || "";
    let rating = null, ratingCount = null;
    const r = card.querySelector('span[role="img"][aria-label]');
    if (r) {
      const l = r.getAttribute("aria-label") || "";
      const m = l.match(/([\\d]+[,.]?\\d*)\\s*estrela/i); if (m) rating = parseFloat(m[1].replace(",", "."));
      const c = l.match(/([\\d.]+)\\s*(coment|avalia|review)/i); if (c) ratingCount = parseInt(c[1].replace(/\\./g, ""), 10);
    }
    const website = [...card.querySelectorAll('a[href^="http"]')].map((x) => x.href).find((h) => !/google\\.|gstatic|goo\\.gl/.test(h)) || "";
    let category = "", address = "";
    for (const line of txt.split("\\n").map((s) => s.trim()).filter(Boolean)) {
      if (!line.includes("·") || category) continue;
      const parts = line.split("·").map((s) => s.trim()).filter(Boolean);
      if (!parts.length || /\\d,\\d|\\(\\d|^(Aberto|Fechado|Fecha|Abre|Open|Closed)/i.test(parts[0]) || /^\\$/.test(parts[0])) continue;
      category = parts[0];
      address = parts.slice(1).find((p) => !/^(Aberto|Fechado|Fecha|Abre|Open|Closed)/i.test(p) && !/\\(\\d{2}\\)/.test(p)) || "";
    }
    const ll = href.match(/!3d(-?\\d+\\.\\d+)!4d(-?\\d+\\.\\d+)/);
    return { name, phone, rating, ratingCount, category, address, website, placeId, url: href.split("?")[0], lat: ll ? Number(ll[1]) : null, lng: ll ? Number(ll[2]) : null };
  }

  function send(payload) { return new Promise((res) => chrome.runtime.sendMessage({ type: "send", payload }, (r) => res(r || { error: "Sem resposta" }))); }

  $("sc-go").onclick = async () => {
    if (running) { running = false; $("sc-go").textContent = "Capturar"; return; }
    const feed = document.querySelector('div[role="feed"]');
    if (!feed) { status("⚠️ Pesquise primeiro no Google Maps (ex.: <b>farmácia em Aracaju</b>) e espere a lista aparecer à esquerda."); return; }
    running = true; $("sc-go").textContent = "Parar";
    const limit = Math.max(5, Math.min(500, Number($("sc-lim").value) || 100));
    const seen = new Map(); let still = 0;
    while (running && seen.size < limit) {
      for (const a of feed.querySelectorAll('a.hfpxzc, a[href*="/maps/place/"]')) {
        if (seen.size >= limit) break;
        const k = (a.href || "").split("?")[0];
        if (!k || seen.has(k)) continue;
        const d = parseCard(a); if (d.name) seen.set(k, d);
      }
      status("🔎 Empresas encontradas: <b>" + seen.size + "</b> de " + limit + "…");
      const before = feed.scrollHeight;
      feed.scrollTo(0, feed.scrollHeight);
      await sleep(1600 + Math.random() * 1600);
      if (feed.scrollHeight === before) { still++; if (still >= 3 || /final da lista|end of the list/i.test(feed.innerText)) break; } else still = 0;
    }
    const items = [...seen.values()];
    const query = (document.querySelector("#searchboxinput") || {}).value || "";
    const createSites = $("sc-site").checked;
    let leads = 0, sites = 0, errors = "", withPhone = 0, buf = [];
    const flush = async () => {
      if (!buf.length) return;
      const r = await send({ query, createSites, items: buf }); buf = [];
      if (r.error) { errors = r.error; running = false; return; }
      leads += r.leads || 0; sites += r.sites || 0;
    };
    running = true;
    for (let i = 0; i < items.length && running; i++) {
      const d = items[i];
      status("📞 Abrindo cada empresa para pegar o telefone: <b>" + (i + 1) + "</b> de " + items.length + " · com telefone: <b>" + withPhone + "</b><br><span style=opacity:.7>Não mexa no Maps enquanto isso.</span>");
      try {
      if (!d.phone || !d.website || createSites) {
        const a = [...document.querySelectorAll('a.hfpxzc, a[href*="/maps/place/"]')].find((x) => (x.href || "").split("?")[0] === d.url);
        if (a) {
          const titleNow = () => { const h = document.querySelector("h1.DUwDvf") || document.querySelector('div[role="main"] h1'); return h ? h.innerText.trim() : ""; };
          const before = titleNow();
          a.scrollIntoView({ block: "center" }); a.click();
          // Espera o painel da empresa abrir (título mudou ou bate com o nome) – no máximo ~3 s
          const want = (d.name || "").toLowerCase();
          for (let t = 0; t < 15; t++) {
            await sleep(200);
            const now = titleNow();
            if (now && (now.toLowerCase() === want || (now !== before && t >= 2))) break;
          }
          await sleep(350 + Math.random() * 300);
          const ph = document.querySelector('[data-item-id^="phone:tel:"]');
          if (ph) d.phone = (ph.getAttribute("data-item-id") || "").replace("phone:tel:", "");
          const w = document.querySelector('a[data-item-id="authority"]');
          if (w && w.href) d.website = w.href;
          const ad = document.querySelector('button[data-item-id="address"]');
          if (ad) d.address = ((ad.getAttribute("aria-label") || ad.innerText || "").replace(/^Endere[çc]o:\\s*/i, "")).trim() || d.address;
          // Fotos do Google Meu Negócio (até 6, a 1ª costuma ser a capa/logo) para a prévia do site
          if (createSites && !d.website) {
            const mains = [...document.querySelectorAll('div[role="main"]')];
            const main = mains.find((m) => (m.getAttribute("aria-label") || "").trim().toLowerCase() === want) || mains.find((m) => m.querySelector("h1.DUwDvf") && !m.querySelector('div[role="feed"]'));
            if (main) {
              const sc = main.querySelector('div.m6QErb.DxyBCb') || main;
              try { sc.scrollBy(0, 900); await sleep(400); sc.scrollBy(0, -900); } catch (e) {}
              const seenP = new Set();
              d.photos = [...main.querySelectorAll("img")].map((im) => im.currentSrc || im.src || "")
                .filter((u) => /googleusercontent\\.com\\/(p\\/|gps-cs|geougc|gps-proxy)/.test(u))
                .map((u) => u.replace(/=[whsk][^\\/]*$/, "=w1200-h900-k-no"))
                .filter((u) => { const k = u.split("=")[0]; if (seenP.has(k)) return false; seenP.add(k); return true; })
                .slice(0, 6);
            }
          }
        }
      }
      } catch (e) { /* uma empresa com erro não para a captura */ }
      if (d.phone) withPhone++;
      buf.push(d);
      if (buf.length >= (createSites ? 5 : 20)) { status("📤 Enviando para o painel…"); await flush(); }
    }
    if (!errors) await flush();
    running = false; $("sc-go").textContent = "Capturar";
    status(errors ? "❌ " + errors : "✅ Pronto! <b>" + items.length + "</b> empresas lidas, <b>" + leads + "</b> com telefone foram para o painel (Prospecção Google)" + (createSites ? " e <b>" + sites + "</b> prévias de site criadas (Clientes de Sites)" : "") + ". Nada foi enviado aos clientes.");
  };
})();
`;

export async function buildMapsExtension() {
  const url = appUrl().replace(/\/$/, "");
  const token = await mapsToken();
  const origin = new URL(url).origin;
  const icon = await readFile(path.join(process.cwd(), "src/app/icon.png")).catch(() => null);
  const manifest = {
    manifest_version: 3,
    name: "Scala AI – Captura do Google Maps",
    version: "1.4.0",
    description: "Captura empresas do Google Maps (nome, telefone, nota, endereço e se tem site) direto para a Prospecção do painel Scala AI.",
    background: { service_worker: "bg.js" },
    host_permissions: [`${origin}/*`],
    content_scripts: [{ matches: MATCHES, js: ["content.js"], run_at: "document_idle" }],
    ...(icon ? { icons: { "128": "icon.png" } } : {}),
  };
  const files = [
    { name: "manifest.json", data: JSON.stringify(manifest, null, 2) },
    { name: "config.js", data: `const SCALA = ${JSON.stringify({ url, token })};\n` },
    { name: "bg.js", data: BG },
    { name: "content.js", data: CONTENT },
    ...(icon ? [{ name: "icon.png", data: icon }] : []),
  ];
  return makeZip(files.map((f) => ({ ...f, name: `scala-captura-maps/${f.name}` })));
}
