// E-book / guia com design profissional: a IA escreve o CONTEÚDO (JSON) e o desenho é sempre este modelo bonito
// (capa com imagem, sumário, capítulos em cartões, passos, dicas, checklist que marca, conclusão e botão de PDF).
export type Ebook = {
  titulo: string; subtitulo: string; autor?: string; cor?: string;
  introducao: string;
  capitulos: { titulo: string; resumo: string; texto: string[]; passos?: string[]; exemplo?: string; dica?: string }[];
  checklist?: string[];
  bonus?: { titulo: string; itens: string[] };
  conclusao: string;
  aviso?: string;
};

const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const hex = (c?: string) => (/^#[0-9a-f]{6}$/i.test(String(c)) ? String(c) : "#6d28d9");

export function renderEbook(e: Ebook, coverUrl?: string) {
  const c = hex(e.cor);
  const caps = (e.capitulos ?? []).slice(0, 12);
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(e.titulo)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;800&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
:root{--c:${c}}*{box-sizing:border-box}body{margin:0;font-family:Inter,system-ui,sans-serif;color:#1f2433;background:#f6f5fb;line-height:1.7;font-size:17px}
.cover{position:relative;min-height:min(92vh,760px);display:flex;align-items:flex-end;color:#fff;overflow:hidden;background:linear-gradient(135deg,var(--c),#0f172a)}
.cover img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.55}
.cover:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(15,23,42,.1) 0%,rgba(15,23,42,.92) 85%)}
.cover .in{position:relative;z-index:1;max-width:880px;margin:0 auto;padding:48px 24px 72px;width:100%}
.tag{display:inline-block;border:1px solid rgba(255,255,255,.5);border-radius:999px;padding:6px 14px;font-size:12px;letter-spacing:.18em;text-transform:uppercase}
h1{font-family:"Playfair Display",serif;font-size:clamp(38px,7vw,72px);line-height:1.05;margin:18px 0 14px}
.cover p{font-size:clamp(17px,2.4vw,22px);opacity:.92;max-width:640px;margin:0}
.wrap{max-width:880px;margin:0 auto;padding:0 20px}
.card{background:#fff;border-radius:24px;box-shadow:0 20px 60px -30px rgba(30,20,80,.35);padding:32px;margin:28px 0}
.toc{display:grid;gap:10px;margin-top:-56px;position:relative;z-index:2}
.toc a{display:flex;gap:14px;align-items:center;background:#fff;border-radius:16px;padding:14px 18px;text-decoration:none;color:inherit;box-shadow:0 10px 30px -20px rgba(30,20,80,.5);border:1px solid #ece9f7}
.toc b{display:inline-flex;width:38px;height:38px;flex:none;align-items:center;justify-content:center;border-radius:12px;background:var(--c);color:#fff}
h2{font-family:"Playfair Display",serif;font-size:clamp(28px,4.5vw,40px);line-height:1.15;margin:6px 0 12px}
.num{color:var(--c);font-weight:700;letter-spacing:.2em;text-transform:uppercase;font-size:13px}
.lead{font-size:19px;color:#4b5068}
.steps{counter-reset:s;list-style:none;padding:0;margin:20px 0}
.steps li{counter-increment:s;position:relative;padding:14px 16px 14px 60px;margin:10px 0;background:#f6f5fb;border-radius:14px}
.steps li:before{content:counter(s);position:absolute;left:14px;top:12px;width:32px;height:32px;border-radius:50%;background:var(--c);color:#fff;font-weight:700;display:flex;align-items:center;justify-content:center}
.box{border-left:4px solid var(--c);background:color-mix(in srgb,var(--c) 8%,#fff);padding:16px 18px;border-radius:0 14px 14px 0;margin:18px 0}
.tip{background:#fff7e6;border-left-color:#f59e0b}
.check label{display:flex;gap:12px;align-items:flex-start;padding:12px 14px;border:1px solid #ece9f7;border-radius:14px;margin:8px 0;cursor:pointer}
.check input{width:22px;height:22px;accent-color:var(--c);flex:none;margin-top:3px}
.check input:checked+span{text-decoration:line-through;color:#8a8fa3}
.bar{height:10px;border-radius:999px;background:#ece9f7;overflow:hidden;margin-top:12px}.bar i{display:block;height:100%;width:0;background:var(--c);transition:width .4s}
.end{text-align:center;background:linear-gradient(135deg,var(--c),#0f172a);color:#fff}
.btn{display:inline-block;margin-top:18px;background:#fff;color:var(--c);font-weight:700;border:0;border-radius:999px;padding:14px 26px;font-size:16px;cursor:pointer}
footer{text-align:center;color:#8a8fa3;font-size:13px;padding:30px 20px 60px}
.reveal{opacity:0;transform:translateY(24px);transition:all .7s}.reveal.on{opacity:1;transform:none}
@media print{.cover{min-height:auto;page-break-after:always}.btn,.toc{display:none}.card{box-shadow:none;page-break-inside:avoid}.reveal{opacity:1;transform:none}}
</style></head><body>
<header class="cover">${coverUrl ? `<img src="${esc(coverUrl)}" alt="">` : ""}<div class="in"><span class="tag">${esc(e.autor || "Guia prático")}</span><h1>${esc(e.titulo)}</h1><p>${esc(e.subtitulo)}</p></div></header>
<main class="wrap">
<nav class="toc">${caps.map((x, i) => `<a href="#c${i + 1}"><b>${i + 1}</b><span><strong>${esc(x.titulo)}</strong><br><small style="color:#6b7085">${esc(x.resumo)}</small></span></a>`).join("")}${e.checklist?.length ? `<a href="#check"><b>✓</b><span><strong>Checklist</strong></span></a>` : ""}</nav>
<section class="card reveal"><div class="num">Introdução</div><p class="lead">${esc(e.introducao).replace(/\n+/g, "</p><p>")}</p></section>
${caps.map((x, i) => `<section class="card reveal" id="c${i + 1}"><div class="num">Capítulo ${i + 1}</div><h2>${esc(x.titulo)}</h2><p class="lead">${esc(x.resumo)}</p>${(x.texto ?? []).map((p) => `<p>${esc(p)}</p>`).join("")}${x.passos?.length ? `<ol class="steps">${x.passos.map((p) => `<li>${esc(p)}</li>`).join("")}</ol>` : ""}${x.exemplo ? `<div class="box"><b>Exemplo prático:</b> ${esc(x.exemplo)}</div>` : ""}${x.dica ? `<div class="box tip"><b>💡 Dica:</b> ${esc(x.dica)}</div>` : ""}</section>`).join("")}
${e.checklist?.length ? `<section class="card reveal check" id="check"><div class="num">Na prática</div><h2>Checklist</h2><div class="bar"><i id="pb"></i></div>${e.checklist.map((t, i) => `<label><input type="checkbox" data-i="${i}"><span>${esc(t)}</span></label>`).join("")}</section>` : ""}
${e.bonus?.itens?.length ? `<section class="card reveal"><div class="num">Bônus</div><h2>${esc(e.bonus.titulo)}</h2><ol class="steps">${e.bonus.itens.map((p) => `<li>${esc(p)}</li>`).join("")}</ol></section>` : ""}
<section class="card end reveal"><h2 style="color:#fff">Agora é com você</h2><p>${esc(e.conclusao)}</p><button class="btn" onclick="print()">Salvar em PDF / imprimir</button></section>
</main>
<footer>${esc(e.aviso || "Conteúdo educativo. Os resultados variam de pessoa para pessoa.")}</footer>
<script>
const io=new IntersectionObserver(es=>es.forEach(x=>x.isIntersecting&&x.target.classList.add("on")),{threshold:.12});document.querySelectorAll(".reveal").forEach(el=>io.observe(el));
const bx=[...document.querySelectorAll(".check input")],pb=document.getElementById("pb");
function upd(){if(pb)pb.style.width=(bx.filter(b=>b.checked).length/Math.max(1,bx.length)*100)+"%"}
bx.forEach(b=>b.addEventListener("change",upd));
</script></body></html>`;
}
