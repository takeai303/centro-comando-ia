import { NextResponse } from "next/server";
import { captureLead } from "@/lib/funnels";

export const dynamic = "force-dynamic";

// Formulário da página de captura: lead vai para o CRM da empresa e segue para a próxima página do funil
export async function POST(req: Request) {
  try {
    const b = await req.json().catch(() => ({}));
    const name = String(b.name ?? "").trim().slice(0, 80);
    const email = String(b.email ?? "").trim().toLowerCase().slice(0, 120);
    const phone = String(b.phone ?? "").replace(/\D/g, "").slice(0, 15);
    if (!name || !/^\S+@\S+\.\S+$/.test(email)) return NextResponse.json({ error: "Informe nome e e-mail." }, { status: 400 });
    const answers = (Array.isArray(b.answers) ? b.answers : []).slice(0, 15).map((x: Record<string, unknown>) => ({ q: String(x?.q ?? "").slice(0, 200), a: String(x?.a ?? "").slice(0, 200), stage: String(x?.stage ?? "").slice(0, 1) }));
    const next = await captureLead(String(b.slug ?? ""), String(b.pageId ?? ""), { name, email, phone, answers });
    return NextResponse.json({ ok: true, next });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Erro" }, { status: 400 });
  }
}
