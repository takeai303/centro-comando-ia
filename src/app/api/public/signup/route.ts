import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma, logActivity } from "@/lib/db";
import { withSystem, withOrg } from "@/lib/context";
import { MASTER_ORG_ID } from "@/lib/auth";
import { ALL_MODULES } from "@/lib/modules";
import { getMasterConfig } from "@/lib/settings";
import { PLAN_DAYS, planKey } from "@/lib/subscription";
import { SESSION_COOKIE, signSession, cookieOptions } from "@/lib/jwt";

export const dynamic = "force-dynamic";

// Link universal: o próprio cliente cria a conta e já entra no painel completo (sem as funções de Super Admin)
export async function POST(req: Request) {
  try {
    const b = await req.json().catch(() => ({}));
    if (b.website) return NextResponse.json({ ok: true }); // armadilha anti-robô
    const cfg = await getMasterConfig();
    if (cfg.SIGNUP_ENABLED === "0") return NextResponse.json({ error: "Os cadastros estão temporariamente fechados." }, { status: 403 });
    const name = String(b.name ?? "").trim().slice(0, 80);
    const company = String(b.company ?? "").trim().slice(0, 80);
    const email = String(b.email ?? "").trim().toLowerCase();
    const phone = String(b.phone ?? "").replace(/\D/g, "").slice(0, 15);
    const document = String(b.document ?? "").replace(/\D/g, "").slice(0, 14);
    const password = String(b.password ?? "");
    if (!name || !company) return NextResponse.json({ error: "Informe seu nome e o nome da empresa." }, { status: 400 });
    if (!/^\S+@\S+\.\S+$/.test(email)) return NextResponse.json({ error: "E-mail inválido." }, { status: 400 });
    if (phone.length < 10) return NextResponse.json({ error: "Informe o WhatsApp com DDD." }, { status: 400 });
    if (password.length < 6) return NextResponse.json({ error: "A senha precisa ter pelo menos 6 caracteres." }, { status: 400 });
    // Plano anual só com o link assinado pelo Super Admin
    const plan = b.plano === "anual" && b.k === planKey("anual") ? "anual" : "mensal";

    const user = await withSystem(async () => {
      if (await prisma.user.findUnique({ where: { email } })) throw new Error("Este e-mail já tem cadastro. Faça login.");
      const recent = await prisma.organization.count({ where: { source: "link", createdAt: { gt: new Date(Date.now() - 10 * 60_000) } } });
      if (recent > 30) throw new Error("Muitos cadastros agora. Tente novamente em alguns minutos.");
      const modules = ALL_MODULES.filter((m) => m !== "global_keys" || cfg.SIGNUP_GLOBAL_KEYS === "1");
      const org = await prisma.organization.create({
        data: {
          name: company, contactName: name, status: "ACTIVE", modules, waLimit: 1,
          plan, expiresAt: new Date(Date.now() + PLAN_DAYS[plan] * 86400_000), autoBlock: cfg.SIGNUP_AUTOBLOCK !== "0",
          source: "link", phone, document,
          users: { create: { email, name, role: "cliente", passwordHash: await bcrypt.hash(password, 10) } },
        },
        include: { users: true },
      });
      return org.users[0];
    });
    await withOrg(MASTER_ORG_ID, () => logActivity("admin", `🆕 Novo cliente pelo link universal: ${company} (${email}) – plano ${plan}`)).catch(() => {});

    const token = await signSession({ sub: user.id, email: user.email, name: user.name });
    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE, token, cookieOptions());
    // Painel do cliente começa no tema claro
    res.cookies.set("theme", "light", { path: "/", maxAge: 31536000, sameSite: "lax" });
    res.cookies.set("black", "0", { path: "/", maxAge: 31536000, sameSite: "lax" });
    return res;
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Erro no cadastro" }, { status: 400 });
  }
}
