import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { withSystem } from "@/lib/context";
import { contentOf, nicheOf, type SiteContent } from "@/lib/site-ai";
import { nichePhotos } from "@/lib/site-niches";
import { serviceStock } from "@/lib/site-photos";
import { appUrl } from "@/lib/settings";
import { cookies, headers } from "next/headers";
import { OrderCard } from "./OrderCard";
import { Reveal } from "./Reveal";
import { Motion3D } from "./Motion3D";
import { ScrollCinema } from "./ScrollCinema";
import { nicheVideos, nichePhotosLive, seedOf, type StockVideo } from "@/lib/stock-video";
import { libraryVideos, cutoutPhotos, type VideoSrc } from "@/lib/video-library";
import { VideoTile } from "./VideoTile";
import { PhotoFix } from "./PhotoFix";
import { SESSION_COOKIE, verifySession } from "@/lib/jwt";

// Prévia de site ainda não pago: fica aberta por 1 minuto a partir da primeira visita do cliente.
// Depois disso, só o pagamento (Pix Automático ou cartão) libera o site completo. Robôs de pré-visualização
// de link (WhatsApp, Facebook…) e quem está logado no painel não gastam o minuto.
const PREVIEW_SECONDS = 60;
const BOT_UA = /bot|crawl|spider|whatsapp|facebookexternalhit|telegram|slack|discord|preview|curl|wget|python|headless|lighthouse/i;
const UNPAID = new Set(["preview", "pending", "order"]);
async function previewGate(s: { id: string; status: string; content: unknown }) {
  if (!UNPAID.has(s.status)) return { mode: "full" as const };
  const c = (s.content ?? {}) as { previewSeenAt?: string; paidAt?: string };
  if (c.paidAt) return { mode: "full" as const };
  const ua = (await headers()).get("user-agent") ?? "";
  const panel = await verifySession((await cookies()).get(SESSION_COOKIE)?.value).catch(() => null);
  if (panel || BOT_UA.test(ua)) return { mode: "full" as const };
  let seen = c.previewSeenAt ? new Date(c.previewSeenAt).getTime() : 0;
  if (!seen) {
    seen = Date.now();
    await withSystem(() => prisma.siteClient.update({ where: { id: s.id }, data: { content: { ...(s.content as object), previewSeenAt: new Date(seen).toISOString() } } })).catch(() => {});
  }
  const left = Math.ceil((seen + PREVIEW_SECONDS * 1000 - Date.now()) / 1000);
  return left > 0 ? { mode: "preview" as const, left } : { mode: "expired" as const };
}

function PreviewBar({ left, pay }: { left: number; pay: string | null }) {
  return (
    <>
      <div className="relative z-[100] flex flex-wrap items-center justify-center gap-3 bg-black px-4 pb-2.5 text-center text-sm font-semibold text-white" style={{ paddingTop: "calc(.625rem + env(safe-area-inset-top))" }}>
        <span>👀 Prévia do seu site: disponível por <b id="pv-left">{left}</b>s</span>
        {pay && <a href={pay} className="rounded-full bg-[#22c55e] px-4 py-1 text-xs font-black uppercase tracking-wide text-black">Ativar agora</a>}
      </div>
      <script dangerouslySetInnerHTML={{ __html: `(function(){var t=${left};var el=document.getElementById('pv-left');var i=setInterval(function(){t--;if(el)el.textContent=String(Math.max(0,t));if(t<=0){clearInterval(i);location.reload();}},1000);})();` }} />
    </>
  );
}

function PreviewExpired({ name, pay }: { name: string; pay: string | null }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-900 to-slate-800 p-6 text-center text-white">
      <div className="max-w-md">
        <div className="text-5xl">⏳</div>
        <h1 className="mt-4 text-2xl font-black">A prévia do site da {name} foi encerrada</h1>
        <p className="mt-3 text-slate-300">A prévia fica disponível por 1 minuto. Para ver o site completo e deixá-lo no ar para os seus clientes, é só ativar. Assim que o pagamento for confirmado, o site entra no ar na hora.</p>
        {pay ? <a href={pay} className="mt-6 inline-block rounded-full bg-[#22c55e] px-8 py-3 font-black text-black shadow-lg">Ativar meu site (Pix Automático ou cartão)</a>
          : <p className="mt-6 text-sm text-slate-400">Peça o link de ativação pelo WhatsApp de quem te enviou esta prévia.</p>}
      </div>
    </main>
  );
}

// Site público do cliente – 3 formatos: Site Completo, Link na Bio e Página de Vendas (design de agência premium)
export const dynamic = "force-dynamic";

async function load(slug: string) {
  return withSystem(() => prisma.siteClient.findUnique({ where: { slug } }));
}
type Site = NonNullable<Awaited<ReturnType<typeof load>>>;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const s = await load((await params).slug);
  if (!s) return { title: "Site não encontrado" };
  const c = contentOf(s);
  const raw = (s.images as string[])?.[0] || nichePhotos(nicheOf(s.niche, s.category).id, 1200, Number((s.content as { photoShift?: number } | null)?.photoShift ?? 0), seedOf(s.id))[0];
  const img = raw ? (raw.startsWith("http") ? raw : `${appUrl()}${raw}`) : undefined;
  return {
    metadataBase: new URL(appUrl()),
    title: `${s.name}${s.category ? ` | ${s.category}` : ""}${s.city ? ` em ${s.city}` : ""}`,
    description: (c.subtitle || c.about).slice(0, 160),
    openGraph: { title: s.name, description: c.headline, ...(img ? { images: [img] } : {}) },
  };
}

// Cor da barra do navegador/relógio no celular = cor do topo do site (nada de faixa roxa do painel)
export async function generateViewport({ params }: { params: Promise<{ slug: string }> }) {
  const s = await load((await params).slug).catch(() => null);
  const base = { width: "device-width", initialScale: 1, viewportFit: "cover" as const };
  if (!s) return { ...base, themeColor: "#0b0b0b" };
  const c = contentOf(s);
  const niche = nicheOf(s.niche, s.category).id;
  const layout = String((s.content as { layout?: string } | null)?.layout ?? "");
  const premium = layout === "premium" || (layout !== "classico" && !["active", "overdue"].includes(s.status));
  const themeColor = s.format === "bio" ? c.palette.secondary : s.format === "vendas" ? c.palette.primary : premium ? (LIGHT.has(niche) ? "#f6f2ec" : c.palette.secondary) : "#fafafa";
  return { ...base, themeColor };
}

function Stars({ value = 5, size = "h-4 w-4" }: { value?: number; size?: string }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${value} estrelas`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} viewBox="0 0 20 20" className={size} fill={value >= i - 0.5 ? "#fbbf24" : "rgba(148,163,184,.45)"}><path d="M10 1.5l2.6 5.6 6.1.7-4.5 4.2 1.2 6L10 15l-5.4 3 1.2-6L1.3 7.8l6.1-.7z" /></svg>
      ))}
    </span>
  );
}

const WA_PATH = "M16 3C8.8 3 3 8.7 3 15.8c0 2.5.7 4.9 2 7L3 29l6.4-2c2 1.1 4.3 1.7 6.6 1.7 7.2 0 13-5.7 13-12.8S23.2 3 16 3zm0 23.4c-2.1 0-4.1-.6-5.9-1.6l-.4-.3-3.8 1.2 1.2-3.7-.3-.4c-1.2-1.8-1.8-3.8-1.8-5.9 0-5.9 4.9-10.6 11-10.6s11 4.8 11 10.6-4.9 10.7-11 10.7zm6-8c-.3-.2-1.9-.9-2.2-1-.3-.1-.5-.2-.7.2-.2.3-.8 1-1 1.2-.2.2-.4.2-.7.1-.3-.2-1.4-.5-2.6-1.6-1-.9-1.6-1.9-1.8-2.2-.2-.3 0-.5.1-.7l.5-.6c.2-.2.2-.4.3-.6.1-.2 0-.4 0-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.1-1.2 2.7s1.2 3.1 1.4 3.3c.2.2 2.4 3.6 5.7 5 .8.3 1.4.5 1.9.7.8.3 1.5.2 2.1.1.6-.1 1.9-.8 2.2-1.5.3-.7.3-1.4.2-1.5-.1-.2-.3-.3-.7-.4z";
const WaIcon = ({ className = "h-5 w-5" }: { className?: string }) => <svg viewBox="0 0 32 32" className={className} fill="currentColor"><path d={WA_PATH} /></svg>;
const Check = ({ color }: { color: string }) => <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7" /></svg>;

function ctx(s: Site, live: string[] = []) {
  const c = contentOf(s);
  const niche = nicheOf(s.niche, s.category);
  const seed = seedOf(s.id);
  const uploaded = ((Array.isArray(s.images) ? s.images : []) as string[]).filter(Boolean);
  // Fotos do cliente primeiro; depois fotos do ramo numa combinação própria deste site (Pexels ao vivo + banco fixo),
  // sem repetir a mesma foto (o fundo em degradê aparece se alguma não carregar)
  const images = [...new Set([...uploaded, ...live, ...nichePhotos(niche.id, 1600, Number((s.content as { photoShift?: number } | null)?.photoShift ?? 0), seed)])];
  const waNum = s.whatsapp || (() => { const d = String(s.phone ?? "").replace(/\D/g, "").replace(/^0+/, ""); return d.length >= 10 ? (d.startsWith("55") && d.length >= 12 ? d : `55${d}`) : ""; })();
  const wa = (msg?: string) => (waNum ? `https://wa.me/${waNum}?text=${encodeURIComponent(msg ?? `Olá ${s.name}! Vi o site de vocês e gostaria de mais informações.`)}` : null);
  const maps = s.placeId ? `https://www.google.com/maps/place/?q=place_id:${s.placeId}` : s.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.name} ${s.address}`)}` : null;
  const hours = (Array.isArray(s.hours) ? s.hours : []) as string[];
  const initials = s.name.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
  const pay = c.offer.checkoutUrl || s.paymentLink || null;
  return { c, niche, seed, images, uploaded, wa, waNum, maps, hours, initials, pay, P: c.palette.primary, S: c.palette.secondary, A: c.palette.accent };
}
type Ctx = ReturnType<typeof ctx>;

// Foto como fundo sobre o degradê da marca: se a imagem falhar, o site continua bonito
function Photo({ src, k, className = "", emoji = false }: { src?: string; k: Ctx; className?: string; emoji?: boolean }) {
  return (
    <div className={`${/\b(absolute|fixed)\b/.test(className) ? "" : "relative "}overflow-hidden ${className}`} style={{ background: `linear-gradient(135deg, ${k.P}, ${k.S})` }}>
      {emoji && <span className="absolute inset-0 flex items-center justify-center text-8xl opacity-80">{k.niche.emoji}</span>}
      {src && <div className="pm-ph3 absolute -inset-[7%]"><div data-src={src} className="h-full w-full bg-cover bg-center will-change-transform" style={{ backgroundImage: `url("${src}")` }} /></div>}
    </div>
  );
}

