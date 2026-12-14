"use client";
// Avaliações reais do Google (DR Corporation Digital): só o que os clientes escreveram, em faixas que se movem,
// com o link para ver tudo no Google Maps.
const MAPS = "https://share.google/LcB7EIEG00sW7S1fF";
type R = { n: string; t: string; d: string; g?: boolean };
export const REVIEWS: R[] = [
  { n: "Breno Henrique Contente", g: true, d: "27/03/2023", t: "Entrega excelentes resultados, desde criação de perfil do google até otimização, ajudando a rankear a empresa de forma orgânica, eu tô muito satisfeito" },
  { n: "John Silva", g: true, d: "27/03/2023", t: "Imagine uma atendimento top... a DR não deixou a desejar em nada. Competência e profissionalismo. Parabéns pelo ótimo trabalho!" },
  { n: "Danilo Nascimento", d: "26/03/2023", t: "Agência top! Atendimento rápido e a prestação de serviço é feita de modo muito profissional e personalizado." },
  { n: "Stefany Rodrigues", g: true, d: "27/03/2023", t: "Podem contratar sem medo! ótima prestação de serviço! :)" },
  { n: "William Lima", g: true, d: "28/03/2023", t: "Excelente agência! Profissionalismo e competência! 👏" },
  { n: "Lucas Almeida", g: true, d: "31/03/2023", t: "Excelente atendimento, sempre preocupada em trazer as melhores soluções em marketing" },
  { n: "Alan Claudio", d: "28/03/2023", t: "Um excelente profissional na área de consultoria de Google Meu Negócio." },
  { n: "Kattyy Costa", d: "2023", t: "Atendimento de excelência, superando sempre suas expectativas. Empresa top demais." },
  { n: "Acassia Hack", d: "31/03/2023", t: "Marketing super atualizado com certeza vou recomendar." },
  { n: "Matheus Mattos", d: "26/03/2023", t: "Profissionalismo e excelência! Muito satisfeito." },
  { n: "Juliana Santos", g: true, d: "26/03/2023", t: "Excelente trabalho e atendimento impecável." },
  { n: "Raquel Sampaio", d: "04/04/2023", t: "Atenção e responsabilidade. Aprovado 👍" },
  { n: "veneza elen dos santos bittencourt", d: "28/03/2023", t: "Excelente trabalho, super recomendo" },
  { n: "Diego", d: "04/04/2023", t: "Ótima agência! Recomendo" },
  { n: "Pry Magagnin", g: true, d: "31/03/2023", t: "Ótimo serviço e atendimento!" },
  { n: "Gabriel Sousa E. Santo", d: "11/04/2023", t: "Ótimo atendimento e serviço !" },
  { n: "Doni Cripto", d: "28/03/2023", t: "Trabalho Profissional. Parabéns" },
  { n: "Robson Neves", d: "29/03/2023", t: "Oferecem Um ótimo serviço...." },
  { n: "Naila Windsen", g: true, d: "27/03/2023", t: "Vocês são tops 🥰" },
  { n: "Ludmila de Castro", d: "31/03/2023", t: "Excelente atendimento." },
  { n: "lucas kelvin", d: "27/03/2023", t: "Excelente atendimento" },
  { n: "Hilquias de Jesus Santana", g: true, d: "28/03/2023", t: "Excelente !!!" },
  { n: "CABANHAS22", d: "27/03/2023", t: "Gratificante" },
  { n: "cicera carla", d: "29/03/2023", t: "A melhor." },
];
const COLORS = ["#ea4335", "#4285f4", "#34a853", "#fbbc05", "#a142f4", "#00acc1", "#f4511e", "#7cb342"];
const initial = (n: string) => n.trim().charAt(0).toUpperCase();
const color = (n: string) => COLORS[[...n].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];

function GoogleG({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

function Card({ r }: { r: R }) {
  return (
    <div className="mx-2 w-[300px] shrink-0 rounded-2xl border border-slate-200 bg-white p-4 text-left text-slate-800 shadow-[0_10px_30px_rgba(15,23,42,.08)]">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-base font-bold text-white" style={{ background: color(r.n) }}>{initial(r.n)}</span>
        <div className="min-w-0 flex-1">
          <b className="block truncate text-sm capitalize">{r.n.toLowerCase()}</b>
          <span className="text-[11px] text-slate-500">{r.g ? "Local Guide · " : ""}{r.d}</span>
        </div>
        <GoogleG />
      </div>
      <div className="mt-2 text-[15px] leading-none text-[#fbbc05]">★★★★★</div>
      <p className="mt-2 text-sm leading-relaxed text-slate-700">{r.t}</p>
    </div>
  );
}

export function GoogleReviews({ dark = false, title = "O que nossos clientes dizem no Google" }: { dark?: boolean; title?: string }) {
  const half = Math.ceil(REVIEWS.length / 2);
  const rows = [REVIEWS.slice(0, half), REVIEWS.slice(half)];
  return (
    <section className={`overflow-hidden py-16 ${dark ? "bg-[#0b1a2e] text-white" : "bg-white text-slate-900"}`}>
      <style>{`@keyframes grv{from{transform:translateX(0)}to{transform:translateX(-50%)}}.grv-row{display:flex;width:max-content;animation:grv 70s linear infinite}.grv-row.rev{animation-direction:reverse}.grv-wrap:hover .grv-row{animation-play-state:paused}`}</style>
      <div className="mx-auto max-w-5xl px-4 text-center">
        <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-sm font-semibold text-slate-700 shadow-sm">
          <GoogleG className="h-4 w-4" /> <span className="text-[#fbbc05]">★★★★★</span> Avaliações reais no Google
        </div>
        <h2 className="mt-3 text-2xl font-black md:text-4xl">{title}</h2>
        <p className={`mt-2 ${dark ? "text-white/70" : "text-slate-600"}`}>Avaliações públicas da DR Corporation Digital, a empresa por trás da Scala AI.</p>
      </div>
      <div className="grv-wrap mt-8 space-y-4" style={{ maskImage: "linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent)", WebkitMaskImage: "linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent)" }}>
        {rows.map((row, i) => (
          <div key={i} className={`grv-row ${i ? "rev" : ""}`}>{[...row, ...row].map((r, k) => <Card key={k} r={r} />)}</div>
        ))}
      </div>
      <div className="mt-8 text-center">
        <a href={MAPS} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-bold text-slate-800 shadow-lg ring-1 ring-slate-200 transition hover:-translate-y-0.5">
          <GoogleG /> Ver todas as avaliações no Google Maps
        </a>
      </div>
    </section>
  );
}
