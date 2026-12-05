import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { withSystem } from "@/lib/context";
import { contentOf, nicheOf, type SiteContent } from "@/lib/site-ai";
import { nichePhotos } from "@/lib/site-niches";
import { appUrl } from "@/lib/settings";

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
  const raw = (s.images as string[])?.[0] || nichePhotos(nicheOf(s.niche, s.category).id, 1200)[0];
  const img = raw ? (raw.startsWith("http") ? raw : `${appUrl()}${raw}`) : undefined;
  return {
    metadataBase: new URL(appUrl()),
    title: `${s.name}${s.category ? ` | ${s.category}` : ""}${s.city ? ` em ${s.city}` : ""}`,
    description: (c.subtitle || c.about).slice(0, 160),
    openGraph: { title: s.name, description: c.headline, ...(img ? { images: [img] } : {}) },
  };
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

function ctx(s: Site) {
  const c = contentOf(s);
  const niche = nicheOf(s.niche, s.category);
  const uploaded = ((Array.isArray(s.images) ? s.images : []) as string[]).filter(Boolean);
  // Sem fotos enviadas: fotos profissionais do nicho (o fundo em degradê aparece se alguma não carregar)
  const images = [...uploaded, ...nichePhotos(niche.id)];
  const wa = (msg?: string) => (s.whatsapp ? `https://wa.me/${s.whatsapp}?text=${encodeURIComponent(msg ?? `Olá ${s.name}! Vi o site de vocês e gostaria de mais informações.`)}` : null);
  const maps = s.placeId ? `https://www.google.com/maps/place/?q=place_id:${s.placeId}` : s.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.name} ${s.address}`)}` : null;
  const hours = (Array.isArray(s.hours) ? s.hours : []) as string[];
  const initials = s.name.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
  const pay = c.offer.checkoutUrl || s.paymentLink || null;
  return { c, niche, images, uploaded, wa, maps, hours, initials, pay, P: c.palette.primary, S: c.palette.secondary, A: c.palette.accent };
}
type Ctx = ReturnType<typeof ctx>;