function Logo({ s, k, size = 44 }: { s: Site; k: Ctx; size?: number }) {
  return s.logoUrl
    ? <img src={s.logoUrl} alt={s.name} style={{ width: size, height: size }} className="rounded-xl object-cover shadow" />
    : <span style={{ width: size, height: size, background: `linear-gradient(135deg, ${k.P}, ${k.S})` }} className="flex items-center justify-center rounded-xl text-sm font-black text-white shadow-lg">{k.initials}</span>;
}

function FloatingWa({ k }: { k: Ctx }) {
  const href = k.wa();
  if (!href) return null;
  return (
    <a href={href} aria-label="WhatsApp" className="fixed bottom-5 right-5 z-50 flex h-16 w-16 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_12px_40px_rgba(37,211,102,.55)] transition hover:scale-110">
      <span className="absolute inset-0 animate-ping rounded-full bg-[#25D366] opacity-30" /><WaIcon className="relative h-9 w-9" />
    </a>
  );
}

function Hours({ hours }: { hours: string[] }) {
  if (!hours.length) return <p className="text-sm opacity-70">Consulte nossos horários pelo WhatsApp.</p>;
  return (
    <ul className="divide-y divide-current/10">
      {hours.map((h, i) => { const [d, ...r] = h.split(/:\s(?=\d|fech|Fech|aberto|Aberto|24)/); return <li key={i} className="flex justify-between gap-4 py-2.5 text-sm"><span className="font-semibold capitalize">{d}</span><span className="text-right opacity-70">{r.join(": ") || ""}</span></li>; })}
    </ul>
  );
}

function Faq({ c, P }: { c: SiteContent; P: string }) {
  return (
    <div className="space-y-3">
      {c.faq.map((f, i) => (
        <details key={i} className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm open:shadow-md">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">{f.q}<span className="text-2xl leading-none transition group-open:rotate-45" style={{ color: P }}>+</span></summary>
          <p className="mt-3 text-slate-600">{f.a}</p>
        </details>
      ))}
    </div>
  );
}

// ============================ SITE COMPLETO (layout de agência, claro e com fotos reais) ============================
const FONT = "https://fonts.googleapis.com/css2?family=Poppins:ital,wght@0,400;0,500;0,600;0,700;0,800;1,600;1,700;1,800&display=swap";
const ICONS = ["M12 2l3 7h7l-5.5 4.5L18 21l-6-4-6 4 1.5-7.5L2 9h7z", "M20 6L9 17l-5-5", "M12 21s-7-4.6-7-11a7 7 0 0114 0c0 6.4-7 11-7 11z", "M3 12h18M12 3v18", "M4 4h16v12H5.2L4 17.2z", "M12 3a9 9 0 100 18 9 9 0 000-18zm0 4v5l3 2"];
function Ico({ i, className = "h-6 w-6" }: { i: number; className?: string }) {
  return <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[i % ICONS.length]} /></svg>;
}

// Vídeo do cliente (link do YouTube enviado depois do pagamento)
function ytEmbed(u?: string) {
  const m = String(u ?? "").match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/);
  return m ? `https://www.youtube.com/embed/${m[1]}` : "";
}
// Vídeo do tema do site (todos os formatos): vídeo próprio > vídeo do ramo (Pexels) > biblioteca pronta do ramo
function themeVideo(s: Site, k: Ctx, vids: StockVideo[] = []): VideoSrc | null {
  const own = (s.content as { heroVideo?: string; videoFile?: string } | null);
  if (own?.heroVideo || own?.videoFile) return { sources: [own.heroVideo || own.videoFile || ""], poster: k.images[0] ?? "" };
  if (vids[0]) return { sources: [vids[0].hd, vids[0].sd], poster: vids[0].poster };
  return libraryVideos(k.niche.id, "light", k.seed)[0] ?? null;
}
function ThemeVideo({ v, className = "", fallback }: { v: VideoSrc; className?: string; fallback?: string }) {
  return (
    <video autoPlay muted loop playsInline preload="metadata" poster={v.poster || fallback} className={`object-cover ${className}`}>
      {v.sources.filter(Boolean).map((src) => <source key={src} src={src} type="video/mp4" />)}
    </video>
  );
}

function VideoBlock({ s, dark = false }: { s: Site; dark?: boolean }) {
  const c = (s.content ?? {}) as { videoUrl?: string; videoFile?: string };
  const src = ytEmbed(c.videoUrl);
  if (c.videoFile) return (
    <section className={dark ? "bg-slate-950 py-14" : "bg-slate-50 py-14"}>
      <div className="mx-auto max-w-4xl px-5"><video src={c.videoFile} controls playsInline preload="metadata" className="w-full rounded-3xl bg-black shadow-2xl" /></div>
    </section>
  );
  if (!src) return null;
  return (
    <section className={dark ? "bg-slate-950 py-14" : "bg-slate-50 py-14"}>
      <div className="mx-auto max-w-4xl px-5">
        <div className="relative aspect-video overflow-hidden rounded-3xl shadow-2xl"><iframe src={src} title={s.name} className="absolute inset-0 h-full w-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen /></div>
      </div>
    </section>
  );
}

