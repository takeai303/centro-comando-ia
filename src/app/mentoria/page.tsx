"use client";
// Página de vendas da Mentoria Black Arkan (funil 2): Online (porta de entrada) e Lancha (imersão completa).
// Os botões levam ao checkout da PerfectPay. Vindo do funil da Scala AI (?de=funil), é o upsell 2: mostra o aviso e o "Não, obrigado".
import { RollingPrice } from "@/components/RollingPrice";
import { useEffect, useRef, useState } from "react";
import { Check, CreditCard, Plus, Minus } from "lucide-react";
import { GoogleReviews } from "@/components/GoogleReviews";
import { checkoutLinks } from "@/lib/modules";
import { SitePixel } from "@/components/SitePixel";

/* eslint-disable @next/next/no-img-element */
const ONLINE = "prod_ba_online";
const LANCHA = "prod_ba_lancha";

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500&family=Montserrat:wght@300;400;500;600;700&display=swap');
.ba{background:#060708;color:#e9eaec;font-family:Montserrat,system-ui,sans-serif;overflow-x:hidden}
.ba .serif{font-family:'Cormorant Garamond',Georgia,serif}
.ba .carbon{background-image:radial-gradient(ellipse at 80% 0%,rgba(18,110,95,.18),transparent 55%)}
.ba .metal{background:linear-gradient(180deg,#f4f5f6 0%,#a9adb2 45%,#e6e7e9 60%,#7d8187 100%);-webkit-background-clip:text;background-clip:text;color:transparent}
.ba .soft{background:linear-gradient(90deg,#9ea3a8,#d9dbde);-webkit-background-clip:text;background-clip:text;color:transparent}
.ba .kicker{letter-spacing:.38em;font-size:11px;font-weight:600;text-transform:uppercase;color:#8d949b}
.ba .btn-silver{background:linear-gradient(135deg,#f2f3f5,#b9bdc2 55%,#e8e9eb);color:#0b0c0e;letter-spacing:.2em;font-weight:700;font-size:12px;text-transform:uppercase;padding:18px 34px;display:inline-block;box-shadow:0 10px 30px rgba(255,255,255,.08)}
.ba .btn-line{border:1px solid #cfd2d6;color:#fff;letter-spacing:.2em;font-weight:700;font-size:12px;text-transform:uppercase;padding:17px 34px;display:inline-block}
.ba .btn-green{background:linear-gradient(135deg,#22a874,#16805a);color:#fff;letter-spacing:.2em;font-weight:700;font-size:12px;text-transform:uppercase;padding:20px 34px;display:block;box-shadow:0 14px 40px rgba(34,168,116,.3)}
.ba .card{background:linear-gradient(180deg,#121316,#0b0c0e);border:1px solid #23262a}
.ba .line{border-color:#23262a}
.ba .green{color:#2fd08d}
.ba .dot{display:inline-block;width:8px;height:8px;border-radius:9999px;background:#2fd08d;animation:baPulse 1.6s ease-in-out infinite}
@keyframes baPulse{0%{box-shadow:0 0 0 0 rgba(47,208,141,.7),0 0 10px #2fd08d;opacity:1}60%{box-shadow:0 0 0 9px rgba(47,208,141,0),0 0 18px #2fd08d;opacity:.45}100%{box-shadow:0 0 0 0 rgba(47,208,141,0),0 0 10px #2fd08d;opacity:1}}
.ba .neon{animation:baNeon 2.6s ease-in-out infinite}
@keyframes baNeon{0%,100%{box-shadow:0 0 14px rgba(47,208,141,.35),inset 0 0 10px rgba(47,208,141,.08)}50%{box-shadow:0 0 34px rgba(47,208,141,.75),inset 0 0 18px rgba(47,208,141,.18)}}
.ba .neon-text{animation:baNeonT 2.6s ease-in-out infinite}
@keyframes baNeonT{0%,100%{text-shadow:0 0 6px rgba(47,208,141,.4)}50%{text-shadow:0 0 16px rgba(47,208,141,.95)}}
.ba .spin{animation:baSpin 60s linear infinite;transform-origin:50% 50%}
@keyframes baSpin{to{transform:rotate(360deg)}}
.ba .reveal{opacity:0;transform:translateY(40px);transition:opacity .9s ease,transform .9s ease}
.ba .reveal.on{opacity:1;transform:none}
.ba .car-in{animation:baCar 1.4s cubic-bezier(.2,.8,.2,1) .4s both}
@keyframes baCar{from{opacity:0;transform:translateX(120px) scale(.95)}to{opacity:1;transform:none}}
.ba .float{animation:baFloat 7s ease-in-out infinite}
@keyframes baFloat{0%,100%{transform:translateY(0) rotate(-2deg)}50%{transform:translateY(-14px) rotate(2deg)}}
.ba .bgwatch{-webkit-mask-image:radial-gradient(ellipse 50% 50% at center,#000 62%,transparent 100%);mask-image:radial-gradient(ellipse 50% 50% at center,#000 62%,transparent 100%);position:fixed;left:46%;top:54%;width:min(370px,70vw);transform:translate(-50%,-50%);transition:opacity .4s linear;pointer-events:none;z-index:0;will-change:transform}
.ba .gal img{filter:grayscale(1);transition:filter .5s,transform .5s}
.ba .gal img:hover{filter:none;transform:scale(1.04)}
@media (prefers-reduced-motion:reduce){.ba .spin,.ba .float,.ba .dot,.ba .neon,.ba .neon-text,.ba .car-in{animation:none}.ba .reveal{opacity:1;transform:none}}
.ba .chip{border:1px solid #2c3035;background:#0d0e10;padding:12px 20px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#d5d7da}
`;

function Kicker({ children, center = true }: { children: React.ReactNode; center?: boolean }) {
  return (
    <div className={`flex items-center gap-4 ${center ? "justify-center" : ""}`}>
      {center && <span className="h-px w-12 bg-[#3a3e43]" />}<span className="kicker">{children}</span><span className="h-px w-12 bg-[#3a3e43]" />
    </div>
  );
}

// Mostrador de relógio (desenho próprio) com a logo no centro
function Dial() {
  const ticks = Array.from({ length: 60 }, (_, i) => i);
  const r = (v: number) => Math.round(v * 100) / 100;
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[460px]">
      <svg viewBox="0 0 400 400" className="spin absolute inset-0 h-full w-full">
        <defs>
          <radialGradient id="face" cx="50%" cy="45%" r="60%"><stop offset="0%" stopColor="#15181c" /><stop offset="100%" stopColor="#050607" /></radialGradient>
          <linearGradient id="ring" x1="0" x2="1" y1="0" y2="1"><stop offset="0%" stopColor="#e9eaec" /><stop offset="50%" stopColor="#6f747a" /><stop offset="100%" stopColor="#c9ccd0" /></linearGradient>
        </defs>
        <circle cx="200" cy="200" r="196" fill="none" stroke="url(#ring)" strokeWidth="2" opacity=".7" />
        {ticks.map((i) => {
          const a = (i / 60) * Math.PI * 2; const long = i % 5 === 0;
          const r1 = 186, r2 = long ? 166 : 176; const sn = Math.sin(a), cs = Math.cos(a);
          return <line key={i} x1={r(200 + r1 * sn)} y1={r(200 - r1 * cs)} x2={r(200 + r2 * sn)} y2={r(200 - r2 * cs)} stroke="#c9ccd0" strokeWidth={long ? 2.4 : 1} opacity={long ? .9 : .5} />;
        })}
        {[12, 14, 16, 18, 20, 22, 24, 2, 4, 6, 8, 10].map((n, i) => {
          const a = (i / 12) * Math.PI * 2;
          return <text key={n} x={r(200 + 148 * Math.sin(a))} y={r(205 - 148 * Math.cos(a))} fill="#aeb2b7" fontSize="13" textAnchor="middle" fontFamily="Georgia">{n}</text>;
        })}
        <circle cx="200" cy="200" r="128" fill="url(#face)" stroke="#2a2d31" strokeWidth="3" />
      </svg>
      <img src="/mentoria/drb-bomfim.png" alt="DR Bomfim Corporation Digital" className="absolute left-1/2 top-1/2 w-[52%] -translate-x-1/2 -translate-y-1/2" />
    </div>
  );
}

const QUIZ = [
  { q: "Hoje, como é o seu processo de vendas?", a: ["Vendo no improviso, sem processo definido", "Tenho processo, mas tudo depende de mim", "Tenho equipe e processo estruturados"] },
  { q: "O que mais trava as suas vendas hoje?", a: ["O cliente some depois que recebe o preço", "Não sei responder às objeções sem baixar o preço", "Atraio pouco cliente qualificado"] },
  { q: "Quantas vendas você sente que perde por mês?", a: ["Algumas, e isso já me incomoda", "Muitas: sei que estou deixando dinheiro na mesa", "Não sei medir, e isso é parte do problema"] },
  { q: "Quando quer começar a aplicar a técnica?", a: ["Já na próxima semana", "Neste mês", "Ainda estou só pesquisando"] },
  { q: "Quanto valeria fechar 2 ou 3 vendas a mais por mês?", a: ["Mais do que o investimento na mentoria", "Mudaria o jogo do meu negócio", "Ainda não sei calcular"] },
];

function Quiz() {
  const [i, setI] = useState(0);
  const [late, setLate] = useState(false);
  const done = i >= QUIZ.length;
  return (
    <div className="card relative mx-auto max-w-[700px] p-8 sm:p-10">
      <div className="neon absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#2fd08d] to-transparent" />
      <div className="mb-6 flex justify-center gap-3">{QUIZ.map((_, k) => <span key={k} className={`h-[2px] w-10 ${k <= i ? "bg-[#2fd08d]" : "bg-[#33373c]"}`} />)}</div>
      {!done ? (
        <>
          <div className="kicker text-center !text-[#2fd08d]">Pergunta {i + 1} de {QUIZ.length}</div>
          <h3 className="serif mt-3 text-center text-3xl text-white">{QUIZ[i].q}</h3>
          <div className="mt-7 space-y-3">
            {QUIZ[i].a.map((a, k) => (
              <button key={a} onClick={() => { if (i === 3 && k === 2) setLate(true); setI(i + 1); }} className="block w-full border border-[#2a2d31] bg-[#16181b] px-5 py-4 text-left text-[15px] text-[#e3e5e8] transition hover:border-[#2fd08d] hover:bg-[#1a1d20]">{a}</button>
            ))}
          </div>
        </>
      ) : (
        <div className="text-center">
          <div className="kicker !text-[#2fd08d]">Resultado</div>
          <h3 className="serif mt-3 text-4xl text-white">{late ? "A técnica espera por você." : "Esse é o seu momento."}</h3>
          <p className="mx-auto mt-4 max-w-md text-[15px] leading-7 text-[#a7acb1]">
            {late ? "Quando decidir, a mentoria vai encurtar o seu caminho. Veja os formatos e escolha o que combina com você." : "Pelas suas respostas, a mentoria Black Arkan vai destravar exatamente o que está segurando as suas vendas. Escolha o seu formato."}
          </p>
          <a href="#investimento" className="btn-silver mt-7">Ver os valores</a>
        </div>
      )}
    </div>
  );
}

// Cérebro em nuvem de pontos verde neon girando (canvas), com conexões neurais
function Brain() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const ctx = cv.getContext("2d"); if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const size = () => { const w = cv.clientWidth; cv.width = w * dpr; cv.height = w * 0.8 * dpr; };
    size(); window.addEventListener("resize", size);
    // pontos na superfície de um cérebro: dois hemisférios com dobras, achatado embaixo, cerebelo atrás
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const pts: [number, number, number][] = [];
    for (let i = 0; i < 1500; i++) {
      const u = rnd() * 2 - 1, th = rnd() * Math.PI * 2, r0 = Math.sqrt(1 - u * u);
      let x = r0 * Math.cos(th), y = u, z = r0 * Math.sin(th);
      const fold = 1 + 0.07 * Math.sin(9 * Math.atan2(y, x) + 3 * z) * Math.cos(7 * y + 2 * x);
      x *= 1.3 * fold; y *= 0.95 * fold; z *= 1.0 * fold;
      z += Math.sign(z) * 0.08;
      if (y < -0.25) y = -0.25 + (y + 0.25) * 0.6;
      pts.push([x, y, z]);
    }
    for (let i = 0; i < 260; i++) { // cerebelo
      const u = rnd() * 2 - 1, th = rnd() * Math.PI * 2, r0 = Math.sqrt(1 - u * u);
      pts.push([-0.95 + r0 * Math.cos(th) * 0.42, -0.55 + u * 0.25, r0 * Math.sin(th) * 0.75]);
    }
    for (let i = 0; i < 60; i++) pts.push([-0.3 + rnd() * 0.16, -0.42 - rnd() * 0.3, (rnd() - 0.5) * 0.22]); // tronco
    const links: [number, number][] = [];
    for (let i = 0; i < pts.length && links.length < 900; i += 2) {
      for (let j = i + 1; j < pts.length; j += 7) {
        const dx = pts[i][0] - pts[j][0], dy = pts[i][1] - pts[j][1], dz = pts[i][2] - pts[j][2];
        if (dx * dx + dy * dy + dz * dz < 0.035) { links.push([i, j]); break; }
      }
    }
    let raf = 0, a = 0, visible = true;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !raf) raf = requestAnimationFrame(draw); }, { threshold: 0 });
    io.observe(cv);
    function draw() {
      raf = 0; if (!visible || !ctx || !cv) return;
      a += 0.006;
      const W = cv.width, H = cv.height, sc = W * 0.3, cx = W / 2, cy = H * 0.5;
      ctx.clearRect(0, 0, W, H);
      const ca = Math.cos(a), sa = Math.sin(a), tilt = 0.25, ct = Math.cos(tilt), st = Math.sin(tilt);
      const P = pts.map(([x, y, z]) => { const X = x * ca + z * sa, Z = -x * sa + z * ca; const Y = y * ct - Z * st, Z2 = y * st + Z * ct; const k = 2.8 / (2.8 + Z2); return [cx + X * sc * k, cy - Y * sc * k, Z2] as const; });
      ctx.lineWidth = 0.6 * dpr;
      for (const [i, j] of links) { const p = P[i], q = P[j]; const d = (2 - (p[2] + q[2]) / 2) / 3; ctx.strokeStyle = `rgba(47,208,141,${0.05 + 0.22 * d})`; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); }
      ctx.shadowColor = "#2fd08d"; ctx.shadowBlur = 8 * dpr;
      for (const p of P) { const d = Math.max(0.15, Math.min(1, (1.6 - p[2]) / 2.6)); ctx.fillStyle = `rgba(90,255,180,${d})`; ctx.beginPath(); ctx.arc(p[0], p[1], (0.6 + d * 1.5) * dpr, 0, Math.PI * 2); ctx.fill(); }
      ctx.shadowBlur = 0;
      raf = requestAnimationFrame(draw);
    }
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); io.disconnect(); window.removeEventListener("resize", size); };
  }, []);
  return <canvas ref={ref} className="h-auto w-full" aria-label="Cérebro verde neon girando" />;
}

// Quanto custa continuar perdendo vendas
function LossCalc() {
  const [lost, setLost] = useState(5);
  const [ticket, setTicket] = useState(500);
  const month = lost * ticket;
  const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
  return (
    <div className="neon mx-auto mt-12 max-w-3xl border border-[#1f9d6b] bg-[#0a0f0d] p-8 sm:p-10">
      <div className="kicker text-center !text-[#2fd08d]">Faça a conta</div>
      <h3 className="serif mt-3 text-center text-3xl text-white sm:text-4xl">Quanto você perde deixando a venda escapar?</h3>
      <div className="mt-8 grid gap-6 sm:grid-cols-2">
        <label className="block">
          <span className="text-[13px] text-[#a7acb1]">Vendas que escapam por mês: <b className="text-white">{lost}</b></span>
          <input type="range" min={1} max={40} value={lost} onChange={(e) => setLost(Number(e.target.value))} className="mt-3 w-full accent-[#2fd08d]" />
        </label>
        <label className="block">
          <span className="text-[13px] text-[#a7acb1]">Valor médio de cada venda: <b className="text-white">{brl(ticket)}</b></span>
          <input type="range" min={50} max={10000} step={50} value={ticket} onChange={(e) => setTicket(Number(e.target.value))} className="mt-3 w-full accent-[#2fd08d]" />
        </label>
      </div>
      <div className="mt-8 grid gap-4 text-center sm:grid-cols-2">
        <div className="border border-[#23262a] bg-[#0d0e10] p-5"><div className="kicker">Por mês</div><div className="serif mt-2 text-4xl text-white">{brl(month)}</div></div>
        <div className="border border-[#2fd08d] bg-[#0d1a14] p-5"><div className="kicker !text-[#2fd08d]">Em 12 meses</div><div className="serif neon-text mt-2 text-4xl text-white">{brl(month * 12)}</div></div>
      </div>
      <p className="mt-6 text-center text-[15px] leading-7 text-[#c3c7cb]">Esse é o preço de continuar vendendo no improviso. A mentoria Online custa <b className="text-white">R$ 3.997</b>, uma única vez.</p>
    </div>
  );
}

const FAQ = [
  ["Para quem é a mentoria?", "Para quem vende, atende ou lidera um negócio e quer fechar mais sem depender de sorte: empreendedores, vendedores, prestadores de serviço e infoprodutores."],
  ["Preciso ter experiência em vendas?", "Não. A técnica é explicada do zero e adaptada à sua realidade. Quem já vende acelera; quem está começando aprende do jeito certo."],
  ["Qual a diferença entre os dois planos?", "O Online é a técnica de vendas, a quebra de objeções e o funil de vendas com esteira de produtos, ao vivo e em até 3 horas, com acompanhamento pelo WhatsApp. A Lancha é a imersão completa: um dia inteiro comigo, transporte black, churrasco e drinks, a mentoria de tráfego pago e 12 meses do painel Scala AI."],
  ["O que está incluso na lancha?", "Transporte black buscando e levando você em casa, churrasco, frios, bebidas e drinks por nossa conta, um dia inteiro de mentoria, a mentoria de tráfego pago e 12 meses do painel Scala AI completo."],
  ["O que é o painel Scala AI?", "É a plataforma que atende seus clientes no WhatsApp com IA 24 horas, faz cobranças e prospecção automáticas, organiza o CRM e a agenda. Na Lancha, você leva 12 meses de acesso completo."],
  ["Quem recebe a mentoria de tráfego pago?", "Ela é exclusiva da imersão na Lancha: o sistema de atração de clientes qualificados, com o cliente chegando pré-pronto para comprar direto no seu WhatsApp."],
  ["Funciona para o meu tipo de negócio?", "Sim. A técnica é sobre conduzir a conversa de venda, e isso existe em todo negócio: serviço, loja, clínica, infoproduto, imóvel ou B2B. Na mentoria, eu adapto os roteiros à sua realidade."],
  ["Está caro para mim agora.", "Faça a conta acima: quantas vendas escapam por mês e quanto vale cada uma. Na maioria dos negócios, recuperar 1 ou 2 vendas por mês já paga o investimento. Caro é continuar perdendo."],
  ["Quais as formas de pagamento?", "Pix ou cartão de crédito, pelo checkout seguro do botão do plano escolhido."],
  ["Como agendo a minha experiência?", "Assim que o pagamento é confirmado, você recebe a confirmação por WhatsApp e e-mail, e a nossa equipe te chama para agendar o dia e o horário."],
];

function Faq() {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div className="mx-auto max-w-[740px]">
      {FAQ.map(([q, a], k) => (
        <div key={q} className="border-b line">
          <button onClick={() => setOpen(open === k ? null : k)} className="flex w-full items-center justify-between gap-4 py-6 text-left text-[16px] font-medium text-[#eceef0]">
            {q}{open === k ? <Minus className="h-5 w-5 shrink-0 green" /> : <Plus className="h-5 w-5 shrink-0 green" />}
          </button>
          {open === k && <p className="pb-6 text-[15px] leading-7 text-[#a7acb1]">{a}</p>}
        </div>
      ))}
    </div>
  );
}

export default function Mentoria() {
  const [qs, setQs] = useState("");
  const [funil, setFunil] = useState(false); // veio do funil da Scala AI (depois do upsell/downsell)
  const [gw, setGw] = useState<"kiwify" | "ticto">("kiwify"); // ?gw=ticto: veio do funil da Ticto
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const ref = p.get("ref") || p.get("src") || p.get("utm_source") || "";
    setQs(ref ? `?src=${encodeURIComponent(ref)}` : "");
    setFunil(p.get("de") === "funil");
    if (p.get("gw") === "ticto") setGw("ticto");
  }, []);
  // Checkout na PerfectPay
  const CHECKOUT_LINKS = checkoutLinks(gw);
  const buy = (id: string) => `${id === LANCHA ? CHECKOUT_LINKS.lancha : CHECKOUT_LINKS.online}${qs}`;
  const [shift, setShift] = useState(0);
  useEffect(() => {
    const els = document.querySelectorAll(".ba .reveal");
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("on"); io.unobserve(e.target); } }), { threshold: 0.12 });
    els.forEach((el) => io.observe(el));
    let t = 0;
    const onScroll = () => { if (!t) t = requestAnimationFrame(() => { t = 0; setShift(window.scrollY > 500 ? 600 : 0); }); };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { io.disconnect(); window.removeEventListener("scroll", onScroll); };
  }, []);
  const nav = [["#porque", "Por que agora"], ["#experiencia", "Experiência"], ["#mentor", "Mentor"], ["#momento", "É o seu momento?"]];

  return (
    <div className="ba carbon min-h-screen">
      <style>{CSS}</style>
      <SitePixel event="ViewContent" data={{ content_name: "Mentoria Black Arkan" }} />
      <img src="/mentoria/relogio.jpg" alt="" aria-hidden className="bgwatch" style={{ opacity: shift < 500 ? 0.95 : 0.3 }} />
      <div className="relative z-[1]">
        {funil && (
          <div className="sticky top-0 z-50 bg-[#1f9d6b] px-4 py-2.5 text-center text-[13px] font-bold text-white">
            ✅ Seu pedido da Scala AI está confirmado. Uma última oferta, só para quem acabou de entrar: <a href="#investimento" className="underline">ver valores</a>
          </div>
        )}

      {/* Topo */}
      <header className="sticky top-0 z-40 border-b border-[#1c1e21] bg-[#060708]" style={{ paddingTop: "env(safe-area-inset-top)" }}>
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3">
          <img src="/mentoria/drb-bomfim.png" alt="DR Bomfim" className="h-10 w-auto" />
          <nav className="hidden items-center gap-8 md:flex">
            {nav.map(([h, t]) => <a key={h} href={h} className="text-[12px] font-semibold uppercase tracking-[.2em] text-[#d9dbde] hover:text-white">{t}</a>)}
            <a href="#investimento" className="border border-[#cfd2d6] px-5 py-2.5 text-[12px] font-bold uppercase tracking-[.2em]">Valores</a>
          </nav>
          <a href="#investimento" className="border border-[#cfd2d6] px-4 py-2 text-[11px] font-bold uppercase tracking-[.2em] md:hidden">Valores</a>
        </div>
      </header>

      {/* Hero */}
      <div className="gal mx-auto mt-2 flex max-w-[860px] gap-[6px] overflow-x-auto px-5">
        {([["foto1", 155], ["foto2", 145], ["foto3", 157], ["foto4", 107], ["foto5", 218]] as const).map(([f, w]) => (
          <img key={f} src={`/mentoria/${f}.jpg`} alt="" className="h-[150px] shrink-0 border border-[#2a2d31] object-cover sm:h-[212px] sm:shrink" style={{ width: `${w}px`, flexGrow: w }} />
        ))}
      </div>
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-20 pt-10 lg:grid-cols-[1.1fr_1fr] lg:pt-14">
        <div>
          <div className="flex items-center gap-3"><span className="dot" /><span className="kicker !text-[#c9ccd0]">Mentoria de vendas de alto nível</span></div>
          <div className="serif mt-6 text-3xl tracking-[.5em] text-[#d5d7da] sm:text-4xl">MENTORIA</div>
          <h1 className="serif metal mt-2 text-[76px] font-medium leading-[.95] sm:text-[120px]">BLACK<br />ARKAN</h1>
          <p className="serif mt-6 text-3xl italic text-[#e3e5e8]">Precisão. Presença. Fechamento.</p>
          <p className="mt-5 border-l-2 border-[#2fd08d] pl-4 text-[17px] font-medium leading-7 text-white">Para quem quer outro nível. Eu já cheguei onde você quer chegar, e vou te mostrar o caminho.</p>
          <p className="mt-6 max-w-xl text-[16px] leading-8 text-[#c3c7cb]">
            Para empreendedores que querem vender com mais facilidade, em qualquer modelo de negócio. Aprenda a conduzir a conversa que faz o cliente decidir: o Método Black Arkan de vendas e quebra de objeções, direto com o mentor. Online, ou em um dia inteiro de lancha com churrasco, frios e drinks, tudo por conta da DRB Corporation Digital.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <a href="#momento" className="btn-silver">É o meu momento?</a>
            <a href="#investimento" className="btn-line">Ver valores</a>
          </div>
        </div>
        <div className="relative">
          <div className="relative lg:ml-24"><Dial /></div>
          <div className="car-in relative -mt-10 ml-auto w-[78%] lg:-mt-16">
            <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,rgba(40,180,160,.35),transparent_70%)] blur-2xl" />
            <img src="/mentoria/carro.jpg" alt="Carro de corrida" className="w-full" style={{ maskImage: "radial-gradient(ellipse 50% 50% at center, #000 55%, transparent 100%)", WebkitMaskImage: "radial-gradient(ellipse 50% 50% at center, #000 55%, transparent 100%)" }} />
          </div>
        </div>
      </section>

      {/* Por que agora */}
      <section id="porque" className="reveal mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
        <Kicker>Por que agora</Kicker>
        <h2 className="serif mt-5 text-center text-4xl leading-tight text-white sm:text-6xl">Você já chegou até aqui. <span className="soft">Falta chegar onde quer.</span></h2>
        <p className="mx-auto mt-5 max-w-xl text-center text-[16px] leading-7 text-[#a7acb1]">Se você vende, atende ou lidera um negócio, o que está lendo abaixo provavelmente já faz parte da sua rotina.</p>
        <div className="mt-14 grid border line sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["01", "Onde você está", "Você trabalha, atende, apresenta proposta. O negócio anda, mas o ritmo das vendas depende de dias bons e dias ruins."],
            ["02", "O que trava", "O cliente interessado some. O \"vou pensar\" vira silêncio. O seu produto é bom, mas a conversa não fecha."],
            ["03", "O que custa esperar", "Cada venda perdida é dinheiro, tempo e confiança que não voltam. Em 12 meses, essa conta pesa no caixa e na sua energia."],
            ["04", "Para onde você vai", "Conduzir cada conversa com segurança, ouvir mais \"sim\" e crescer sem depender de sorte. É isso que a mentoria entrega."],
          ].map(([n, t, d]) => (
            <div key={n} className="card border-0 border-b p-7 line sm:border-r lg:border-b-0">
              <div className="serif metal text-6xl">{n}</div>
              <h3 className="serif mt-3 text-2xl text-white">{t}</h3>
              <p className="mt-3 text-[14px] leading-6 text-[#a7acb1]">{d}</p>
              <div className="neon mt-8 h-[2px] w-9 bg-[#2fd08d]" />
            </div>
          ))}
        </div>
        <p className="serif mx-auto mt-16 max-w-3xl text-center text-4xl italic leading-tight text-white">Quem tem a técnica certa não corre mais: chega mais rápido.</p>
      </section>


      {/* O Método Black Arkan: a mente do cliente */}
      <section className="reveal mx-auto grid max-w-6xl items-center gap-10 px-5 py-20 lg:grid-cols-2">
        <div className="relative">
          <div className="absolute inset-0 -z-10 rounded-full bg-[radial-gradient(circle,rgba(47,208,141,.22),transparent_65%)] blur-2xl" />
          <Brain />
        </div>
        <div>
          <div className="flex items-center gap-3"><span className="dot" /><span className="kicker !text-[#2fd08d]">O Método Black Arkan</span></div>
          <h2 className="serif mt-5 text-5xl leading-tight text-white sm:text-6xl">Imagine entrar na <span className="neon-text text-[#2fd08d]">mente do seu cliente</span>.</h2>
          <p className="mt-6 text-[17px] leading-8 text-[#c3c7cb]">Uma técnica capaz de falar com o emocional do cliente a ponto de ele <b className="text-white">implorar para comprar de você</b>. Sem pressão, sem desconto, sem correr atrás.</p>
          <p className="serif mt-6 text-3xl italic text-white">Empresa que não vende, quebra.</p>
          <p className="mt-4 text-[16px] leading-8 text-[#c3c7cb]">E a maioria não quebra por falta de cliente: quebra porque não sabe conduzir quem já chegou até ela.</p>
        </div>
      </section>

      {/* Perguntas que provocam + a conta do que ele perde */}
      <section className="reveal mx-auto max-w-6xl px-5 pb-10 pt-4">
        <Kicker>Seja honesto com você</Kicker>
        <h2 className="serif mt-5 text-center text-5xl leading-tight text-white sm:text-6xl">Quatro perguntas que <span className="soft">mudam o seu caixa</span></h2>
        <div className="mt-14 grid gap-5 md:grid-cols-2">
          {[
            ["S", "Situação", "Hoje, como o seu cliente chega até você?", "Pelo WhatsApp, Instagram, indicação ou na porta da loja. Ele pergunta, você responde, manda o preço... e espera."],
            ["P", "Problema", "O que acontece depois que você manda o preço?", "\"Vou pensar.\" \"Está caro.\" \"Depois te chamo.\" E o silêncio. Não é o seu produto: é a conversa que não conduz o cliente até o sim."],
            ["I", "Implicação", "Quanto essa conversa mal conduzida já te custou?", "Cada cliente que some leva junto o dinheiro, o tempo do atendimento e o anúncio que você pagou. Multiplique por 12 meses: a conta é maior do que parece."],
            ["N", "Necessidade", "E se cada conversa terminasse em fechamento?", "Mesmo cliente, mesmo produto, mesmo preço. Só que agora você sabe exatamente o que perguntar, quando apresentar o valor e como responder cada objeção."],
          ].map(([l, , q, d]) => (
            <div key={l} className="card relative overflow-hidden p-8">
              <span className="dot" />
              <h3 className="serif mt-4 text-3xl leading-snug text-white">{q}</h3>
              <p className="mt-3 text-[15px] leading-7 text-[#a7acb1]">{d}</p>
            </div>
          ))}
        </div>
        <LossCalc />
      </section>

      {/* Para quem é: todo modelo de negócio */}
      <section className="reveal mx-auto max-w-6xl px-5 py-20">
        <Kicker>Para quem é</Kicker>
        <h2 className="serif mt-5 text-center text-5xl leading-tight text-white sm:text-6xl">Serve para <span className="soft">todo modelo de negócio</span></h2>
        <p className="mx-auto mt-4 max-w-2xl text-center text-[16px] leading-7 text-[#a7acb1]">Se você precisa convencer alguém a comprar, a técnica funciona. O que muda é o produto; a conversa que faz o cliente decidir é a mesma.</p>
        <div className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {["Prestadores de serviço", "Lojas físicas e e-commerce", "Clínicas, consultórios e estética", "Infoprodutores e mentores", "Imobiliárias e corretores", "Empresas B2B e consultorias", "Autônomos e profissionais liberais", "Equipes comerciais e SDRs"].map((t) => (
            <div key={t} className="flex items-center gap-3 border border-[#23262a] bg-[#0d0e10] px-5 py-4 text-[14px] text-[#e3e5e8]"><Check className="h-4 w-4 shrink-0 green" />{t}</div>
          ))}
        </div>
      </section>

      {/* O símbolo */}
      <section className="reveal border-y border-[#141619] bg-[#08090a]">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-24 lg:grid-cols-2">
          <div className="relative">
            <img src="/mentoria/carro.jpg" alt="Carro de corrida" className="w-full border border-[#2a2d31]" />
          </div>
          <div>
            <Kicker center={false}>O símbolo do Black Arkan</Kicker>
            <h2 className="serif mt-5 text-5xl leading-tight text-white sm:text-6xl">O mesmo carro. <span className="soft">Quem tem técnica chega primeiro.</span></h2>
            <p className="mt-6 text-[16px] leading-8 text-[#c3c7cb]">Na pista, vence quem domina a curva, não quem acelera sem direção. Nas vendas é igual: com a técnica certa, o seu cliente chega ao objetivo mais rápido, e você também.</p>
            <p className="mt-4 text-[16px] leading-8 text-[#c3c7cb]">É por isso que o Black Arkan existe: para você parar de acelerar no escuro e passar a conduzir cada venda até a linha de chegada.</p>
            <a href="#momento" className="btn-silver mt-8">É o meu momento?</a>
          </div>
        </div>
      </section>

      {/* O que você leva */}
      <section className="reveal mx-auto max-w-6xl px-5 py-24">
        <Kicker>O que você leva</Kicker>
        <h2 className="serif mt-5 text-center text-5xl text-white sm:text-6xl">O que você vai <span className="soft">dominar</span></h2>
        <p className="mt-4 text-center text-[16px] text-[#a7acb1]">Técnica valiosa de vendas, aplicada à sua realidade e ao seu cliente.</p>
        <div className="mt-14 grid border-t line md:grid-cols-2">
          {[
            ["01", "Venda pela emoção", "A técnica que chega às motivações profundas do cliente: o que ele sente, teme e deseja na hora de comprar."],
            ["02", "Quebra de objeções", "\"Está caro\", \"vou pensar\", \"preciso falar com meu sócio\": o roteiro para cada uma, sem pressão e sem perder o cliente."],
            ["03", "Conversas que conduzem a decisão", "Roteiros que levam o cliente a enxergar sozinho o valor de decidir, adaptados ao seu negócio."],
            ["04", "Explicações e bate-papo", "Tire todas as suas dúvidas de vendas direto com o mentor e siga com acompanhamento pelo WhatsApp."],
            ["05", "Materiais de apoio", "Roteiros e guias para aplicar na segunda-feira, não só durante a experiência."],
            ["06", "Postura e presença", "Como se posicionar, falar e conduzir a conversa como quem já fechou a venda na cabeça."],
            ["07", "Funil de vendas", "Como montar o caminho que leva o cliente do primeiro contato até a compra, com oferta principal, order bump, upsell e downsell."],
            ["08", "Esteira de produtos", "Como fazer o mesmo cliente comprar de você várias vezes: a próxima oferta certa, na hora certa, aumentando o ticket e o lucro de cada venda."],
          ].map(([n, t, d], k) => (
            <div key={n} className={`flex gap-6 border-b py-8 line ${k % 2 === 0 ? "md:border-r md:pr-10" : "md:pl-10"}`}>
              <div className="serif soft text-4xl">{n}</div>
              <div><h3 className="serif text-2xl text-white">{t}</h3><p className="mt-2 text-[14px] leading-6 text-[#a7acb1]">{d}</p></div>
            </div>
          ))}
        </div>
      </section>

      {/* A experiência */}
      <section id="experiencia" className="reveal mx-auto max-w-5xl scroll-mt-20 px-5 py-24">
        <Kicker>A experiência</Kicker>
        <h2 className="serif mt-5 text-center text-5xl text-white sm:text-6xl">Duas formas de <span className="soft">aprender comigo</span></h2>
        <p className="mx-auto mt-4 max-w-xl text-center text-[16px] leading-7 text-[#a7acb1]">Do online à lancha: você escolhe o nível de imersão. Quanto maior a experiência, mais tempo, mais acesso e mais bônus.</p>
        <div className="mt-14 grid gap-5 md:grid-cols-2">
          {[
            ["3", "HORAS", "Online", "Mentoria ao vivo, de onde você estiver, em até 3 horas: a técnica de vendas, a quebra de objeções, o funil de vendas com esteira de produtos para o cliente comprar várias vezes e um bate-papo para tirar as suas dúvidas, com acompanhamento pelo WhatsApp."],
            ["1", "DIA", "Lancha", "Um dia inteiro a bordo comigo, com transporte black buscando e levando você em casa, churrasco, frios, bebidas e drinks por conta da DRB Corporation Digital. É a imersão completa, com funil de vendas e esteira de produtos, a mentoria de tráfego pago e 12 meses do painel Scala AI."],
          ].map(([n, u, t, d]) => (
            <div key={t} className="card border-t-2 !border-t-[#cfd2d6] p-8">
              <div className="flex items-end gap-2"><span className="serif metal text-8xl leading-none">{n}</span><span className="serif mb-2 text-2xl tracking-[.25em] text-[#c9ccd0]">{u}</span></div>
              <h3 className="serif mt-5 text-4xl text-white">{t}</h3>
              <p className="mt-3 text-[15px] leading-7 text-[#a7acb1]">{d}</p>
            </div>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {["Transporte black de casa e volta", "Churrasco, frios e drinks por nossa conta", "WhatsApp direto do mentor", "Funil de vendas e esteira de produtos", "Mentoria de tráfego pago na lancha", "12 meses do painel Scala AI"].map((c) => <span key={c} className="chip">{c}</span>)}
        </div>
      </section>

      {/* Mentor */}
      <section id="mentor" className="reveal scroll-mt-20 border-y border-[#141619] bg-[#08090a]">
        <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 py-24 lg:grid-cols-[.9fr_1.1fr]">
          <div>
            <div className="relative mx-auto max-w-[440px]">
              <div className="absolute -left-3 -top-3 h-full w-full border border-[#4a4e53]" />
              <img src="/mentoria/diego.jpg" alt="Diego Rodrigues com os reconhecimentos de faturamento" className="relative w-full border border-[#2a2d31]" />
            </div>
            <div className="kicker mt-6 text-center">Reconhecimentos de faturamento</div>
          </div>
          <div>
            <Kicker center={false}>Quem será o seu mentor</Kicker>
            <h2 className="serif mt-5 text-6xl text-white">Diego <span className="soft">Rodrigues</span></h2>
            <p className="serif mt-5 text-2xl italic text-white">"Eu já cheguei onde você quer chegar. A mentoria é para quem quer outro nível."</p>
            <p className="mt-6 text-[16px] leading-8 text-[#c3c7cb]">Empresário do marketing digital, à frente da DRB Corporation Digital, com faturamento de mais de 6 dígitos.</p>
            <p className="mt-4 text-[16px] leading-8 text-[#c3c7cb]">Na mentoria, você não recebe teoria de livro: recebe o que eu aplico para atrair, qualificar e fechar clientes, explicado de perto e adaptado ao seu negócio.</p>
            <p className="mt-4 text-[16px] leading-8 text-[#c3c7cb]">Vendas é o produto principal do Black Arkan. É o que eu faço todos os dias, e é o que você vai levar do nosso encontro.</p>
          </div>
        </div>
      </section>

      {/* Bônus: a máquina de vendas */}
      <section className="reveal mx-auto max-w-5xl px-5 py-24">
        <div className="neon relative border border-[#1f9d6b] bg-[linear-gradient(180deg,rgba(18,80,60,.35),rgba(6,7,8,.6))] px-6 pb-14 pt-16 text-center sm:px-12">
          <span className="neon absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 bg-[#1f9d6b] px-5 py-2 text-[11px] font-bold tracking-[.35em] text-white">BÔNUS</span>
          <Kicker>Exclusivo da imersão na lancha</Kicker>
          <h2 className="serif mt-5 text-5xl text-white sm:text-6xl">Mentoria de <span className="soft">tráfego pago</span></h2>
          <p className="mx-auto mt-5 max-w-2xl text-[16px] leading-7 text-[#c3c7cb]">Você leva de bônus o sistema de atração de clientes qualificados, com o cliente já pré-pronto para comprar chegando direto no seu WhatsApp, e 12 meses do painel Scala AI para atender, cobrar e prospectar no automático.</p>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            {["Técnica de vendas", "Atração de clientes", "Atendimento, cobrança e prospecção automáticos"].map((t, k) => (
              <div key={t} className="flex items-center gap-3">
                {k > 0 && <span className="text-3xl green">+</span>}
                <span className="serif max-w-[260px] border border-[#3a3e43] bg-[#0b0c0e] px-6 py-4 text-2xl text-white">{t}</span>
              </div>
            ))}
            <span className="text-3xl green">=</span>
            <span className="neon serif border border-[#2fd08d] bg-gradient-to-br from-[#22a874] to-[#14704f] px-7 py-4 text-2xl text-white shadow-[0_0_40px_rgba(47,208,141,.3)]">Máquina de vendas</span>
          </div>
          <p className="mx-auto mt-8 max-w-2xl text-[16px] leading-7 text-[#c3c7cb]">A técnica de vendas capaz de fazer qualquer pessoa comprar de você, um sistema que traz o cliente certo e um painel que atende, cobra e prospecta sozinho, 24 horas por dia. O resultado é uma verdadeira máquina de vendas.</p>
        </div>
      </section>

      {/* Quiz */}
      <section id="momento" className="reveal mx-auto max-w-5xl scroll-mt-20 px-5 py-20">
        <Kicker>Antes de investir</Kicker>
        <h2 className="serif mt-5 text-center text-5xl text-white sm:text-6xl">Esse é o <span className="soft">seu momento?</span></h2>
        <p className="mx-auto mb-12 mt-4 max-w-xl text-center text-[16px] leading-7 text-[#a7acb1]">A mentoria não é para todo mundo. Responda cinco perguntas rápidas: o Black Arkan só faz sentido se for o seu momento.</p>
        <Quiz />
      </section>

      {/* Necessidade de solução: o depois */}
      <section className="reveal mx-auto max-w-5xl px-5 py-16">
        <div className="grid gap-5 md:grid-cols-2">
          <div className="card p-8">
            <div className="kicker !text-[#8d949b]">Antes do Black Arkan</div>
            <ul className="mt-5 space-y-3 text-[15px] text-[#8d949b]">
              {["Manda o preço e torce para o cliente voltar", "Baixa o valor para não perder a venda", "Cada objeção vira uma discussão", "Vende bem nos dias bons e some nos ruins"].map((t) => <li key={t} className="flex gap-3"><span>✕</span>{t}</li>)}
            </ul>
          </div>
          <div className="neon border border-[#1f9d6b] bg-[linear-gradient(180deg,rgba(18,80,60,.35),rgba(6,7,8,.6))] p-8">
            <div className="kicker !text-[#2fd08d]">Depois do Black Arkan</div>
            <ul className="mt-5 space-y-3 text-[15px] text-white">
              {["Conduz a conversa com perguntas que fazem o cliente decidir", "Mostra o valor antes do preço, e vende sem desconto", "Responde \"está caro\" e \"vou pensar\" com segurança", "Tem um processo que vende todos os dias"].map((t) => <li key={t} className="flex gap-3"><Check className="mt-0.5 h-4 w-4 shrink-0 green" />{t}</li>)}
            </ul>
          </div>
        </div>
        <p className="serif mx-auto mt-12 max-w-3xl text-center text-4xl italic leading-tight text-white">Você não precisa de mais clientes. Precisa fechar os que já chegam até você.</p>
      </section>

      {/* Investimento */}
      <section id="investimento" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
        <Kicker>Investimento</Kicker>
        <h2 className="serif mt-5 text-center text-5xl text-white sm:text-6xl">Escolha a sua <span className="soft">mentoria</span></h2>
        <p className="mx-auto mt-4 max-w-xl text-center text-[16px] leading-7 text-[#a7acb1]">Dois formatos. Compare o que cada um entrega e escolha o que combina com o seu momento.</p>
        <div className="mx-auto mt-12 grid max-w-4xl border line sm:grid-cols-2 lg:grid-cols-4">
          {[["1", "Escolha", "Online ou Lancha, o que combina mais com você."], ["2", "Pague", "Pagamento seguro pelo botão do plano escolhido."], ["3", "Agende", "Com o pagamento confirmado, a nossa equipe te chama para agendar."], ["4", "Viva", "A sua mentoria com o Diego, no formato que você escolheu."]].map(([n, t, d], k) => (
            <div key={n} className={`border-b p-6 line sm:border-r ${k === 2 ? "bg-[#10241d]" : "bg-[#0d0e10]"}`}>
              <div className="serif text-4xl green">{n}</div>
              <div className="mt-2 text-[12px] font-bold uppercase tracking-[.2em] text-white">{t}</div>
              <p className="mt-2 text-[13px] leading-5 text-[#a7acb1]">{d}</p>
            </div>
          ))}
        </div>

        <div className="card mx-auto mt-12 max-w-3xl border-t-2 !border-t-[#cfd2d6] px-6 py-12 text-center">
          <h3 className="serif text-4xl text-white sm:text-5xl">Eu poderia facilmente cobrar</h3>
          <div className="serif metal mt-2 text-5xl">R$ 50.000</div>
          <p className="mx-auto mt-5 max-w-2xl text-[16px] leading-7 text-[#c3c7cb]">Mas eu quero que você tenha uma experiência premium e acessível, e aprenda de fato a dominar a arte de negociar e a colocar caixa no seu negócio com mais facilidade. Não importa o tamanho da sua empresa.</p>
          <p className="mt-4 text-[16px] font-semibold text-white">Se você está nesse momento e quer entrar para a mentoria Arkan, estamos aqui para te receber.</p>
        </div>

        <div className="mx-auto mt-14 grid max-w-4xl items-stretch gap-6 md:grid-cols-2">
          {/* Online */}
          <div className="card flex flex-col p-8 sm:p-10">
            <div className="kicker">Porta de entrada</div>
            <h3 className="serif mt-2 text-4xl text-white">Online Mentorship</h3>
            <div className="kicker mt-1 !text-[#8d949b]">Até 3 horas ao vivo</div>
            <div className="mt-8 flex items-start gap-1"><span className="serif mt-3 text-2xl text-[#8d949b]">R$</span><RollingPrice from={50000} to={3997} prefix="" showCents={false} className="serif text-7xl" digitClassName="metal" /></div>
            <div className="mt-4 border-l-2 border-[#2fd08d] pl-4"><div className="serif text-3xl text-white">R$ 10,95 <span className="text-xl">por dia</span></div><p className="mt-1 text-[13px] leading-5 text-[#a7acb1]">Diluído em 1 ano de uso: menos que um hambúrguer por dia. Valor total de R$ 3.997, pago uma única vez.</p></div>
            <ul className="mt-8 flex-1 space-y-0 text-[15px]">
              {["Até 3 horas de mentoria online ao vivo", "Técnica de vendas e quebra de objeções", "Funil de vendas com esteira de produtos: o cliente compra de você várias vezes", "Bate-papo para tirar as suas dúvidas", "Acompanhamento pelo WhatsApp", "Materiais de apoio"].map((t) => <li key={t} className="flex gap-3 border-b py-4 line text-[#e3e5e8]"><span className="green">—</span>{t}</li>)}
              {["Dia inteiro na lancha", "Mentoria de tráfego pago", "12 meses do painel Scala AI"].map((t) => <li key={t} className="flex gap-3 border-b py-4 line text-[#5d6268] line-through"><span>—</span>{t}</li>)}
            </ul>
            <a href={buy(ONLINE)} className="btn-line mt-8 text-center">Comprar Online Mentorship →</a>
          </div>

          {/* Lancha */}
          <div className="relative flex flex-col border border-[#cfd2d6] bg-gradient-to-b from-[#14171a] to-[#0b0c0e] p-8 sm:p-10">
            <span className="neon absolute -top-3 right-6 bg-[#1f9d6b] px-4 py-1.5 text-[11px] font-bold tracking-[.25em] text-white">MAIS COMPLETO · MELHOR ESCOLHA</span>
            <div className="kicker">Imersão completa</div>
            <h3 className="serif mt-2 text-4xl text-white">Yacht Mentorship</h3>
            <div className="kicker mt-1 !text-[#8d949b]">1 dia inteiro na lancha</div>
            <div className="mt-8 flex items-start gap-1"><span className="serif mt-3 text-2xl text-[#8d949b]">R$</span><RollingPrice from={50000} to={10846} prefix="" showCents={false} className="serif text-7xl" digitClassName="metal" /></div>
            <div className="mt-4 border-l-2 border-[#2fd08d] pl-4"><div className="serif text-3xl text-white">R$ 29,72 <span className="text-xl">por dia</span></div><p className="mt-1 text-[13px] leading-5 text-[#a7acb1]">Diluído em 1 ano, o mesmo prazo do painel incluso: o valor de um lanche por dia. Valor total de R$ 10.846, pago uma única vez.</p></div>
            <ul className="mt-8 space-y-0 text-[15px]">
              {["Um dia inteiro de mentoria exclusiva na lancha", "Transporte black: buscamos e levamos você em casa", "Churrasco, frios, bebidas e drinks, tudo pago pela DRB", "Técnica de vendas e quebra de objeções", "Funil de vendas com esteira de produtos: o cliente compra de você várias vezes", "Acesso direto ao WhatsApp do mentor e materiais de apoio"].map((t) => <li key={t} className="flex gap-3 border-b py-4 line text-[#e3e5e8]"><span className="green">—</span>{t}</li>)}
              <li className="flex gap-3 border-b py-4 line text-[#e3e5e8]"><span className="green">—</span><span><b>Bônus: mentoria de tráfego pago</b>, o sistema de atração de clientes qualificados</span></li>
              <li className="flex gap-3 border-b py-4 line text-[#e3e5e8]"><span className="green">—</span><span><b>12 meses do painel Scala AI completo:</b> atendimento, cobrança e prospecção automáticos</span></li>
            </ul>
            <div className="neon mt-6 border border-dashed border-[#1f9d6b] p-5 text-[14px]">
              <div className="neon-text mb-3 text-[11px] font-bold uppercase tracking-[.25em] green">Se fosse comprar separado</div>
              {[["Dia inteiro na lancha com transporte black, churrasco e drinks", "R$ 8.000"], ["Mentoria de tráfego pago", "R$ 5.000"], ["Técnica de vendas e quebra de objeções", "R$ 2.997"], ["Funil de vendas e esteira de produtos", "R$ 4.000"], ["12 meses do painel Scala AI completo", "R$ 6.000"]].map(([t, v]) => (
                <div key={t} className="flex justify-between gap-4 py-1 text-[#c3c7cb]"><span>{t}</span><span className="shrink-0 line-through">{v}</span></div>
              ))}
              <div className="mt-3 flex justify-between border-t border-[#2a2d31] pt-3 font-semibold text-white"><span>Total</span><span className="line-through">R$ 25.997</span></div>
              <p className="mt-3 leading-6 text-[#2fd08d]">Só os 12 meses do sistema já valem ouro: é a força de aproximadamente 100 vendedores e 50 secretárias trabalhando 24 horas por dia, o ano inteiro. E ainda vem o dia inteiro comigo na lancha.</p>
            </div>
            <a href={buy(LANCHA)} className="neon btn-green mt-8 text-center">Comprar Yacht Mentorship →</a>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          <span className="kicker">Formas de pagamento</span>
          <span className="flex items-center gap-2 border border-[#2c3035] bg-[#0d0e10] px-5 py-3 text-[14px]"><CreditCard className="h-4 w-4 green" />Cartão de crédito</span>
          <span className="flex items-center gap-2 border border-[#2c3035] bg-[#0d0e10] px-5 py-3 text-[14px]"><Check className="h-4 w-4 green" />Pix</span>
        </div>
        {funil && <div className="mt-8 text-center"><a href="/obrigado" className="text-[13px] text-[#8d949b] underline hover:text-white">Não, obrigado. Quero ir para o meu acesso</a></div>}
        <p className="mx-auto mt-6 max-w-2xl text-center text-[13px] leading-6 text-[#8d949b]">Assim que o pagamento é confirmado, você recebe a confirmação por WhatsApp e e-mail e a nossa equipe te chama para agendar o dia e o horário. Bebidas alcoólicas apenas para maiores de 18 anos; beba com moderação. Os resultados dependem da sua aplicação da técnica e não há garantia de ganhos.</p>
      </section>

      <GoogleReviews dark title="Quem já trabalhou com a gente recomenda" />

      {/* FAQ */}
      <section className="reveal px-5 py-20">
        <h2 className="serif mb-10 text-center text-5xl text-white sm:text-6xl">Perguntas <span className="soft">frequentes</span></h2>
        <Faq />
      </section>

      {/* Chamada final */}
      <section className="reveal border-t border-[#141619] bg-[#08090a] px-5 py-24 text-center">
        <h2 className="serif mx-auto max-w-3xl text-5xl leading-tight text-white sm:text-6xl">O próximo cliente já espera <span className="soft">a pergunta certa</span></h2>
        <p className="mt-4 text-[16px] text-[#a7acb1]">Quando o momento chega, quem age primeiro vende mais.</p>
        <a href="#investimento" className="btn-silver mt-9">Quero o Black Arkan</a>
      </section>

      {/* Rodapé */}
      <footer className="border-t border-[#1c1e21] bg-black px-5 py-12 text-center">
        <div className="flex flex-wrap items-center justify-center gap-10">
          <img src="/mentoria/drb-bomfim.png" alt="DR Bomfim Corporation Digital" className="h-16 w-auto" />
          <div className="flex items-center gap-3">
            <span className="text-[11px] uppercase tracking-[.25em] text-[#8d949b]">Tecnologia</span>
            <img src="/brand/scala-logo-dark.png" alt="Scala AI" className="h-16 w-auto" />
          </div>
        </div>
        <p className="mt-8 text-[13px] tracking-wider text-[#c3c7cb]">© {new Date().getFullYear()} DRB Corporation Digital. Todos os direitos reservados.</p>
        <p className="mx-auto mt-3 max-w-2xl text-[12px] leading-5 text-[#6d7278]">Black Arkan é uma mentoria de vendas. Os resultados variam conforme a aplicação de cada pessoa e não há garantia de ganhos.</p>
      </footer>
      </div>
    </div>
  );
}
