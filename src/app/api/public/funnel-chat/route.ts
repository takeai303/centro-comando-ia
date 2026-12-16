import { NextResponse } from "next/server";
import { chatLead } from "@/lib/funnels";

export const dynamic = "force-dynamic";

// Funil em conversa: a cada captura (WhatsApp ou e-mail) e no final, o lead vai para o CRM com as respostas e os pontos
export async function POST(req: Request) {
  try {
    const b = await req.json().catch(() => ({}));
    const answers = (Array.isArray(b.answers) ? b.answers : []).slice(0, 20).map((x: Record<string, unknown>) => ({ q: String(x?.q ?? "").slice(0, 120), a: String(x?.a ?? "").slice(0, 300) }));
    const r = await chatLead(String(b.slug ?? ""), {
      name: String(b.name ?? "").trim().slice(0, 80), email: String(b.email ?? "").trim().toLowerCase().slice(0, 120), phone: String(b.phone ?? "").replace(/\D/g, "").slice(0, 15),
      answers, score: Math.max(0, Math.min(999, Number(b.score) || 0)), done: Boolean(b.done),
    });
    return NextResponse.json(r);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Erro" }, { status: 400 });
  }
}