// Foto como fundo sobre o degradê da marca: se a imagem falhar, o site continua bonito
function Photo({ src, k, className = "", emoji = false }: { src?: string; k: Ctx; className?: string; emoji?: boolean }) {
  return (
    <div className={`relative overflow-hidden ${className}`} style={{ background: `linear-gradient(135deg, ${k.P}, ${k.S})` }}>
      {emoji && <span className="absolute inset-0 flex items-center justify-center text-8xl opacity-80">{k.niche.emoji}</span>}
      {src && <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url("${src}")` }} />}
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

// ============================ SITE COMPLETO ============================
function FullSite({ s, k }: { s: Site; k: Ctx }) {
  const { c, P, S, A, images } = k;
  const hero = images[0];
  const about = images[1] ?? images[0];
  const gallery = k.uploaded.slice(1);
  return (
    <div className="min-h-screen bg-[#fafaf9] text-slate-800 antialiased">
      <header className="fixed inset-x-0 top-0 z-40">
        <div className="mx-auto mt-3 flex max-w-6xl items-center gap-3 rounded-2xl border border-white/15 bg-black/35 px-4 py-2.5 text-white shadow-2xl backdrop-blur-xl md:mx-auto md:w-[calc(100%-2rem)]">
          <Logo s={s} k={k} size={38} />
          <b className="truncate text-base tracking-tight">{s.name}</b>
          <nav className="ml-auto hidden gap-7 text-sm text-white/80 md:flex">
            <a href="#servicos" className="hover:text-white">Serviços</a><a href="#sobre" className="hover:text-white">Sobre</a><a href="#depoimentos" className="hover:text-white">Avaliações</a><a href="#contato" className="hover:text-white">Contato</a>
          </nav>
          {k.wa() && <a href={k.wa()!} className="ml-auto rounded-xl px-4 py-2 text-sm font-bold text-white shadow-lg md:ml-5" style={{ background: P }}>{c.cta}</a>}
        </div>
      </header>

      {/* HERO */}
      <section className="relative flex min-h-[92vh] items-center overflow-hidden text-white" style={{ background: S }}>
        {hero ? <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url("${hero}")` }} /> : (
          <div className="absolute inset-0" style={{ background: `radial-gradient(900px 600px at 85% 20%, ${P}66, transparent 60%), radial-gradient(700px 500px at 0% 100%, ${A}33, transparent 60%), ${S}` }}>
            <div className="absolute right-[6%] top-1/2 hidden -translate-y-1/2 select-none text-[22rem] leading-none opacity-[.12] md:block">{k.niche.emoji}</div>
          </div>
        )}
        <div className="absolute inset-0" style={{ background: `linear-gradient(100deg, ${S}f2 0%, ${S}cc 42%, ${S}33 100%)` }} />
        <div className="relative mx-auto w-full max-w-6xl px-5 pb-16 pt-32">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[.18em] backdrop-blur">
            <span className="h-2 w-2 rounded-full" style={{ background: A }} />{s.category || k.niche.label}{s.city ? ` · ${s.city}` : ""}
          </span>
          <h1 className="mt-6 max-w-3xl text-5xl font-black leading-[1.02] tracking-tight md:text-7xl">{c.headline}</h1>
          <p className="mt-6 max-w-xl text-lg text-white/80 md:text-xl">{c.subtitle}</p>
          <div className="mt-9 flex flex-wrap gap-3">
            {k.wa() && <a href={k.wa()!} className="inline-flex items-center gap-2 rounded-2xl px-7 py-4 text-base font-bold shadow-2xl transition hover:-translate-y-0.5" style={{ background: P, boxShadow: `0 18px 50px ${P}66` }}><WaIcon /> {c.cta}</a>}
            <a href="#servicos" className="inline-flex items-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-7 py-4 text-base font-semibold backdrop-blur transition hover:bg-white/20">Ver serviços →</a>
          </div>
          <div className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-4">
            {s.rating ? <div className="flex items-center gap-3"><span className="text-4xl font-black">{s.rating.toLocaleString("pt-BR", { minimumFractionDigits: 1 })}</span><div><Stars value={s.rating} /><div className="text-xs text-white/70">{s.ratingCount ? `${s.ratingCount.toLocaleString("pt-BR")} avaliações no Google` : "Avaliação no Google"}</div></div></div> : null}
            {c.highlights.slice(0, 3).map((h) => <div key={h} className="flex items-center gap-2 text-sm font-medium text-white/85"><Check color={A} />{h}</div>)}
          </div>
        </div>
      </section>

      {/* SERVIÇOS */}
      <section id="servicos" className="mx-auto max-w-6xl px-5 py-24">
        <div className="max-w-2xl"><span className="text-sm font-bold uppercase tracking-[.2em]" style={{ color: P }}>Serviços</span><h2 className="mt-3 text-4xl font-black tracking-tight md:text-5xl">O que fazemos de melhor para você</h2></div>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {c.services.map((sv, i) => (
            <div key={i} className="group relative flex flex-col overflow-hidden rounded-3xl border border-slate-200/70 bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,.04)] transition duration-300 hover:-translate-y-1.5 hover:shadow-[0_24px_60px_-20px_rgba(0,0,0,.25)]">
              <div className="absolute inset-x-0 top-0 h-1 origin-left scale-x-0 transition duration-300 group-hover:scale-x-100" style={{ background: P }} />
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl text-lg font-black text-white shadow-lg" style={{ background: `linear-gradient(135deg, ${P}, ${S})` }}>{String(i + 1).padStart(2, "0")}</span>
              <h3 className="mt-5 text-lg font-bold">{sv.name}</h3>
              <p className="mt-1.5 flex-1 text-sm leading-relaxed text-slate-500">{sv.description}</p>
              <div className="mt-5 flex items-center justify-between gap-2">
                {sv.price && <span className="text-lg font-black" style={{ color: P }}>{sv.price}</span>}
                {k.wa() && <a href={k.wa(`Olá ${s.name}! Tenho interesse em: ${sv.name}`)!} className="ml-auto rounded-xl px-3.5 py-2 text-xs font-bold text-white transition hover:opacity-90" style={{ background: S }}>Agendar →</a>}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SOBRE */}
      <section id="sobre" className="bg-white">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-24 md:grid-cols-2">
          <div className="relative">
            <div className="absolute -inset-4 -rotate-2 rounded-[2rem] opacity-20" style={{ background: P }} />
            <Photo src={about} k={k} emoji={!about} className="aspect-[4/3] w-full rounded-[2rem] shadow-2xl" />
            {s.rating ? <div className="absolute -bottom-6 -right-2 rounded-2xl bg-white p-4 shadow-2xl md:-right-6"><div className="flex items-center gap-2"><span className="text-3xl font-black">{s.rating.toLocaleString("pt-BR", { minimumFractionDigits: 1 })}</span><Stars value={s.rating} /></div><div className="text-xs text-slate-500">nota no Google</div></div> : null}
          </div>
          <div>
            <span className="text-sm font-bold uppercase tracking-[.2em]" style={{ color: P }}>Sobre nós</span>
            <h2 className="mt-3 text-4xl font-black tracking-tight">{s.name}</h2>
            <p className="mt-5 text-lg leading-relaxed text-slate-600">{c.about}</p>
            <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {c.highlights.map((h) => <div key={h} className="rounded-2xl border border-slate-200 p-4 text-sm font-semibold"><Check color={P} /><div className="mt-2">{h}</div></div>)}
            </div>
          </div>
        </div>
      </section>

      {gallery.length > 1 && (
        <section className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="text-3xl font-black tracking-tight">Galeria</h2>
          <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-3">{gallery.map((g, i) => <Photo key={i} src={g} k={k} className={`rounded-2xl ${i === 0 ? "row-span-2 min-h-64" : "aspect-[4/3]"}`} />)}</div>
        </section>
      )}

      {/* DEPOIMENTOS */}
      <section id="depoimentos" style={{ background: S }} className="text-white">
        <div className="mx-auto max-w-6xl px-5 py-24">
          <span className="text-sm font-bold uppercase tracking-[.2em]" style={{ color: A }}>Avaliações</span>
          <h2 className="mt-3 text-4xl font-black tracking-tight">Quem conhece, recomenda</h2>
          <div className="mt-12 grid gap-5 md:grid-cols-2">
            {c.testimonials.map((t, i) => (
              <figure key={i} className="rounded-3xl border border-white/10 bg-white/[.06] p-8 backdrop-blur">
                <Stars size="h-5 w-5" />
                <blockquote className="mt-4 text-lg leading-relaxed text-white/90">“{t.text}”</blockquote>
                <figcaption className="mt-6 flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-full font-bold" style={{ background: P }}>{t.name[0]}</span><b>{t.name}</b><span className="text-xs text-white/50">· cliente verificado</span></figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-3xl px-5 py-24"><h2 className="mb-8 text-center text-4xl font-black tracking-tight">Perguntas frequentes</h2><Faq c={c} P={P} /></section>

      {/* CONTATO */}
      <section id="contato" className="mx-auto max-w-6xl px-5 pb-24">
        <div className="grid overflow-hidden rounded-[2rem] bg-white shadow-[0_30px_80px_-30px_rgba(0,0,0,.3)] md:grid-cols-2">
          <div className="p-8 md:p-12">
            <h2 className="text-3xl font-black tracking-tight">Venha nos visitar</h2>
            {s.address && <p className="mt-4 text-slate-600">📍 {s.address}</p>}
            {s.phone && <p className="mt-2 text-slate-600">📞 {s.phone}</p>}
            {s.instagram && <a href={`https://instagram.com/${s.instagram}`} className="mt-2 block text-slate-600">📸 @{s.instagram}</a>}
            <div className="mt-8 text-slate-700"><h3 className="mb-2 font-bold">Horário de funcionamento</h3><Hours hours={k.hours} /></div>
            <div className="mt-8 flex flex-wrap gap-3">
              {k.wa() && <a href={k.wa()!} className="inline-flex items-center gap-2 rounded-2xl bg-[#25D366] px-6 py-3.5 font-bold text-white shadow-lg"><WaIcon /> WhatsApp</a>}
              {k.maps && <a href={k.maps} target="_blank" rel="noreferrer" className="rounded-2xl border border-slate-200 px-6 py-3.5 font-semibold">Como chegar</a>}
              {k.pay && <a href={k.pay} target="_blank" rel="noreferrer" className="rounded-2xl px-6 py-3.5 font-bold text-white" style={{ background: P }}>💳 Pagar online</a>}
            </div>
          </div>
          {s.address ? <iframe title="Mapa" className="h-80 w-full border-0 md:h-full" loading="lazy" src={`https://www.google.com/maps?q=${encodeURIComponent(`${s.name} ${s.address}`)}&output=embed`} />
            : <div className="flex min-h-64 items-center justify-center text-8xl" style={{ background: `linear-gradient(135deg, ${P}, ${S})` }}>{k.niche.emoji}</div>}
        </div>
      </section>

      <section className="px-5 pb-24">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-6 rounded-[2rem] px-8 py-14 text-center text-white md:flex-row md:text-left" style={{ background: `linear-gradient(120deg, ${P}, ${S})` }}>
          <div className="flex-1"><h2 className="text-3xl font-black tracking-tight md:text-4xl">Pronto para começar?</h2><p className="mt-2 text-white/80">Fale agora com a {s.name} e receba atendimento em minutos.</p></div>
          {k.wa() && <a href={k.wa()!} className="inline-flex items-center gap-2 rounded-2xl bg-white px-8 py-4 font-bold shadow-xl" style={{ color: S }}><WaIcon /> {c.cta}</a>}
        </div>
      </section>

      <footer className="border-t border-slate-200 py-8 text-center text-sm text-slate-400">© {new Date().getFullYear()} {s.name}. Todos os direitos reservados.</footer>
      <FloatingWa k={k} />
    </div>
  );
}

// ============================ LINK NA BIO ============================
function BioPage({ s, k }: { s: Site; k: Ctx }) {
  const { c, P, S, A, images } = k;
  const btn = "flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-4 text-[15px] font-bold shadow-lg transition hover:-translate-y-0.5 active:scale-[.99]";
  return (
    <div className="relative min-h-screen overflow-hidden text-white antialiased" style={{ background: S }}>
      {images[0] && <div className="absolute inset-0 scale-110 bg-cover bg-center opacity-40 blur-2xl" style={{ backgroundImage: `url("${images[0]}")` }} />}
      <div className="absolute inset-0" style={{ background: `radial-gradient(600px 400px at 50% -10%, ${P}88, transparent 70%), linear-gradient(180deg, transparent, ${S} 70%)` }} />
      <main className="relative mx-auto flex max-w-md flex-col items-center px-5 pb-16 pt-12">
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

        {c.testimonials[0] && (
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
function SalesPage({ s, k }: { s: Site; k: Ctx }) {
  const { c, P, S, A, images } = k;
  const o = c.offer;
  const buy = k.pay || k.wa(`Olá ${s.name}! Quero aproveitar: ${o.title}`) || "#";
  const Cta = ({ big }: { big?: boolean }) => (
    <a href={buy} target={k.pay ? "_blank" : undefined} rel="noreferrer" className={`inline-flex items-center justify-center gap-2 rounded-2xl font-black uppercase tracking-wide text-white transition hover:-translate-y-0.5 hover:brightness-110 ${big ? "px-10 py-5 text-lg" : "px-7 py-4"}`} style={{ background: `linear-gradient(135deg, ${P}, ${A})`, boxShadow: `0 20px 50px -10px ${P}aa` }}>{o.cta} →</a>
  );
  return (
    <div className="min-h-screen bg-white pb-24 text-slate-800 antialiased md:pb-0">
      <div className="py-2.5 text-center text-xs font-bold uppercase tracking-[.2em] text-white" style={{ background: P }}>🔥 Oferta especial por tempo limitado</div>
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
            <p className="mt-4 flex items-center gap-2 text-sm text-white/60">🔒 Pagamento 100% seguro · Pix, cartão ou boleto</p>
          </div>
          <div className="relative">
            <div className="absolute -inset-6 rounded-[2.5rem] opacity-40 blur-3xl" style={{ background: P }} />
            <Photo src={images[0]} k={k} emoji className="aspect-square w-full rounded-[2rem] shadow-2xl" />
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

      <section className="bg-slate-50">
        <div className="mx-auto max-w-5xl px-5 py-20">
          <h2 className="text-center text-3xl font-black tracking-tight">Quem comprou aprovou</h2>
          <div className="mt-10 grid gap-5 md:grid-cols-2">
            {c.testimonials.map((t, i) => <figure key={i} className="rounded-3xl bg-white p-7 shadow-sm"><Stars /><blockquote className="mt-3 text-slate-700">“{t.text}”</blockquote><figcaption className="mt-4 text-sm font-bold">— {t.name}</figcaption></figure>)}
          </div>
        </div>
      </section>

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
  const k = ctx(s);
  if (s.format === "bio") return <BioPage s={s} k={k} />;
  if (s.format === "vendas") return <SalesPage s={s} k={k} />;
  return <FullSite s={s} k={k} />;
}
