import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { withSystem } from "@/lib/context";
import { approvalToken } from "@/lib/autopilot";
import { ScalaLogo } from "@/components/Brand";
import { Decide } from "./Decide";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Aprovar · Scala AI", robots: { index: false } };

// Link que o piloto automático manda no WhatsApp: o dono vê o que o especialista criou e aprova ou recusa
export default async function Aprovar({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string }> }) {
  const { id } = await params;
  const { t } = await searchParams;
  const a = t === approvalToken(id) ? await withSystem(() => prisma.approval.findUnique({ where: { id } })) : null;
  const p = (a?.payload ?? {}) as { imageId?: string; caption?: string; anuncios?: { titulo: string; texto: string }[]; disparo?: string };
  return (
    <main className="min-h-screen bg-gradient-to-b from-emerald-50 to-white px-4 py-8 text-[#0b2342]" style={{ fontFamily: "Inter, system-ui, sans-serif" }}>
      <div className="mx-auto max-w-lg">
        <ScalaLogo className="mx-auto h-12" variant="light" />
        {!a ? (
          <div className="mt-8 rounded-2xl border border-red-200 bg-white p-6 text-center">Link inválido ou expirado.</div>
        ) : (
          <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-xl">
            <p className="text-xs font-bold uppercase tracking-widest text-emerald-600">{a.createdBy}</p>
            <h1 className="mt-1 text-xl font-black">{a.title}</h1>
            {a.type === "IG_POST" && p.imageId && <img src={`/api/public/ig-image/${p.imageId}`} alt="" className="mt-4 w-full rounded-2xl border border-slate-200" />}
            {a.type === "IG_POST" && <p className="mt-4 whitespace-pre-wrap text-sm text-slate-700">{p.caption}</p>}
            {a.type === "COPY" && (
              <div className="mt-4 space-y-3">
                {(p.anuncios ?? []).map((x, i) => <div key={i} className="rounded-2xl bg-slate-50 p-3"><p className="text-xs font-black text-emerald-700">ANÚNCIO {i + 1} · {x.titulo}</p><p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{x.texto}</p></div>)}
                {p.disparo && <div className="rounded-2xl bg-emerald-50 p-3"><p className="text-xs font-black text-emerald-700">DISPARO NO WHATSAPP</p><p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{p.disparo}</p></div>}
              </div>
            )}
            <Decide id={a.id} t={t ?? ""} status={a.status} type={a.type} error={a.error ?? ""} />
          </div>
        )}
      </div>
    </main>
  );
}
