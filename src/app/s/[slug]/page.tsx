import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { withSystem } from "@/lib/context";

// Site público do cliente (criado automaticamente a partir do Google Meu Negócio)
export const dynamic = "force-dynamic";

async function load(slug: string) {
  return withSystem(() => prisma.siteClient.findUnique({ where: { slug } }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const s = await load((await params).slug);
  if (!s) return { title: "Site não encontrado" };
  return { title: `${s.name}${s.category ? ` | ${s.category}` : ""}${s.city ? ` em ${s.city}` : ""}`, description: s.description.slice(0, 160) };
}

function Stars({ value }: { value: number }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${value} estrelas`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} viewBox="0 0 20 20" className="h-5 w-5" fill={value >= i - 0.25 ? "#fbbf24" : value >= i - 0.75 ? "url(#half)" : "#e5e7eb"}>
          <defs><linearGradient id="half"><stop offset="50%" stopColor="#fbbf24" /><stop offset="50%" stopColor="#e5e7eb" /></linearGradient></defs>
          <path d="M10 1.5l2.6 5.6 6.1.7-4.5 4.2 1.2 6L10 15l-5.4 3 1.2-6L1.3 7.8l6.1-.7z" />
        </svg>
      ))}
    </span>
  );
}

export default async function SitePage({ params }: { params: Promise<{ slug: string }> }) {
  const s = await load((await params).slug);
  if (!s) notFound();
  const c = s.color || "#16a34a";
  const wa = s.whatsapp ? `https://wa.me/${s.whatsapp}?text=${encodeURIComponent(`Olá ${s.name}! Vi o site de vocês e gostaria de mais informações.`)}` : null;
  const maps = s.placeId ? `https://www.google.com/maps/place/?q=place_id:${s.placeId}` : s.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.name} ${s.address}`)}` : null;
  const services = (Array.isArray(s.services) ? s.services : []) as string[];
  const hours = (Array.isArray(s.hours) ? s.hours : []) as string[];
  const initials = s.name.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
  return (
    <div className="min-h-screen bg-white text-slate-800" style={{ ["--c" as string]: c }}>
      {/* topo */}
      <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-5 py-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl text-sm font-bold text-white shadow" style={{ background: c }}>{initials}</div>
          <b className="truncate text-lg">{s.name}</b>
          <nav className="ml-auto hidden gap-6 text-sm text-slate-600 md:flex">
            <a href="#servicos" className="hover:text-slate-900">Serviços</a>
            <a href="#horarios" className="hover:text-slate-900">Horários</a>
            <a href="#localizacao" className="hover:text-slate-900">Localização</a>
          </nav>
          {wa && <a href={wa} className="ml-auto rounded-full px-4 py-2 text-sm font-semibold text-white shadow-lg md:ml-4" style={{ background: c }}>Fale conosco</a>}
        </div>
      </header>

      {/* hero */}
      <section className="relative overflow-hidden" style={{ background: `radial-gradient(1200px 500px at 85% -10%, ${c}55, transparent 60%), linear-gradient(135deg, #0b1220 0%, #111827 55%, ${c} 140%)` }}>
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 text-white md:grid-cols-[1.3fr_1fr] md:py-28">
          <div>
            {s.category && <span className="inline-block rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider">{s.category}{s.city ? ` • ${s.city}` : ""}</span>}
            <h1 className="mt-5 text-4xl font-extrabold leading-tight md:text-6xl">{s.name}</h1>
            <p className="mt-5 max-w-xl text-lg text-white/80">{s.description}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              {wa && <a href={wa} className="rounded-full px-6 py-3.5 text-base font-bold text-white shadow-2xl transition hover:scale-[1.03]" style={{ background: "#25D366" }}>💬 Chamar no WhatsApp</a>}
              {maps && <a href={maps} target="_blank" rel="noreferrer" className="rounded-full border border-white/30 bg-white/10 px-6 py-3.5 text-base font-semibold backdrop-blur transition hover:bg-white/20">📍 Como chegar</a>}
            </div>
          </div>
          {s.rating ? (
            <div className="self-center rounded-3xl border border-white/15 bg-white/10 p-7 backdrop-blur-xl">
              <div className="text-sm font-semibold uppercase tracking-wider text-white/70">Avaliação no Google</div>
              <div className="mt-2 flex items-end gap-3"><span className="text-6xl font-extrabold">{s.rating.toLocaleString("pt-BR", { minimumFractionDigits: 1 })}</span><span className="mb-2 text-white/70">/ 5</span></div>
              <Stars value={s.rating} />
              {s.ratingCount ? <div className="mt-2 text-sm text-white/70">{s.ratingCount.toLocaleString("pt-BR")} avaliações de clientes</div> : null}
            </div>
          ) : null}
        </div>
      </section>

      {/* serviços */}
      {services.length > 0 && (
        <section id="servicos" className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="text-3xl font-extrabold md:text-4xl">Nossos serviços</h2>
          <p className="mt-2 text-slate-500">O que fazemos de melhor para você.</p>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {services.map((sv, i) => (
              <div key={i} className="group rounded-2xl border border-slate-100 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-xl">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl text-xl text-white shadow" style={{ background: c }}>{["★", "✓", "◆", "♥", "✦", "⚡", "☎", "✿"][i % 8]}</div>
                <h3 className="mt-4 text-lg font-bold">{sv}</h3>
                <p className="mt-1 text-sm text-slate-500">Fale com a gente e receba atendimento rápido.</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* horários + contato */}
      <section id="horarios" className="bg-slate-50">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-20 md:grid-cols-2">
          <div className="rounded-3xl bg-white p-8 shadow-sm">
            <h2 className="text-2xl font-extrabold">Horário de funcionamento</h2>
            {hours.length ? (
              <ul className="mt-5 divide-y divide-slate-100">
                {hours.map((h, i) => { const [d, ...r] = h.split(": "); return <li key={i} className="flex justify-between py-2.5 text-sm"><span className="font-medium capitalize">{d}</span><span className="text-slate-500">{r.join(": ") || "—"}</span></li>; })}
              </ul>
            ) : <p className="mt-4 text-slate-500">Consulte nossos horários pelo WhatsApp.</p>}
          </div>
          <div className="flex flex-col justify-between rounded-3xl p-8 text-white shadow-xl" style={{ background: `linear-gradient(135deg, ${c}, #0f172a)` }}>
            <div>
              <h2 className="text-2xl font-extrabold">Fale com a gente</h2>
              {s.phone && <p className="mt-4 text-lg">📞 {s.phone}</p>}
              {s.email && <p className="mt-1 text-lg">✉️ {s.email}</p>}
              {s.address && <p className="mt-1 text-white/85">📍 {s.address}</p>}
            </div>
            {wa && <a href={wa} className="mt-8 rounded-full bg-white px-6 py-3.5 text-center font-bold shadow-lg" style={{ color: c }}>Enviar mensagem no WhatsApp</a>}
          </div>
        </div>
      </section>

      {/* pagamento */}
      {s.paymentLink && (
        <section className="mx-auto max-w-6xl px-5 py-16">
          <div className="flex flex-col items-center gap-4 rounded-3xl border border-slate-100 p-10 text-center shadow-sm md:flex-row md:text-left">
            <div className="flex-1"><h2 className="text-2xl font-extrabold">Pague online com segurança</h2><p className="mt-1 text-slate-500">Pix, cartão de crédito ou boleto.</p></div>
            <a href={s.paymentLink} target="_blank" rel="noreferrer" className="rounded-full px-7 py-3.5 font-bold text-white shadow-lg" style={{ background: c }}>💳 Pagar agora</a>
          </div>
        </section>
      )}

      {/* mapa */}
      {s.address && (
        <section id="localizacao" className="mx-auto max-w-6xl px-5 pb-20">
          <h2 className="mb-6 text-3xl font-extrabold">Onde estamos</h2>
          <iframe title="Mapa" className="h-80 w-full rounded-3xl border-0 shadow-sm" loading="lazy" src={`https://www.google.com/maps?q=${encodeURIComponent(`${s.name} ${s.address}`)}&output=embed`} />
        </section>
      )}

      <footer className="border-t border-slate-100 py-8 text-center text-sm text-slate-400">© {new Date().getFullYear()} {s.name}. Todos os direitos reservados.</footer>

      {wa && (
        <a href={wa} aria-label="WhatsApp" className="fixed bottom-5 right-5 z-40 flex h-16 w-16 items-center justify-center rounded-full shadow-2xl transition hover:scale-110" style={{ background: "#25D366" }}>
          <svg viewBox="0 0 32 32" className="h-9 w-9" fill="#fff"><path d="M16 3C8.8 3 3 8.7 3 15.8c0 2.5.7 4.9 2 7L3 29l6.4-2c2 1.1 4.3 1.7 6.6 1.7 7.2 0 13-5.7 13-12.8S23.2 3 16 3zm0 23.4c-2.1 0-4.1-.6-5.9-1.6l-.4-.3-3.8 1.2 1.2-3.7-.3-.4c-1.2-1.8-1.8-3.8-1.8-5.9 0-5.9 4.9-10.6 11-10.6s11 4.8 11 10.6-4.9 10.7-11 10.7zm6-8c-.3-.2-1.9-.9-2.2-1-.3-.1-.5-.2-.7.2-.2.3-.8 1-1 1.2-.2.2-.4.2-.7.1-.3-.2-1.4-.5-2.6-1.6-1-.9-1.6-1.9-1.8-2.2-.2-.3 0-.5.1-.7l.5-.6c.2-.2.2-.4.3-.6.1-.2 0-.4 0-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.1-1.2 2.7s1.2 3.1 1.4 3.3c.2.2 2.4 3.6 5.7 5 .8.3 1.4.5 1.9.7.8.3 1.5.2 2.1.1.6-.1 1.9-.8 2.2-1.5.3-.7.3-1.4.2-1.5-.1-.2-.3-.3-.7-.4z" /></svg>
        </a>
      )}
    </div>
  );
}