function FullSite({ s, k, vids = [] }: { s: Site; k: Ctx; vids?: StockVideo[] }) {
  const { c, P, S, images } = k;
  const tv = themeVideo(s, k, vids);
  const words = c.headline.split(" ");
  const cut = Math.max(1, Math.min(3, Math.ceil(words.length / 3)));
  const [h1a, h1b] = [words.slice(0, cut).join(" "), words.slice(cut).join(" ")];
  const nameParts = s.name.split(" ");
  const grid = images.slice(0, 4);
  const showReviews = c.showTestimonials && c.testimonials.length > 0;
  const pill = "inline-flex items-center gap-2 rounded-full px-7 py-3.5 font-bold italic text-white shadow-lg transition hover:-translate-y-0.5 hover:brightness-105";
  return (
    <div className="min-h-screen bg-white text-[#3c4257] antialiased" style={{ fontFamily: "Poppins, ui-sans-serif, system-ui" }}>
      <link rel="stylesheet" href={FONT} precedence="default" />
      <style>{`html,body{background:#fafafa!important;background-image:none!important}.pm-top2{padding-top:env(safe-area-inset-top)}.pv-on .pm-top2{padding-top:0}`}</style>
      {/* topo (respeita o entalhe/relógio do iPhone) */}
      <header className="pm-top2 relative z-40 border-b border-slate-100 bg-[#fafafa] lg:sticky lg:top-0">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-5 sm:py-4">
          {s.logoUrl ? <img src={s.logoUrl} alt={s.name} className="h-12 w-auto max-w-[180px] object-contain" /> : (
            <>
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl text-lg font-extrabold text-white" style={{ background: `linear-gradient(135deg, ${P}, ${S})` }}>{k.niche.emoji}</span>
              <span className="leading-tight"><b className="block text-lg" style={{ color: S }}>{nameParts.slice(0, 2).join(" ")}</b>{nameParts.length > 2 && <span className="block text-base text-slate-500">{nameParts.slice(2).join(" ")}</span>}</span>
            </>
          )}
          <nav className="ml-auto hidden items-center gap-7 text-sm font-medium text-slate-600 lg:flex">
            <a href="#servicos" className="hover:text-slate-900">Serviços</a><a href="#sobre" className="hover:text-slate-900">Sobre</a><a href="#contato" className="hover:text-slate-900">Contato</a>
          </nav>
          {k.wa() && <a href={k.wa()!} className="ml-auto shrink-0 whitespace-nowrap rounded-full px-4 py-2.5 text-xs font-bold italic text-white shadow-md sm:px-6 sm:py-3 sm:text-sm lg:ml-6" style={{ background: P }}>{c.cta}</a>}
        </div>
      </header>

      {/* hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 md:grid-cols-[1.05fr_1fr] md:py-24">
        <div>
          <h1 className="text-4xl font-extrabold italic leading-[1.08] tracking-tight md:text-[3.4rem]">
            <span style={{ color: P }}>{h1a}</span>{h1b && <><br /><span style={{ color: S }}>{h1b}</span></>}
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-500">{c.subtitle}</p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            {k.wa() && <a href={k.wa()!} className={pill} style={{ background: P }}><WaIcon /> {c.cta}</a>}
            {s.rating ? <span className="flex items-center gap-2 text-sm"><Stars value={s.rating} /><b className="text-slate-800">{s.rating.toLocaleString("pt-BR", { minimumFractionDigits: 1 })}</b><span className="text-slate-500">no Google{s.ratingCount ? ` · ${s.ratingCount} avaliações` : ""}</span></span> : null}
          </div>
        </div>
        <div className="relative">
          <div className="absolute -right-4 -top-4 h-2/3 w-2/3 rounded-[2.5rem] opacity-20" style={{ background: P }} />
          {tv ? <ThemeVideo v={tv} fallback={images[0]} className="relative aspect-[5/4] w-full rounded-[2rem] bg-slate-200 shadow-[0_30px_60px_-20px_rgba(15,23,42,.35)]" />
            : <Photo src={images[0]} k={k} emoji={!images[0]} className="relative aspect-[5/4] w-full rounded-[2rem] shadow-[0_30px_60px_-20px_rgba(15,23,42,.35)]" />}
        </div>
      </section>

      {/* diferenciais */}
      <section className="border-y border-slate-100 bg-[#fafafa]">
        <div className="mx-auto grid max-w-6xl gap-6 px-5 py-10 sm:grid-cols-3">
          {c.highlights.slice(0, 3).map((h, i) => (
            <div key={h} className="flex items-center gap-4"><span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white" style={{ background: S }}><Ico i={i} /></span><b className="text-[15px] text-slate-800">{h}</b></div>
          ))}
        </div>
      </section>

      {/* especialidade / sobre: fundo escuro com grade de fotos */}
      <section id="sobre" className="relative overflow-hidden text-white" style={{ background: S }}>
        {images[1] && <div className="absolute inset-0 bg-cover bg-center opacity-[.12]" style={{ backgroundImage: `url("${images[1]}")` }} />}
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 md:grid-cols-2">
          <div className="grid grid-cols-2 gap-4">
            {[0, 1, 2, 3].map((i) => <Photo key={i} src={grid[i] ?? grid[i % Math.max(1, grid.length)]} k={k} emoji={!grid.length} className={`rounded-2xl shadow-xl ${i % 2 ? "aspect-[4/5]" : "aspect-[4/4.4]"}`} />)}
          </div>
          <div>
            <h2 className="text-3xl font-extrabold italic md:text-4xl">Atendimento especializado</h2>
            <p className="mt-5 leading-relaxed text-white/85">{c.about}</p>
            <h3 className="mt-7 font-bold">Conheça o que fazemos por você:</h3>
            <ul className="mt-3 space-y-2.5">
              {c.services.map((sv) => <li key={sv.name} className="flex items-center gap-3 text-white/90"><span className="h-2 w-2 rounded-full" style={{ background: P }} />{sv.name}</li>)}
            </ul>
            {k.wa() && <a href={k.wa()!} className={`${pill} mt-8`} style={{ background: P }}>{c.cta}</a>}
          </div>
        </div>
      </section>

      {/* serviços */}
      <section id="servicos" className="bg-[#fafafa]">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="text-center text-3xl font-extrabold italic md:text-4xl" style={{ color: S }}>Nossos serviços</h2>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {c.services.map((sv, i) => (
              <div key={i} className="flex flex-col items-center rounded-3xl bg-white p-7 text-center shadow-[0_10px_40px_-15px_rgba(15,23,42,.18)] transition hover:-translate-y-1">
                <span className="flex h-16 w-16 items-center justify-center rounded-full text-white" style={{ background: `linear-gradient(135deg, ${P}, ${S})` }}><Ico i={i} className="h-7 w-7" /></span>
                <h3 className="mt-5 text-lg font-bold" style={{ color: S }}>{sv.name}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-500">{sv.description}</p>
                {sv.price && <div className="mt-3 text-lg font-extrabold" style={{ color: P }}>{sv.price}</div>}
                {k.wa() && <a href={k.wa(`Olá ${s.name}! Quero saber mais sobre: ${sv.name}`)!} className="mt-4 rounded-full px-6 py-2 text-xs font-bold uppercase tracking-wider text-white" style={{ background: S }}>Saiba mais</a>}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* avaliações reais */}
      {(s.rating || showReviews) && (
        <section style={{ background: S }} className="text-white">
          <div className="mx-auto max-w-6xl px-5 py-20">
            <h2 className="text-center text-3xl font-extrabold italic md:text-4xl">Quem conhece, recomenda</h2>
            {s.rating ? (
              <div className="mx-auto mt-8 flex max-w-md items-center justify-center gap-5 rounded-3xl bg-white p-6 text-slate-800 shadow-2xl">
                <svg viewBox="0 0 48 48" className="h-12 w-12 shrink-0"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg>
                <div><div className="flex items-center gap-2"><span className="text-4xl font-extrabold">{s.rating.toLocaleString("pt-BR", { minimumFractionDigits: 1 })}</span><Stars value={s.rating} size="h-5 w-5" /></div><div className="text-sm text-slate-500">{s.ratingCount ? `${s.ratingCount.toLocaleString("pt-BR")} avaliações no Google` : "Avaliação no Google"}</div></div>
              </div>
            ) : null}
            {showReviews && (
              <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {c.testimonials.map((t, i) => (
                  <figure key={i} className="rounded-2xl bg-white p-6 text-slate-700 shadow-xl">
                    <div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-full font-bold text-white" style={{ background: i % 2 ? S : P }}>{t.name[0]}</span><b style={{ color: S }}>{t.name}</b></div>
                    <div className="mt-3"><Stars /></div>
                    <blockquote className="mt-3 text-[15px] leading-relaxed">{t.text}</blockquote>
                  </figure>
                ))}
              </div>
            )}
            {s.placeId && <div className="mt-8 text-center"><a href={`https://search.google.com/local/reviews?placeid=${s.placeId}`} target="_blank" rel="noreferrer" className="text-sm font-semibold underline underline-offset-4 opacity-80 hover:opacity-100">Ver todas as avaliações no Google →</a></div>}
          </div>
        </section>
      )}

      {/* localização + contato */}
      <section id="contato" className="mx-auto max-w-6xl px-5 py-20">
        <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr_1fr]">
          {s.address ? <iframe title="Mapa" className="h-80 w-full rounded-2xl border-0 shadow-md lg:h-full" loading="lazy" src={`https://www.google.com/maps?q=${encodeURIComponent(`${s.name} ${s.address}`)}&output=embed`} />
            : <Photo src={images[2] ?? images[0]} k={k} emoji className="min-h-72 rounded-2xl" />}
          <div className="rounded-2xl border-2 border-dashed p-7" style={{ borderColor: `${S}55` }}>
            <span className="flex h-14 w-14 items-center justify-center rounded-xl text-white" style={{ background: S }}><Ico i={5} className="h-7 w-7" /></span>
            <h3 className="mt-5 text-2xl font-extrabold italic" style={{ color: S }}>Atendimento</h3>
            <div className="mt-3 text-slate-600"><Hours hours={k.hours} /></div>
          </div>
          <div className="rounded-2xl border-2 border-dashed p-7" style={{ borderColor: `${S}55` }}>
            <span className="flex h-14 w-14 items-center justify-center rounded-xl text-white" style={{ background: S }}><Ico i={2} className="h-7 w-7" /></span>
            <h3 className="mt-5 text-2xl font-extrabold italic" style={{ color: S }}>Fale com a gente</h3>
            {s.address && <p className="mt-3 text-slate-600">{s.address}</p>}
            {s.phone && <p className="mt-2 text-slate-600">{s.phone}</p>}
            {s.instagram && <a href={`https://instagram.com/${s.instagram}`} className="mt-2 block text-slate-600">@{s.instagram}</a>}
            {k.wa() && <a href={k.wa()!} className={`${pill} mt-5 px-6 py-3 text-sm`} style={{ background: P }}><WaIcon className="h-4 w-4" /> {c.cta}</a>}
            {k.pay && <a href={k.pay} target="_blank" rel="noreferrer" className="mt-3 block text-sm font-semibold underline" style={{ color: S }}>💳 Pagar online</a>}
          </div>
        </div>
      </section>

      <section className="bg-[#fafafa]"><div className="mx-auto max-w-3xl px-5 py-20"><h2 className="mb-8 text-center text-3xl font-extrabold italic" style={{ color: S }}>Perguntas frequentes</h2><Faq c={c} P={P} /></div></section>

      {/* rodapé */}
      <VideoBlock s={s} />
      <footer style={{ background: S }} className="text-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:grid-cols-3">
          <div><b className="text-xl">{s.name}</b><p className="mt-3 text-sm leading-relaxed text-white/75">{c.about}</p></div>
          <div><h4 className="font-bold italic">Serviços</h4><ul className="mt-4 space-y-2 text-sm text-white/80">{c.services.map((sv) => <li key={sv.name}>{sv.name}</li>)}</ul></div>
          <div><h4 className="font-bold italic">Fale conosco</h4><ul className="mt-4 space-y-2 text-sm text-white/80">{k.hours[0] && <li>🕘 {k.hours[0]}</li>}{s.phone && <li>📞 {s.phone}</li>}{s.address && <li>📍 {s.address}</li>}</ul></div>
        </div>
        <div className="border-t border-dashed border-white/20 py-6 text-center text-xs text-white/60">© {new Date().getFullYear()} {s.name}. Todos os direitos reservados.</div>
      </footer>

      {k.wa() && <a href={k.wa()!} className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full px-5 py-3.5 font-bold text-white shadow-2xl transition hover:scale-105" style={{ background: P }}><WaIcon className="h-6 w-6" /> {c.cta}</a>}
    </div>
  );
}

// ============================ LINK NA BIO ============================
// ============================ SITE PREMIUM (escuro, editorial, por nicho) ============================
const FOOD = new Set(["pizzaria", "restaurante", "hamburgueria", "confeitaria", "lanchonete", "japones", "acai", "padaria", "cafeteria", "churrascaria"]);
const DISPLAY: Record<string, string> = {
  churrascaria: "anton", tatuagem: "anton", lavajato: "anton", celular: "sora", japones: "playfair", acai: "fraunces", padaria: "fraunces", cafeteria: "fraunces", unhas: "playfair", pilates: "playfair",
  academia: "anton", barbearia: "anton", oficina: "anton", autoescola: "anton", construcao: "anton", solar: "anton", hamburgueria: "anton",
  pizzaria: "fraunces", restaurante: "fraunces", confeitaria: "fraunces", lanchonete: "fraunces", eventos: "fraunces",
  estetica: "playfair", advocacia: "playfair", salao: "playfair", fotografia: "playfair", moda: "playfair", psicologia: "playfair", imobiliaria: "playfair",
};
const PFONTS = "https://fonts.googleapis.com/css2?family=Anton&family=Fraunces:ital,opsz,wght@0,9..144,700;0,9..144,900;1,9..144,700;1,9..144,900&family=Playfair+Display:ital,wght@0,700;0,900;1,700;1,900&family=Sora:wght@600;700;800&family=Inter:wght@400;500;600;700&display=swap";
const FAMILY: Record<string, string> = { anton: "Anton, Impact, sans-serif", fraunces: "Fraunces, Georgia, serif", playfair: "'Playfair Display', Georgia, serif", sora: "Sora, Inter, sans-serif" };

const STEPS: Record<"food" | "service", [string, string][]> = {
  food: [
    ["Feito na hora", "O preparo começa quando o seu pedido chega. Nada fica esperando na estufa."],
    ["Ingredientes escolhidos", "Insumos selecionados todos os dias, com o capricho que você sente no primeiro pedaço."],
    ["Receita da casa", "O sabor que fez a clientela voltar, sempre do mesmo jeito."],
    ["Pedido sem complicação", "Peça pelo WhatsApp e escolha: retirar no balcão ou receber em casa."],
  ],
  service: [
    ["Hora marcada", "Você escolhe o melhor horário pelo WhatsApp e é atendido sem enrolação."],
    ["Profissionais de confiança", "Experiência e cuidado em cada detalhe do atendimento."],
    ["Pensado para você", "Ambiente confortável e um atendimento que entende o que você precisa."],
    ["Conversa direta", "Tire dúvidas, peça orçamento e agende pelo WhatsApp, sem aplicativo."],
  ],
};
const STEP_ICONS = ["M12 6v6l4 2M12 3a9 9 0 100 18 9 9 0 000-18z", "M12 2l3 7h7l-5.5 4.5L18 21l-6-4-6 4 1.5-7.5L2 9h7z", "M4 12l5 5L20 6", "M4 5h16v11H8l-4 4z"];


// Selos das formas de pagamento aceitas (Pix e principais bandeiras de cartão)
function PayBadges({ dark = true }: { dark?: boolean }) {
  const box = `flex h-8 items-center justify-center rounded-md px-2.5 ${dark ? "bg-white" : "bg-white border border-black/10"}`;
  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Formas de pagamento: Pix, Visa, Mastercard, Elo, American Express e Hipercard">
      <span className={box} title="Pix"><svg viewBox="0 0 24 24" className="h-4 w-4" fill="#32BCAD"><path d="M12 2.5l3.4 3.4-3.4 3.4-3.4-3.4zM5.9 8.6L9.3 12l-3.4 3.4L2.5 12zm12.2 0l3.4 3.4-3.4 3.4-3.4-3.4zM12 14.7l3.4 3.4-3.4 3.4-3.4-3.4z" /></svg><b className="ml-1 text-[11px] text-[#32BCAD]">pix</b></span>
      <span className={box} title="Visa"><b className="text-[13px] italic tracking-tight text-[#1A1F71]">VISA</b></span>
      <span className={box} title="Mastercard"><svg viewBox="0 0 36 22" className="h-5 w-8"><circle cx="13" cy="11" r="9" fill="#EB001B" /><circle cx="23" cy="11" r="9" fill="#F79E1B" fillOpacity=".9" /></svg></span>
      <span className={box} title="Elo"><b className="text-[13px] text-black">elo</b></span>
      <span className={box} title="American Express"><b className="rounded bg-[#2E77BC] px-1 text-[9px] text-white">AMEX</b></span>
      <span className={box} title="Hipercard"><b className="text-[10px] text-[#B3131B]">Hipercard</b></span>
    </div>
  );
}

const LIGHT = new Set(["odontologia", "clinica", "fisioterapia", "nutricao", "psicologia", "estetica", "pilates"]);
const TRUST: Record<"food" | "service", [string, string, string][]> = {
  food: [["Ingredientes frescos", "Escolhidos todos os dias", "M12 3c4 3 6 6 6 9a6 6 0 01-12 0c0-3 2-6 6-9z"], ["Feito na hora", "Do preparo direto para você", "M12 6v6l4 2M12 3a9 9 0 100 18 9 9 0 000-18z"], ["Entrega ou retirada", "Você escolhe como receber", "M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 100-4 2 2 0 000 4zm10 0a2 2 0 100-4 2 2 0 000 4z"], ["Pagamento seguro", "Pix e cartão", "M3 6h18v12H3zM3 10h18"]],
  service: [["Hora marcada", "Sem espera, no seu horário", "M8 3v3M16 3v3M4 8h16M5 5h14v15H5z"], ["Profissionais experientes", "Cuidado em cada detalhe", "M12 2l3 7h7l-5.5 4.5L18 21l-6-4-6 4 1.5-7.5L2 9h7z"], ["Ambiente confortável", "Pensado para você", "M3 11l9-7 9 7v9H3z"], ["Pagamento facilitado", "Pix e cartão", "M3 6h18v12H3zM3 10h18"]],
};

// Fundo ilustrativo das seções: foto do próprio negócio, escurecida e com profundidade (move ao rolar), e luzes 3D
function SectionBg({ src, light, P, A, side = "right" }: { src?: string; light: boolean; P: string; A: string; side?: "left" | "right" }) {
  return (
    <div className="pointer-events-none absolute inset-0 -z-0 overflow-hidden" aria-hidden>
      {src && <div className="absolute -inset-y-24 inset-x-0" data-depth="-0.35"><div className="h-full w-full bg-cover bg-center" style={{ backgroundImage: `url("${src}")`, opacity: light ? 0.1 : 0.22, filter: "blur(2px) saturate(1.1)" }} /></div>}
      <div className="absolute inset-0" style={{ background: light ? "linear-gradient(180deg, var(--bg) 0%, rgba(246,242,236,.75) 30%, rgba(246,242,236,.75) 70%, var(--bg) 100%)" : "linear-gradient(180deg, var(--bg) 0%, rgba(0,0,0,.55) 25%, rgba(0,0,0,.55) 75%, var(--bg) 100%)" }} />
      <span className={`pm-orb ${side === "right" ? "-right-16" : "-left-16"} top-24 h-56 w-56 opacity-60`} data-depth="0.6" style={{ background: `radial-gradient(circle at 35% 30%, ${A}, ${P} 55%, transparent 72%)`, filter: "blur(2px)" }} />
      <span className={`pm-orb ${side === "right" ? "left-[8%]" : "right-[8%]"} bottom-16 h-20 w-20 opacity-70`} data-depth="-0.8" style={{ background: `radial-gradient(circle at 35% 30%, #fff, ${A} 45%, ${P})`, animationDelay: "-3s" }} />
      <div className="pm-stage absolute right-[6%] top-1/3 hidden h-64 w-64 opacity-40 lg:block" data-depth="0.4"><span className="pm-ring inset-0" style={{ color: A, borderColor: A }} /></div>
    </div>
  );
}

// Galeria 3D: as fotos giram num anel em perspectiva (arraste ou passe o mouse para pausar)
function RingGallery({ pics, light, display, upper, HL, kicker, videos = [] }: { pics: string[]; light: boolean; display: string; upper: boolean; HL: string; kicker: React.ReactNode; videos?: VideoSrc[] }) {
  const n = pics.length;
  const r = Math.round(170 / Math.tan(Math.PI / n)) + 40;
  return (
    <section className="relative overflow-hidden py-24">
      <div className="mx-auto max-w-7xl px-5 text-center">
        <div className="pm-rv [&>p]:justify-center">{kicker}<h2 className={`text-4xl leading-[1.04] md:text-[3.4rem] ${upper ? "uppercase tracking-tight" : "font-black tracking-tight"}`} style={{ fontFamily: display }}>Conheça o nosso <span className={upper ? "" : "italic"} style={{ color: HL }}>espaço</span></h2></div>
      </div>
      <div className="pm-stage relative mx-auto mt-14 h-[300px] w-full max-w-5xl sm:h-[380px]" style={{ perspective: "1400px" }}>
        <div className="pm-ring3d absolute left-1/2 top-1/2 h-[220px] w-[160px] sm:h-[280px] sm:w-[210px]" style={{ transformStyle: "preserve-3d", marginLeft: -105, marginTop: -140 }}>
          {pics.map((src, i) => (
            <div key={i} className="absolute inset-0 overflow-hidden rounded-3xl shadow-[0_30px_60px_-20px_rgba(0,0,0,.7)]" style={{ transform: `rotateY(${(360 / n) * i}deg) translateZ(${r}px)`, backfaceVisibility: "hidden", background: light ? "#ddd" : "#111" }}>
              {i % 3 === 1 && videos[Math.floor(i / 3)] ? <VideoTile sources={videos[Math.floor(i / 3)].sources} poster={videos[Math.floor(i / 3)].poster} fallback={src} className="h-full w-full" /> : <div data-src={src} className="h-full w-full bg-cover bg-center" style={{ backgroundImage: `url("${src}")` }} />}
              <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
            </div>
          ))}
        </div>
        <div className="absolute inset-x-0 bottom-0 mx-auto h-10 w-2/3 rounded-[50%] blur-2xl" style={{ background: light ? "rgba(0,0,0,.18)" : `${HL}40` }} />
      </div>
    </section>
  );
}

function PremiumSite({ s, k, vids = [] }: { s: Site; k: Ctx; vids?: StockVideo[] }) {
  const { c, P, A, images, uploaded } = k;
  const kind: "food" | "service" = FOOD.has(k.niche.id) ? "food" : "service";
  const light = LIGHT.has(k.niche.id);
  const fam = DISPLAY[k.niche.id] ?? (light ? "playfair" : "sora");
  const display = FAMILY[fam];
  const upper = fam === "anton";
  const bg = light ? "#f6f2ec" : k.S;
  const fg = light ? "#1b1916" : "#ffffff";
  const HL = light ? P : A; // cor do destaque nos títulos
  const words = c.headline.split(" ");
  const cut = words.length > 4 ? words.length - 2 : Math.max(1, words.length - 1);
  const [h1a, h1b] = [words.slice(0, cut).join(" "), words.slice(cut).join(" ")];
  const slides = images.slice(0, 3);
  const pool = images.length ? images : [""];
  const img = (i: number) => pool[i % pool.length];
  // Foto do produto/serviço: a que combina com o nome (ex.: calabresa, barba, clareamento); senão, as fotos do site em sequência
  // Com fotos próprias/da busca do site, cada cartão pega uma foto diferente (não repete a do topo nem a de outros sites)
  const varied = images.length >= 10;
  const svcImg = (name: string, i: number) => (varied ? img(3 + i) : serviceStock(k.niche.id, name) ?? img(3 + i));
  const svc = c.services.slice(0, 6);
  // Vídeos em movimento do ramo: da chave Pexels (se houver) + biblioteca pronta; misturados com as fotos
  // Cada vídeo aparece uma vez só: o 1º vai no topo, os outros nos cartões/banner/galeria; acabou, entram fotos
  const lib = libraryVideos(k.niche.id, "light", k.seed);
  const media: VideoSrc[] = [...vids.map((v) => ({ sources: [v.sd, v.hd], poster: v.poster })), ...lib];
  const heroSrc = vids[0] ? [vids[0].hd, vids[0].sd] : libraryVideos(k.niche.id, "hd", k.seed)[0]?.sources ?? [];
  const mv = (i: number) => media[i] ?? null;
  const gal = [...new Set([...images.slice(11), ...images.slice(3)])].slice(0, 8);
  const tape = [...svc.map((x) => x.name), ...c.highlights].filter(Boolean);
  const wa = k.wa(kind === "food" ? `Olá, ${s.name}! Quero fazer um pedido.` : `Olá, ${s.name}! Vi o site e quero agendar um horário.`);
  const ctaLabel = kind === "food" ? "Pedir no WhatsApp" : c.cta || "Agendar no WhatsApp";
  const rating = s.rating ? s.rating.toFixed(1).replace(".", ",") : "";
  const map = s.address ? `https://maps.google.com/maps?q=${encodeURIComponent(`${s.name} ${s.address}`)}&z=15&output=embed` : "";
  const word = (k.niche.id === "outro" ? s.name.split(" ")[0] : k.niche.label.split(" ")[0]).toUpperCase();
  const kicker = (t: string) => <p className="mb-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.25em]" style={{ color: HL }}><span className="h-px w-8" style={{ background: HL }} />{t}</p>;
  const H2 = ({ a, b, center }: { a: string; b: string; center?: boolean }) => (
    <h2 className={`text-4xl leading-[1.04] md:text-[3.4rem] ${upper ? "uppercase tracking-tight" : "font-black tracking-tight"} ${center ? "text-center" : ""}`} style={{ fontFamily: display }}>
      {a} <span className={upper ? "" : "italic"} style={{ color: HL }}>{b}</span>
    </h2>
  );
  const navLinks: [string, string][] = [["#servicos", kind === "food" ? "Cardápio" : "Serviços"], ["#sobre", "Sobre"], ["#pedido", kind === "food" ? "Pedido" : "Agendar"], ["#contato", "Contato"]];
  const btn = "pm-shine inline-flex items-center gap-2 rounded-full px-7 py-4 text-sm font-bold uppercase tracking-wider text-white transition hover:-translate-y-0.5";
  const ghost = "inline-flex items-center gap-2 rounded-full border px-7 py-4 text-sm font-bold uppercase tracking-wider transition hover:bg-[var(--fg)] hover:text-[var(--bg)]";
  const card = "rounded-3xl border border-[var(--line)] bg-[var(--card)]";
  const Title = (
    <h1 className={`text-[42px] leading-[.98] sm:text-6xl md:text-[5.2rem] ${upper ? "uppercase tracking-tight" : "font-black tracking-tight"}`} style={{ fontFamily: display }}>
      {h1a.split(" ").map((w, i) => <span key={i}><span className="pm-w" style={{ animationDelay: `${0.15 + i * 0.08}s` }}>{w}</span>{" "}</span>)}
      {h1b.split(" ").map((w, i) => <span key={`b${i}`}>{i ? " " : ""}<span className={`pm-w ${upper ? "" : "italic"}`} style={{ color: HL, animationDelay: `${0.15 + (h1a.split(" ").length + i) * 0.08}s` }}>{w}</span></span>)}
    </h1>
  );
  const Slides = ({ className = "" }: { className?: string }) => (
    <div className={`absolute inset-0 overflow-hidden ${className}`}>
      {(slides.length ? slides : [""]).map((src, i) => (
        <div key={i} className={slides.length > 1 ? "pm-slide absolute inset-0" : "pm-still absolute inset-0"} style={{ animationDelay: `${i * 6}s` }}>
          <Photo src={src} k={k} className="h-full w-full" />
        </div>
      ))}
    </div>
  );

  return (
    <div className="pm min-h-screen overflow-x-clip antialiased" style={{ background: bg, color: fg, fontFamily: "Inter, ui-sans-serif, system-ui", ["--bg" as string]: bg, ["--fg" as string]: fg, ["--mut" as string]: light ? "#5d574f" : "rgba(255,255,255,.66)", ["--card" as string]: light ? "#ffffff" : "rgba(255,255,255,.04)", ["--line" as string]: light ? "rgba(27,25,22,.1)" : "rgba(255,255,255,.1)" }}>
      <link rel="stylesheet" href={PFONTS} precedence="default" />
      <style>{`
        html,body{background:${bg}!important;background-image:none!important}
        .pm-top{padding-top:env(safe-area-inset-top);background:linear-gradient(180deg,rgba(0,0,0,.7),rgba(0,0,0,.35) 70%,transparent)}
        @media (min-width:1024px){.pm-top{background:var(--bg)}}
        .pv-on .pm-top{padding-top:0}
        .pm{position:relative}
        .pm{padding-bottom:calc(76px + env(safe-area-inset-bottom))}
        @media (min-width:1024px){.pm{padding-bottom:0}}
        .pm-menu>summary::-webkit-details-marker{display:none}
        .pm ::selection{background:${P};color:#fff}
        .pm .mut{color:var(--mut)}
        @keyframes pmMarq{to{transform:translateX(-50%)}}
        @keyframes pmMarqR{from{transform:translateX(-50%)}to{transform:translateX(0)}}
        @keyframes pmUp{from{opacity:0;transform:perspective(1100px) rotateX(16deg) translateY(46px) scale(.95)}to{opacity:1;transform:none}}
        @keyframes pmWord{from{opacity:0;transform:translateY(.45em)}to{opacity:1;transform:none}}
        @keyframes pmSlide{0%{opacity:0;transform:scale(1.12)}6%{opacity:1}33%{opacity:1}40%{opacity:0;transform:scale(1)}100%{opacity:0;transform:scale(1)}}
        @keyframes pmKb{from{transform:scale(1.02)}to{transform:scale(1.14) translate(-2%,-1%)}}
        @keyframes pmDrift{from{transform:translateX(0)}to{transform:translateX(-30%)}}
        @keyframes pmFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}
        @keyframes pmShine{0%{transform:translateX(-120%) skewX(-20deg)}60%,100%{transform:translateX(240%) skewX(-20deg)}}
        @keyframes pmNudge{0%,86%,100%{transform:translateY(0)}90%{transform:translateY(-8px)}94%{transform:translateY(0)}97%{transform:translateY(-4px)}}
        @keyframes pmBubble{0%,8%{opacity:0;transform:translateY(8px) scale(.9)}12%,88%{opacity:1;transform:none}96%,100%{opacity:0;transform:translateY(8px) scale(.9)}}
        @keyframes pmBar{from{transform:scaleX(0)}to{transform:scaleX(1)}}
        .pm-in{animation:pmUp 1s cubic-bezier(.2,.8,.2,1) both}
        .pm-w{display:inline-block;animation:pmWord .8s cubic-bezier(.2,.8,.2,1) both}
        .pm-slide{opacity:0;animation:pmSlide 18s linear infinite}
        .pm-still>div>div:last-child,.pm-kb>div:last-child{animation:pmKb 16s ease-in-out infinite alternate}
        .pm-marq{animation:pmMarq 30s linear infinite}.pm-marq-r{animation:pmMarqR 36s linear infinite}
        .pm-drift{animation:pmDrift 40s linear infinite alternate}
        .pm-float{animation:pmFloat 6s ease-in-out infinite}
        .pm-shine{position:relative;overflow:hidden}
        .pm-shine:after{content:"";position:absolute;inset:0;width:40%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.4),transparent);animation:pmShine 3.4s ease-in-out infinite}
        .pm-nudge{animation:pmNudge 4s ease-in-out infinite}.pm-bubble{animation:pmBubble 12s 2.5s ease-in-out infinite both}
        .pm-dot{animation:pmBar 6s linear infinite;transform-origin:left}
        .pm-card{transition:transform .5s cubic-bezier(.2,.8,.2,1),box-shadow .5s}
        .pm-card:hover{transform:translateY(-8px);box-shadow:0 30px 60px -28px rgba(0,0,0,${light ? ".35" : ".9"})}
        .pm-card:hover .pm-zoom>div:last-child{transform:scale(1.08)}
        .pm-zoom>div:last-child{transition:transform 1.2s cubic-bezier(.2,.8,.2,1)}
        .pm-ph3{transform-style:preserve-3d}
        @supports (animation-timeline: view()){.pm-rv{animation:pmUp linear both;animation-timeline:view();animation-range:entry 0% cover 26%}}
        .pm-js .pm-rv{opacity:0;transform:perspective(1100px) rotateX(16deg) translateY(46px) scale(.95);transform-origin:50% 100%;transition:opacity .9s ease,transform 1s cubic-bezier(.2,.8,.2,1)}
        .pm-js .pm-rv.pm-on{opacity:1;transform:none}
        .pm-grain{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence baseFrequency='.8' numOctaves='3'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.05'/%3E%3C/svg%3E")}
        .pm-tilt{transform-style:preserve-3d;transition:transform .35s cubic-bezier(.2,.8,.2,1);will-change:transform;position:relative}
        .pm-tilt:after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:var(--go,0);transition:opacity .3s;background:radial-gradient(circle at var(--gx,50%) var(--gy,50%),rgba(255,255,255,.28),transparent 55%)}
        .pm-pop{transform:translateZ(60px)}
        [data-depth]{will-change:transform;transition:transform .12s linear}
        @keyframes pmSpin{to{transform:rotateX(72deg) rotateZ(360deg)}}
        @keyframes pmSpinB{to{transform:rotateY(70deg) rotateZ(-360deg)}}
        @keyframes pmOrb{0%,100%{transform:translate3d(0,0,0) scale(1)}50%{transform:translate3d(0,-26px,0) scale(1.06)}}
        .pm-ring{position:absolute;border-radius:9999px;border:2px solid;transform:rotateX(72deg);animation:pmSpin 14s linear infinite;box-shadow:0 0 40px currentColor,inset 0 0 30px currentColor;opacity:.55}
        .pm-ring.b{animation:pmSpinB 18s linear infinite;transform:rotateY(70deg);opacity:.4}
        .pm-orb{position:absolute;border-radius:9999px;filter:blur(.5px);animation:pmOrb 7s ease-in-out infinite;box-shadow:inset -14px -18px 40px rgba(0,0,0,.45),inset 10px 12px 30px rgba(255,255,255,.35),0 30px 60px -20px rgba(0,0,0,.6)}
        .pm-stage{perspective:1000px}
        @keyframes pmRing3d{from{transform:rotateX(-6deg) rotateY(0)}to{transform:rotateX(-6deg) rotateY(-360deg)}}
        .pm-ring3d{animation:pmRing3d 36s linear infinite}
        .pm-ring3d:hover{animation-play-state:paused}
        @media (prefers-reduced-motion: reduce){.pm *{animation:none!important}.pm-slide:first-child{opacity:1}}
      `}</style>

      {/* topo: no celular ele NÃO fica preso no alto (a barra do relógio do iPhone borra tudo o que passa por baixo);
          ele começa abaixo do relógio, nítido, e o menu fica na barra de baixo, no alcance do polegar */}
      <header className="pm-top absolute inset-x-0 top-0 z-40 text-white lg:sticky lg:border-b lg:border-[var(--line)] lg:text-[var(--fg)]">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-5 pb-3 pt-3 lg:py-3.5">
          {s.logoUrl ? <img src={s.logoUrl} alt={s.name} className="h-12 w-auto max-w-[150px] shrink-0 object-contain lg:h-11 lg:max-w-[160px]" /> : (
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 bg-black/30 text-sm font-black lg:bg-transparent" style={{ borderColor: HL, color: HL, fontFamily: display }}>{k.initials}</span>
          )}
          <b className={`min-w-0 truncate text-lg leading-tight [text-shadow:0_1px_8px_rgba(0,0,0,.55)] lg:[text-shadow:none] ${upper ? "uppercase tracking-wide" : ""}`} style={{ fontFamily: display }}>{s.name}</b>
          <nav className="ml-auto hidden items-center gap-7 text-[12px] font-semibold uppercase tracking-widest lg:flex">
            {navLinks.map(([h, t]) => <a key={h} href={h} className="mut transition hover:opacity-100" style={{ color: "var(--mut)" }}>{t}</a>)}
          </nav>
          {wa && <a href={wa} className="pm-shine ml-auto hidden rounded-full px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-lg lg:ml-6 lg:inline-block" style={{ background: P }}>{ctaLabel} →</a>}
        </div>
      </header>

      {/* abertura cinematográfica: ao rolar, a câmera entra nas fotos e as frases aparecem (estilo site 3D) */}
      <ScrollCinema
        images={[...slides, ...images.slice(slides.length, 5)]}
        video={(s.content as { heroVideo?: string } | null)?.heroVideo || (s.content as { videoFile?: string } | null)?.videoFile || undefined}
        videoSources={heroSrc}
        lines={[
          { kicker: `${k.niche.id === "outro" ? (s.category || "Atendimento") : k.niche.label}${s.city ? ` · ${s.city}` : ""}`, title: c.headline, text: c.subtitle },
          { kicker: kind === "food" ? "Feito para você" : "Experiência", title: c.highlights[0] || (kind === "food" ? "Sabor que faz voltar" : "Cuidado em cada detalhe"), text: svc.slice(0, 3).map((x) => x.name).join(" · ") },
          { kicker: rating ? `${rating} ★ no Google` : "Atendimento", title: c.highlights[1] || (kind === "food" ? "Do forno direto para você" : "No seu horário, do seu jeito"), text: c.about.slice(0, 140) },
          { kicker: s.name, title: kind === "food" ? "Bateu a vontade? Peça agora." : "Agende o seu horário hoje.", text: kind === "food" ? "Pedido rápido pelo WhatsApp: retire ou receba em casa." : "Atendimento rápido pelo WhatsApp, sem aplicativo." },
        ]}
        cta={wa} ctaLabel={ctaLabel} color={P} accent={HL} font={display} upper={upper}
        hero={undefined} orbit={[]} round={kind === "food"} cutouts={cutoutPhotos(k.niche.id, k.seed)}
      />

      {/* faixa de confiança */}
      <section className="relative z-10 border-y border-[var(--line)]" style={{ background: light ? "#fff" : "rgba(255,255,255,.03)" }}>
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-4 gap-y-6 px-5 py-8 md:grid-cols-4">
          {TRUST[kind].map(([t, d, icon], i) => (
            <div key={t} className="pm-rv flex items-center gap-3" style={{ animationDelay: `${i * 0.08}s` }}>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border sm:h-12 sm:w-12" style={{ borderColor: `${HL}66`, color: HL }}><svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={icon} /></svg></span>
              <span><b className="block text-sm">{t}</b><span className="text-xs mut">{d}</span></span>
            </div>
          ))}
        </div>
      </section>

      {/* explore (círculos com foto, como nos modelos) */}
      {svc.length >= 3 && (
        <section className="pt-20">
          <div className="mx-auto max-w-7xl px-5">
            <div className="pm-rv">{kicker(kind === "food" ? "Explore" : "Escolha")}<H2 a={kind === "food" ? "Explore o nosso" : "Encontre o seu"} b={kind === "food" ? "cardápio" : "serviço"} /></div>
            <div className="mt-10 flex gap-6 overflow-x-auto pb-2 md:justify-center md:gap-12">
              {svc.map((x, i) => (
                <a key={x.name} href={k.wa(kind === "food" ? `Olá, ${s.name}! Quero pedir: ${x.name}.` : `Olá, ${s.name}! Quero agendar: ${x.name}.`) ?? "#servicos"} className="pm-rv group flex w-28 shrink-0 flex-col items-center text-center" style={{ animationDelay: `${i * 0.06}s` }}>
                  <span className="relative block h-24 w-24 overflow-hidden rounded-full border-2 transition group-hover:scale-105" style={{ borderColor: `${HL}88` }}><Photo src={svcImg(x.name, i)} k={k} className="pm-zoom h-full w-full" /></span>
                  <span className="mt-3 text-xs font-bold uppercase tracking-wider">{x.name}</span>
                </a>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* serviços / cardápio em cartões com foto */}
      <section id="servicos" className="relative isolate overflow-hidden py-24">
        <SectionBg src={img(2)} light={light} P={P} A={A} />
        <div className="relative mx-auto max-w-7xl px-5">
          <div className="pm-rv flex flex-wrap items-end justify-between gap-4">
            <div>{kicker(kind === "food" ? "Cardápio" : "Serviços")}<H2 a={kind === "food" ? "Os mais" : "O que a gente"} b={kind === "food" ? "pedidos" : "faz por você"} /></div>
            {wa && <a href={wa} className="text-sm font-bold uppercase tracking-wider" style={{ color: HL }}>{kind === "food" ? "Pedir agora" : "Agendar agora"} →</a>}
          </div>
          <div className={`mt-12 grid gap-5 sm:grid-cols-2 ${svc.length === 2 || svc.length === 4 ? "lg:grid-cols-2" : svc.length === 1 ? "" : "lg:grid-cols-3"}`}>
            {svc.map((x, i) => (
              <div key={x.name} className={`pm-rv ${svc.length % 3 === 2 && svc.length > 2 && i === 0 ? "lg:col-span-2" : ""} ${svc.length % 2 === 1 && svc.length > 1 && i === svc.length - 1 ? "sm:col-span-2 lg:col-span-1" : ""}`} style={{ animationDelay: `${(i % 3) * 0.08}s` }}><article className={`pm-card pm-tilt group h-full overflow-hidden ${card}`} data-tilt="9">
                <div className="relative">
                  {i % 2 === 0 && mv(1 + i) ? (
                    <div className={`relative w-full overflow-hidden ${svc.length === 2 || svc.length === 4 ? "aspect-[16/9]" : "aspect-[4/3]"}`} style={{ background: P }}>
                      <VideoTile sources={mv(1 + i)!.sources} poster={mv(1 + i)!.poster} fallback={svcImg(x.name, i)} className="h-full w-full scale-105 transition duration-700 group-hover:scale-110" />
                    </div>
                  ) : <Photo src={svcImg(x.name, i)} k={k} className={`pm-zoom w-full ${svc.length === 2 || svc.length === 4 ? "aspect-[16/9]" : "aspect-[4/3]"}`} />}
                  {i === 0 && <span className="absolute left-4 top-4 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white" style={{ background: P }}>{kind === "food" ? "Mais pedido" : "Mais procurado"}</span>}
                </div>
                <div className="p-6">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className={`text-xl ${upper ? "uppercase" : "font-black"}`} style={{ fontFamily: display }}>{x.name}</h3>
                    <span className="shrink-0 pt-1 text-sm font-bold" style={{ color: HL }}>{x.price}</span>
                  </div>
                  {x.description && <p className="mt-2 text-sm mut">{x.description}</p>}
                  {k.waNum && <a href={k.wa(kind === "food" ? `Olá, ${s.name}! Quero pedir: ${x.name}.` : `Olá, ${s.name}! Quero agendar: ${x.name}.`) ?? "#"} className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full py-3 text-xs font-bold uppercase tracking-wider text-white transition hover:brightness-110" style={{ background: P }}><WaIcon className="h-4 w-4" /> {kind === "food" ? "Pedir este" : "Agendar"}</a>}
                </div>
              </article></div>
            ))}
          </div>
        </div>
      </section>

      {/* galeria 3D */}
      {gal.length >= 5 && <RingGallery pics={gal} videos={media.slice(3 + svc.length, 6 + svc.length)} light={light} display={display} upper={upper} HL={HL} kicker={kicker("Galeria")} />}

      {/* faixa animada */}
      {tape.length > 0 && (
        <div className="overflow-hidden py-4" style={{ background: P }}>
          <div className="pm-marq flex w-max gap-10 whitespace-nowrap text-white">
            {[...tape, ...tape, ...tape, ...tape].map((t, i) => <span key={i} className={`flex items-center gap-10 text-xl md:text-2xl ${upper ? "uppercase" : "font-black italic"}`} style={{ fontFamily: display }}>{t}<span className="opacity-60">✦</span></span>)}
          </div>
        </div>
      )}

      {/* banner de oferta */}
      <section className="py-24">
        <div className="mx-auto max-w-7xl px-5">
          <div className="pm-rv relative grid overflow-hidden rounded-[2rem] md:grid-cols-2" style={{ background: light ? "#1b1916" : "#000" }}>
            <div className="relative z-10 p-8 text-white md:p-14">
              <p className="text-[11px] font-bold uppercase tracking-[.25em]" style={{ color: light ? A : HL }}>{kind === "food" ? "Peça pelo WhatsApp" : "Primeira vez aqui?"}</p>
              <h2 className={`mt-3 text-4xl md:text-5xl ${upper ? "uppercase" : "font-black"}`} style={{ fontFamily: display }}>{kind === "food" ? "Bateu a vontade? A gente prepara agora." : "Fale com a gente e garanta o seu horário."}</h2>
              <p className="mt-4 max-w-md text-white/70">{kind === "food" ? "Escolha, mande a mensagem e pronto: retire no balcão ou receba em casa." : "Atendimento rápido pelo WhatsApp, sem aplicativo e sem complicação."}</p>
              {wa && <a href={wa} className={`${btn} mt-8`} style={{ background: P }}><WaIcon className="h-5 w-5" /> {ctaLabel}</a>}
            </div>
            <div className="relative min-h-[260px]">{mv(2 + svc.length) ? <VideoTile sources={mv(2 + svc.length)!.sources} poster={mv(2 + svc.length)!.poster} fallback={img(9)} className="absolute inset-0 h-full w-full" /> : <Photo src={img(9)} k={k} className="pm-kb absolute inset-0" />}<div className="absolute inset-0 bg-gradient-to-r from-black via-black/30 to-transparent md:from-black" /></div>
          </div>
        </div>
      </section>

      {/* sobre */}
      <section id="sobre" className="relative isolate overflow-hidden py-24">
        <SectionBg src={img(3)} light={light} P={P} A={A} side="left" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 md:grid-cols-2">
          <div className="pm-rv relative pb-10 pr-10">
            {mv(1 + svc.length) ? <div className="aspect-[4/5] w-full overflow-hidden rounded-[2rem] shadow-2xl" style={{ background: P }}><VideoTile sources={mv(1 + svc.length)!.sources} poster={mv(1 + svc.length)!.poster} fallback={img(10)} className="h-full w-full" /></div> : <Photo src={img(10)} k={k} className="pm-kb aspect-[4/5] w-full rounded-[2rem] shadow-2xl" />}
            <div className="absolute bottom-0 right-0 w-[46%]" data-depth="-0.5"><Photo src={img(6)} k={k} className="pm-float aspect-square w-full rounded-[1.5rem] border-8 border-[var(--bg)] shadow-2xl" /></div>
          </div>
          <div className="pm-rv">
            {kicker("Sobre nós")}
            <H2 a="Feito com cuidado," b="do jeito certo" />
            <p className="mt-6 text-lg leading-relaxed mut">{c.about}</p>
            <ul className="mt-8 grid gap-3 sm:grid-cols-2">
              {STEPS[kind].map(([t, d], i) => (
                <li key={t} className={`flex gap-3 p-4 ${card}`}>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full" style={{ background: `${P}22`, color: HL }}><svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={STEP_ICONS[i]} /></svg></span>
                  <span><b className="block text-sm">{t}</b><span className="text-xs mut">{d}</span></span>
                </li>
              ))}
            </ul>
            {(rating || svc.length) && (
              <div className="mt-8 grid grid-cols-3 gap-3 border-t border-[var(--line)] pt-6">
                {rating && <div><p className="text-3xl font-black" style={{ color: HL, fontFamily: display }}>{rating}</p><p className="text-xs mut">nota no Google</p></div>}
                {s.ratingCount ? <div><p className="text-3xl font-black" style={{ color: HL, fontFamily: display }}>{s.ratingCount}</p><p className="text-xs mut">avaliações</p></div> : null}
                <div><p className="text-3xl font-black" style={{ color: HL, fontFamily: display }}>{svc.length}</p><p className="text-xs mut">{kind === "food" ? "opções no cardápio" : "serviços"}</p></div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* galeria */}
      <section className="pb-24">
        <div className="mx-auto max-w-7xl px-5">
          <div className="pm-rv">{kicker(uploaded.length >= 3 ? "Por dentro" : "Inspiração")}<H2 a="Um pouco do nosso" b="dia a dia" /></div>
          <div className="mt-10 grid auto-rows-[150px] grid-cols-2 gap-3 md:auto-rows-[210px] md:grid-cols-4">
            {[0, 1, 2, 3, 4].map((i) => <Photo key={i} src={img(i + 7)} k={k} className={`pm-rv pm-kb rounded-2xl ${i === 0 ? "col-span-2 row-span-2" : ""}`} />)}
          </div>
        </div>
      </section>

      <VideoBlock s={s} dark={!light} />

      {/* pedido / agendamento */}
      {k.waNum && (
        <section id="pedido" className="relative overflow-hidden py-24" style={{ background: light ? "#1b1916" : "rgba(255,255,255,.03)", color: "#fff" }}>
          <div className="absolute inset-0 opacity-20"><Photo src={img(3)} k={k} className="h-full w-full blur-sm" /></div>
          <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 md:grid-cols-2">
            <div className="pm-rv">
              <p className="mb-3 text-[11px] font-bold uppercase tracking-[.25em]" style={{ color: light ? A : HL }}>{kind === "food" ? "Peça agora" : "Agende agora"}</p>
              <h2 className={`text-4xl md:text-[3.4rem] ${upper ? "uppercase" : "font-black"}`} style={{ fontFamily: display }}>{kind === "food" ? "Monte o seu pedido" : "Seu horário em 30 segundos"}</h2>
              <p className="mt-5 max-w-md text-white/70">{kind === "food" ? "Escolha os itens, diga como quer receber e mande direto para o nosso WhatsApp. A gente confirma rapidinho." : "Escolha o serviço, o dia e o período. A mensagem chega pronta no nosso WhatsApp e a gente confirma o horário."}</p>
              <p className="mt-8 mb-2 text-[11px] font-bold uppercase tracking-widest text-white/50">Formas de pagamento</p>
              <PayBadges />
            </div>
            <div className="pm-rv"><OrderCard kind={kind} name={s.name} whatsapp={k.waNum} services={svc.map((x) => ({ name: x.name, price: x.price }))} primary={P} display={display} /></div>
          </div>
        </section>
      )}

      {/* avaliações reais */}
      {(rating || (c.showTestimonials && c.testimonials.length > 0)) && (
        <section className="py-24">
          <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 md:grid-cols-[.8fr_1.2fr]">
            {rating && (
              <div className={`pm-rv p-8 text-center ${card}`}>
                <p className="text-7xl font-black" style={{ fontFamily: display, color: HL }}>{rating}</p>
                <div className="mt-3 flex justify-center"><Stars value={s.rating ?? 5} size="h-6 w-6" /></div>
                <p className="mt-3 text-sm mut">no Google{s.ratingCount ? ` · ${s.ratingCount} avaliações` : ""}</p>
                {k.maps && <a href={k.maps} target="_blank" rel="noreferrer" className="mt-5 inline-block text-xs font-bold uppercase tracking-wider" style={{ color: HL }}>Ver avaliações no Google →</a>}
              </div>
            )}
            <div className="pm-rv">
              {kicker("Quem já veio, volta")}
              <H2 a="A opinião de quem" b="conhece" />
              {c.showTestimonials && c.testimonials.slice(0, 2).map((t) => <blockquote key={t.name} className="mt-6 border-l-2 pl-5 mut" style={{ borderColor: HL }}>“{t.text}”<footer className="mt-2 text-sm font-bold" style={{ color: fg }}>{t.name}</footer></blockquote>)}
            </div>
          </div>
        </section>
      )}

      {/* FAQ */}
      {c.faq.length > 0 && (
        <section className="py-20">
          <div className="mx-auto max-w-3xl px-5">
            <div className="pm-rv text-center">{kicker("Dúvidas")}<H2 a="Perguntas" b="frequentes" center /></div>
            <div className="mt-10 space-y-3">
              {c.faq.map((f) => (
                <details key={f.q} className={`pm-rv group p-5 ${card}`}>
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">{f.q}<span className="text-2xl leading-none transition group-open:rotate-45" style={{ color: HL }}>+</span></summary>
                  <p className="mt-3 mut">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* contato */}
      <section id="contato" className="py-24">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 md:grid-cols-2">
          <div className="pm-rv">
            {kicker("Onde estamos")}
            <H2 a="Venha nos" b="visitar" />
            {s.address && <p className="mt-6 mut">📍 {s.address}</p>}
            {s.phone && <p className="mt-2 mut">📞 {s.phone}</p>}
            <div className={`mt-6 p-5 ${card}`}><Hours hours={k.hours} /></div>
            {wa && <a href={wa} className={`${btn} mt-6`} style={{ background: P }}><WaIcon className="h-5 w-5" /> Falar no WhatsApp</a>}
          </div>
          <div className="pm-rv min-h-[320px] overflow-hidden rounded-3xl border border-[var(--line)]">
            {map ? <iframe src={map} title={`Mapa ${s.name}`} loading="lazy" className={`h-full min-h-[320px] w-full ${light ? "" : "grayscale-[.4] invert-[.9] hue-rotate-180"}`} /> : <Photo src={img(2)} k={k} className="h-full min-h-[320px] w-full" />}
          </div>
        </div>
      </section>

      {tape.length > 0 && (
        <div className="overflow-hidden border-y border-[var(--line)] py-4">
          <div className="pm-marq-r flex w-max gap-10 whitespace-nowrap">
            {[...tape, ...tape, ...tape, ...tape].map((t, i) => <span key={i} className={`text-4xl md:text-6xl ${upper ? "uppercase" : "font-black italic"}`} style={{ fontFamily: display, WebkitTextStroke: `1px ${HL}`, color: "transparent", opacity: 0.5 }}>{t} ✦</span>)}
          </div>
        </div>
      )}

      {/* rodapé */}
      <footer className="pb-28 pt-16 md:pb-10" style={{ background: light ? "#1b1916" : "#00000040", color: "#fff" }}>
        <div className="mx-auto grid max-w-7xl gap-10 px-5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <b className={`text-xl ${upper ? "uppercase" : ""}`} style={{ fontFamily: display }}>{s.name}</b>
            <p className="mt-3 text-sm text-white/60">{c.subtitle}</p>
          </div>
          <div><p className="mb-3 text-xs font-bold uppercase tracking-widest text-white/50">{kind === "food" ? "Cardápio" : "Serviços"}</p><ul className="space-y-1.5 text-sm text-white/75">{svc.slice(0, 5).map((x) => <li key={x.name}>{x.name}</li>)}</ul></div>
          <div><p className="mb-3 text-xs font-bold uppercase tracking-widest text-white/50">Contato</p><ul className="space-y-1.5 text-sm text-white/75">{s.phone && <li>{s.phone}</li>}{s.address && <li>{s.address}</li>}{s.instagram && <li>@{s.instagram}</li>}</ul></div>
          <div><p className="mb-3 text-xs font-bold uppercase tracking-widest text-white/50">Horários</p><div className="text-white/75"><Hours hours={k.hours} /></div></div>
        </div>
        <div className="mx-auto mt-12 flex max-w-7xl flex-wrap items-center justify-between gap-4 border-t border-white/10 px-5 pt-6">
          <p className="text-xs text-white/40">© {new Date().getFullYear()} {s.name}{s.city ? ` · ${s.city}` : ""}</p>
          <div className="flex items-center gap-3"><span className="text-[11px] font-bold uppercase tracking-widest text-white/50">Aceitamos</span><PayBadges /></div>
        </div>
      </footer>

      {wa && (
        <>
          {/* WhatsApp flutuante (computador e celular): bolinha verde brilhante com selo de mensagem e balão */}
          <div className="fixed bottom-[calc(5.6rem+env(safe-area-inset-bottom))] right-4 z-50 flex flex-col items-end gap-2 lg:bottom-6 lg:right-6">
            <div className="pm-bubble hidden max-w-[230px] rounded-2xl rounded-br-sm bg-white px-4 py-2.5 text-sm font-medium text-slate-800 shadow-2xl sm:block">Olá! 👋 {kind === "food" ? "Bateu a fome? Peça por aqui." : "Quer agendar? Chama a gente!"}</div>
            <a href={wa} aria-label="Falar no WhatsApp" className="pm-nudge group relative flex items-center gap-2 rounded-full p-[3px] text-white shadow-[0_14px_44px_rgba(37,211,102,.65)] transition hover:scale-105" style={{ background: "linear-gradient(135deg,#5cf08f,#128c4b)" }}>
              <span className="absolute -inset-1.5 animate-ping rounded-full bg-[#25D366] opacity-25" />
              <span className="relative flex h-14 items-center gap-2 rounded-full px-3.5 lg:h-16 lg:pr-6" style={{ background: "radial-gradient(circle at 30% 25%,#4ee887,#25D366 55%,#169c50)" }}>
                <WaIcon className="h-8 w-8 drop-shadow lg:h-9 lg:w-9" />
                <span className="hidden text-sm font-extrabold tracking-wide lg:inline">Fale conosco</span>
              </span>
              <span className="absolute -right-0.5 -top-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-red-500 text-[10px] font-black">1</span>
            </a>
          </div>
          <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-2 border-t border-[var(--line)] px-3 pt-3 lg:hidden" style={{ background: bg, paddingBottom: "calc(.75rem + env(safe-area-inset-bottom))" }}>
            <details className="pm-menu relative shrink-0">
              <summary aria-label="Menu" className="flex h-12 w-12 cursor-pointer list-none items-center justify-center rounded-full border border-[var(--line)]" style={{ background: "var(--card)" }}>
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
              </summary>
              <div className="absolute bottom-16 left-0 w-60 overflow-hidden rounded-2xl border border-[var(--line)] p-2 shadow-2xl" style={{ background: light ? "#fff" : bg }}>
                {navLinks.map(([h, t]) => <a key={h} href={h} className="block rounded-xl px-4 py-3.5 text-sm font-semibold uppercase tracking-wider active:bg-[var(--card)]">{t}</a>)}
              </div>
            </details>
            <a href="#pedido" className="flex h-12 flex-1 items-center justify-center rounded-full border border-[var(--line)] text-xs font-bold uppercase tracking-wider">{kind === "food" ? "Montar pedido" : "Agendar"}</a>
            <a href={wa} className="pm-shine flex h-12 flex-[1.3] items-center justify-center gap-2 rounded-full text-xs font-bold uppercase tracking-wider text-white" style={{ background: P }}><WaIcon className="h-4 w-4" /> {kind === "food" ? "Pedir agora" : "WhatsApp"}</a>
          </div>
        </>
      )}
      <Reveal />
      <Motion3D />
      <PhotoFix />
    </div>
  );
}

function BioPage({ s, k, vids = [] }: { s: Site; k: Ctx; vids?: StockVideo[] }) {
  const { c, P, S, A, images } = k;
  const tv = themeVideo(s, k, vids);
  const btn = "flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-4 text-[15px] font-bold shadow-lg transition hover:-translate-y-0.5 active:scale-[.99]";
  return (
    <div className="relative min-h-screen overflow-hidden text-white antialiased" style={{ background: S }}>
      {tv ? <ThemeVideo v={tv} fallback={images[0]} className="absolute inset-0 h-full w-full opacity-45" />
        : images[0] && <div className="absolute inset-0 scale-110 bg-cover bg-center opacity-40 blur-2xl" style={{ backgroundImage: `url("${images[0]}")` }} />}
      <div className="absolute inset-0" style={{ background: `radial-gradient(600px 400px at 50% -10%, ${P}88, transparent 70%), linear-gradient(180deg, transparent, ${S} 70%)` }} />
      <style>{`html,body{background:${S}!important;background-image:none!important}`}</style>
      <main className="relative mx-auto flex max-w-md flex-col items-center px-5 pb-16 pt-12" style={{ paddingTop: "calc(3rem + env(safe-area-inset-top))" }}>
        <div className="relative">
          <div className="absolute -inset-1.5 rounded-full opacity-80 blur-md" style={{ background: `conic-gradient(${P}, ${A}, ${P})` }} />
          {s.logoUrl ? <img src={s.logoUrl} alt={s.name} className="relative h-28 w-28 rounded-full border-4 object-cover" style={{ borderColor: S }} />
            : <Photo src={images[0]} k={k} emoji className="h-28 w-28 rounded-full border-4" />}
        </div>
        <h1 className="mt-5 text-center text-2xl font-black tracking-tight">{s.name}</h1>
        {s.instagram && <div className="text-sm text-white/60">@{s.instagram}</div>}
        <p className="mt-3 text-center text-[15px] leading-relaxed text-white/80">{c.subtitle}</p>
        {s.rating ? <div className="mt-3 flex items-center gap-2 text-sm"><Stars value={s.rating} /><b>{s.rating.toLocaleString("pt-BR", { minimumFractionDigits: 1 })}</b><span className="text-white/60">no Google</span></div> : null}

        <div className="mt-8 w-full space-y-3">
          {k.wa() && <a href={k.wa()!} className={btn} style={{ background: "#25D366" }}><WaIcon /> {c.cta}</a>}
          {k.pay && <a href={k.pay} target="_blank" rel="noreferrer" className={btn} style={{ background: P }}>💳 Pagar / Comprar online</a>}
          {s.instagram && <a href={`https://instagram.com/${s.instagram}`} className={`${btn} border border-white/15 bg-white/10 backdrop-blur`}>📸 Instagram</a>}
          {k.maps && <a href={k.maps} target="_blank" rel="noreferrer" className={`${btn} border border-white/15 bg-white/10 backdrop-blur`}>📍 Como chegar</a>}
        </div>

        <h2 className="mb-3 mt-10 w-full text-xs font-bold uppercase tracking-[.2em] text-white/60">Serviços</h2>
        <div className="w-full space-y-2.5">
          {c.services.map((sv, i) => (
            <a key={i} href={k.wa(`Olá ${s.name}! Tenho interesse em: ${sv.name}`) ?? "#"} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[.07] p-4 backdrop-blur transition hover:bg-white/[.12]">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-black" style={{ background: P }}>{i + 1}</span>
              <span className="min-w-0 flex-1"><b className="block truncate">{sv.name}</b><span className="line-clamp-1 text-xs text-white/60">{sv.description}</span></span>
              {sv.price && <span className="shrink-0 text-sm font-black" style={{ color: A }}>{sv.price}</span>}
            </a>
          ))}
        </div>

        {c.showTestimonials && c.testimonials[0] && (
          <figure className="mt-8 w-full rounded-2xl border border-white/10 bg-white/[.06] p-5 backdrop-blur">
            <Stars /><blockquote className="mt-2 text-sm text-white/85">“{c.testimonials[0].text}”</blockquote><figcaption className="mt-2 text-xs font-bold text-white/60">— {c.testimonials[0].name}</figcaption>
          </figure>
        )}
        {k.hours.length > 0 && <div className="mt-6 w-full rounded-2xl border border-white/10 bg-white/[.06] p-5 text-white/90 backdrop-blur"><h3 className="mb-1 text-xs font-bold uppercase tracking-[.2em] text-white/60">Horários</h3><Hours hours={k.hours} /></div>}
        {s.address && <p className="mt-6 text-center text-xs text-white/50">📍 {s.address}</p>}
        <p className="mt-8 text-[11px] text-white/30">© {new Date().getFullYear()} {s.name}</p>
      </main>
    </div>
  );
}

// ============================ PÁGINA DE VENDAS ============================
function SalesPage({ s, k, vids = [] }: { s: Site; k: Ctx; vids?: StockVideo[] }) {
  const { c, P, S, A, images } = k;
  const tv = themeVideo(s, k, vids);
  const o = c.offer;
  const buy = k.pay || k.wa(`Olá ${s.name}! Quero aproveitar: ${o.title}`) || "#";
  const Cta = ({ big }: { big?: boolean }) => (
    <a href={buy} target={k.pay ? "_blank" : undefined} rel="noreferrer" className={`inline-flex items-center justify-center gap-2 rounded-2xl font-black uppercase tracking-wide text-white transition hover:-translate-y-0.5 hover:brightness-110 ${big ? "px-10 py-5 text-lg" : "px-7 py-4"}`} style={{ background: `linear-gradient(135deg, ${P}, ${A})`, boxShadow: `0 20px 50px -10px ${P}aa` }}>{o.cta} →</a>
  );
  return (
    <div className="min-h-screen bg-white pb-24 text-slate-800 antialiased md:pb-0">
      <style>{`html,body{background:${P}!important;background-image:none!important}`}</style>
      <div className="py-2.5 text-center text-xs font-bold uppercase tracking-[.2em] text-white" style={{ background: P, paddingTop: "calc(.625rem + env(safe-area-inset-top))" }}>🔥 Oferta especial por tempo limitado</div>
      <section className="relative overflow-hidden text-white" style={{ background: `radial-gradient(800px 500px at 80% 0%, ${P}55, transparent 60%), ${S}` }}>
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 md:grid-cols-[1.1fr_1fr] md:py-28">
          <div>
            <div className="flex items-center gap-3"><Logo s={s} k={k} size={40} /><b>{s.name}</b></div>
            <h1 className="mt-6 text-4xl font-black leading-[1.05] tracking-tight md:text-6xl">{o.title}</h1>
            <p className="mt-5 text-lg text-white/80">{o.subtitle}</p>
            <div className="mt-8 flex items-end gap-4">
              {o.oldPrice && <span className="text-xl text-white/50 line-through">{o.oldPrice}</span>}
              {o.price && <span className="text-5xl font-black" style={{ color: A }}>{o.price}</span>}
            </div>
            <div className="mt-8"><Cta big /></div>
            <p className="mt-4 flex items-center gap-2 text-sm text-white/60">🔒 Pagamento 100% seguro · Pix ou cartão de crédito</p>
          </div>
          <div className="relative">
            <div className="absolute -inset-6 rounded-[2.5rem] opacity-40 blur-3xl" style={{ background: P }} />
            {tv ? <ThemeVideo v={tv} fallback={images[0]} className="relative aspect-square w-full rounded-[2rem] bg-black shadow-2xl" /> : <Photo src={images[0]} k={k} emoji className="aspect-square w-full rounded-[2rem] shadow-2xl" />}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-5 py-20">
        <h2 className="text-center text-3xl font-black tracking-tight md:text-4xl">O que você recebe</h2>
        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {o.benefits.map((b, i) => <div key={i} className="flex items-start gap-3 rounded-2xl border border-slate-200 p-5 shadow-sm"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full" style={{ background: `${P}1f` }}><Check color={P} /></span><span className="pt-1 font-semibold">{b}</span></div>)}
        </div>
        {o.bonus.length > 0 && (
          <div className="mt-8 rounded-3xl border-2 border-dashed p-6" style={{ borderColor: P }}>
            <h3 className="font-black uppercase tracking-wide" style={{ color: P }}>🎁 Bônus exclusivos</h3>
            <ul className="mt-3 space-y-2">{o.bonus.map((b) => <li key={b} className="flex gap-2"><Check color={P} />{b}</li>)}</ul>
          </div>
        )}
        <div className="mt-12 text-center"><Cta /></div>
      </section>

      {c.showTestimonials && <section className="bg-slate-50">
        <div className="mx-auto max-w-5xl px-5 py-20">
          <h2 className="text-center text-3xl font-black tracking-tight">Quem comprou aprovou</h2>
          <div className="mt-10 grid gap-5 md:grid-cols-2">
            {c.testimonials.map((t, i) => <figure key={i} className="rounded-3xl bg-white p-7 shadow-sm"><Stars /><blockquote className="mt-3 text-slate-700">“{t.text}”</blockquote><figcaption className="mt-4 text-sm font-bold">— {t.name}</figcaption></figure>)}
          </div>
        </div>
      </section>}

      <section className="mx-auto max-w-4xl px-5 py-20">
        <div className="flex flex-col items-center gap-6 rounded-[2rem] border border-slate-200 p-8 text-center shadow-sm md:flex-row md:text-left">
          <div className="flex h-28 w-28 shrink-0 flex-col items-center justify-center rounded-full border-4 text-center font-black leading-tight" style={{ borderColor: P, color: P }}><span className="text-3xl">100%</span><span className="text-[10px] uppercase">garantido</span></div>
          <div><h3 className="text-2xl font-black">Garantia total</h3><p className="mt-2 text-slate-600">{o.guarantee}</p></div>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-5 pb-20"><h2 className="mb-8 text-center text-3xl font-black tracking-tight">Dúvidas frequentes</h2><Faq c={c} P={P} /></section>

      <section className="px-5 pb-20">
        <div className="mx-auto max-w-4xl rounded-[2rem] px-8 py-14 text-center text-white" style={{ background: S }}>
          <h2 className="text-3xl font-black md:text-4xl">Garanta agora o seu</h2>
          <div className="mt-4 flex items-end justify-center gap-3">{o.oldPrice && <span className="text-lg text-white/50 line-through">{o.oldPrice}</span>}{o.price && <span className="text-4xl font-black" style={{ color: A }}>{o.price}</span>}</div>
          <div className="mt-8"><Cta big /></div>
          {k.wa() && <a href={k.wa()!} className="mt-5 inline-flex items-center gap-2 text-sm text-white/70 underline-offset-4 hover:underline"><WaIcon className="h-4 w-4" /> Tirar dúvidas no WhatsApp</a>}
        </div>
      </section>
      <VideoBlock s={s} />
      <footer className="py-8 text-center text-sm text-slate-400">© {new Date().getFullYear()} {s.name}</footer>

      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t border-slate-200 bg-white/95 p-3 backdrop-blur md:hidden">
        <div className="flex-1"><div className="text-xs text-slate-500">{o.title}</div><b style={{ color: P }}>{o.price}</b></div>
        <a href={buy} className="rounded-xl px-5 py-3 text-sm font-black text-white" style={{ background: P }}>{o.cta}</a>
      </div>
    </div>
  );
}

export default async function SitePage({ params }: { params: Promise<{ slug: string }> }) {
  const s = await load((await params).slug);
  if (!s) notFound();
  const gate = await previewGate(s);
  // Sempre o checkout próprio: o cliente escolhe Pix Automático ou cartão e a cobrança é gerada na hora (nunca fatura antiga/cancelada)
  const activate = `/pagar/s/${s.id}`;
  if (gate.mode === "expired") return <PreviewExpired name={s.name} pay={activate} />;
  const seed = seedOf(s.id);
  const nicheId = nicheOf(s.niche, s.category).id;
  const full = s.format !== "bio" && s.format !== "vendas";
  // Fotos e vídeos do ramo escolhidos para ESTE site (busca/página/ordem variam por site)
  const [live, vids] = await Promise.all([
    nichePhotosLive(s.organizationId, nicheId, 14, seed),
    nicheVideos(s.organizationId, nicheId, full ? 8 : 2, seed, s.category || s.niche),
  ]);
  const k = ctx(s, live);
  // Layout Premium (escuro e editorial) é o padrão; sites já ativos ficam no clássico, a não ser que escolham o premium
  const layout = String((s.content as { layout?: string } | null)?.layout ?? "");
  const premium = layout === "premium" || (layout !== "classico" && !["active", "overdue"].includes(s.status));
  const page = s.format === "bio" ? <BioPage s={s} k={k} vids={vids} /> : s.format === "vendas" ? <SalesPage s={s} k={k} vids={vids} /> : premium ? <PremiumSite s={s} k={k} vids={vids} /> : <FullSite s={s} k={k} vids={vids} />;
  return gate.mode === "preview" ? <div className="pv-on"><PreviewBar left={gate.left} pay={activate} />{page}</div> : page;
}
