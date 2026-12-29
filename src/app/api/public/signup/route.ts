import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma, logActivity } from "@/lib/db";
import { withSystem, withOrg } from "@/lib/context";
import { MASTER_ORG_ID } from "@/lib/auth";
import { ALL_MODULES, PLAN_BY_ID, PROMO, SECTORS, isPlanTier, planModules, type PlanTier } from "@/lib/modules";
import { getMasterConfig } from "@/lib/settings";
import { PLAN_DAYS } from "@/lib/subscription";
import { panelBilling, planPrices, startPanelCheckout, startTrialCheckout, trialInfo, TRIAL_DAYS, TRIAL_TIER } from "@/lib/billing";
import { sellerByRef } from "@/lib/affiliates";
import { normMethod, resolveCheckout } from "@/lib/checkout";
import { buyProduct } from "@/lib/funnel";
import { SESSION_COOKIE, signSession, cookieOptions } from "@/lib/jwt";

export const dynamic = "force-dynamic";
export const maxDuration = 40;

// Produto principal do funil padrão (Plataforma Scala AI): de onde vêm os order bumps e as ofertas após a compra
const MAIN_PRODUCT = "prod_scala_ai";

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
    // Já comprou o painel antes de criar a conta (Hotmart, PerfectPay...): entrega o plano comprado, sem nova cobrança
    const { findPendingPurchase, removePendingFor, validDoc, maskEmail } = await import("@/lib/panel-purchase");
    // Primeiro acesso de quem comprou fora (Kiwify, PerfectPay…): libera pelo e-mail da compra e trava no CPF/CNPJ do comprador
    if (b.primeiroAcesso && !validDoc(document)) return NextResponse.json({ error: "Informe um CPF ou CNPJ válido (o mesmo da compra)." }, { status: 400 });
    const bought = await findPendingPurchase(email, phone, b.primeiroAcesso ? document : "").catch(() => null);
    if (b.primeiroAcesso && bought?.doc && bought.doc !== document) return NextResponse.json({ error: "O CPF/CNPJ não confere com o da compra. Use o mesmo documento que você informou no pagamento." }, { status: 400 });
    if (b.primeiroAcesso && bought && bought.email !== email && !bought.doc) return NextResponse.json({ error: "Use o mesmo e-mail que você usou na compra." }, { status: 400 });
    if (b.primeiroAcesso) {
      const sameDoc = await withSystem(() => prisma.organization.findFirst({ where: { document, isMaster: false }, select: { users: { select: { email: true }, take: 1 } } }));
      if (sameDoc) return NextResponse.json({ error: `Este CPF/CNPJ já tem acesso ao painel. Entre pelo login com o e-mail ${maskEmail(sameDoc.users[0]?.email ?? "")}.` }, { status: 400 });
    }
    const plan = bought ? bought.cycle : b.plano === "anual" || b.ciclo === "anual" ? "anual" : "mensal";
    // Plano oficial (Essencial, Negócio, Empresa, Agência) + chaves inclusas + setor
    // Oferta de entrada (/primeiro-mes): Autônomo com a IA já ligada (chave da Matriz), R$ 37 no 1º mês e R$ 97 depois
    const promo = !bought && Boolean(b.promo);
    const tier: PlanTier | null = bought ? bought.tier : promo ? PROMO.tier : isPlanTier(b.tier) ? (b.tier as PlanTier) : null;
    const keys = promo || (bought ? Boolean(bought.keys && PLAN_BY_ID[bought.tier].keysOption) : Boolean(tier && b.keys && PLAN_BY_ID[tier].keysOption));
    const sector = typeof b.setor === "string" && SECTORS[b.setor] ? b.setor : "";
    // Indicação do vendedor/afiliado (?ref=CODIGO) → comissão e split automático
    const seller = b.ref ? await sellerByRef(String(b.ref)).catch(() => null) : null;
    // Cadastro pago: o painel só é liberado quando o Asaas confirmar o pagamento (mensal ou anual)
    const billing = await panelBilling();
    if (b.primeiroAcesso && !bought && email && (await withSystem(() => prisma.user.findUnique({ where: { email: String(email).trim().toLowerCase() }, select: { id: true } })))) return NextResponse.json({ error: "Este e-mail já tem acesso ao painel. Entre pelo login ou use \"Esqueci minha senha\"." }, { status: 400 });
    if (b.primeiroAcesso && !bought) return NextResponse.json({ error: "Não encontramos uma compra com este e-mail ou CPF. Use o mesmo e-mail e CPF da compra ou fale com o suporte." }, { status: 400 });
    // Teste grátis de 7 dias: cartão obrigatório (guardado no Asaas), cobrança só no 8º dia; 1 teste por CPF/CNPJ
    if (b.trial && !bought) {
      const ti = await trialInfo();
      if (!ti.enabled) return NextResponse.json({ error: "O teste grátis não está disponível no momento." }, { status: 403 });
      if (document.length !== 11 && document.length !== 14) return NextResponse.json({ error: "Informe o CPF ou CNPJ do titular do cartão." }, { status: 400 });
      const c = b.card ?? {};
      const card = { holderName: String(c.holderName ?? "").trim().slice(0, 80), number: String(c.number ?? "").replace(/\D/g, ""), expiryMonth: String(c.expiryMonth ?? "").replace(/\D/g, "").padStart(2, "0").slice(-2), expiryYear: String(c.expiryYear ?? "").replace(/\D/g, ""), ccv: String(c.ccv ?? "").replace(/\D/g, "") };
      if (card.expiryYear.length === 2) card.expiryYear = `20${card.expiryYear}`;
      const postalCode = String(b.postalCode ?? "").replace(/\D/g, ""), addressNumber = String(b.addressNumber ?? "").trim().slice(0, 10);
      if (!card.holderName || card.number.length < 13 || !card.expiryMonth || card.expiryYear.length !== 4 || card.ccv.length < 3) return NextResponse.json({ error: "Confira os dados do cartão (nome, número, validade e código)." }, { status: 400 });
      if (postalCode.length !== 8 || !addressNumber) return NextResponse.json({ error: "Informe o CEP e o número do endereço do titular do cartão." }, { status: 400 });
      const used = await withSystem(() => prisma.organization.findFirst({ where: { OR: [{ document }, { phone }] }, select: { id: true } }));
      if (used) return NextResponse.json({ error: "Este CPF/CNPJ ou WhatsApp já tem conta ou já usou o teste grátis. Faça login ou assine um plano." }, { status: 400 });
      const ends = new Date(Date.now() + TRIAL_DAYS * 86400_000);
      const tu = await withSystem(async () => {
        if (await prisma.user.findUnique({ where: { email } })) throw new Error("Este e-mail já tem cadastro. Faça login.");
        const org = await prisma.organization.create({
          data: {
            name: company, contactName: name, status: "ACTIVE", blockedReason: "", modules: planModules(TRIAL_TIER, true, sector), planTier: TRIAL_TIER, keysIncluded: false, sector, // chaves da Matriz só no teste (o 1º pagamento aplica o plano sem elas)
            waLimit: PLAN_BY_ID[TRIAL_TIER].wa, agentLimit: PLAN_BY_ID[TRIAL_TIER].agents, plan: "mensal", trialEndsAt: ends, expiresAt: new Date(ends.getTime() + 86400_000), autoBlock: true,
            source: "trial", phone, document, ...(seller ? { referredBy: seller.id, referralCode: seller.code } : {}),
            users: { create: { email, name, role: "cliente", passwordHash: await bcrypt.hash(password, 10) } },
          },
          include: { users: true },
        });
        return { ...org.users[0], orgId: org.id };
      });
      try {
        const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";
        const r = await startTrialCheckout(tu.orgId, { name, company, email, phone, document, postalCode, addressNumber }, card, ip);
        await withOrg(MASTER_ORG_ID, () => logActivity("admin", `🧪 Teste grátis iniciado: ${company} (${email}) – cartão ${r.brand} final ${r.last4}, 1ª cobrança em ${r.due.split("-").reverse().join("/")}`)).catch(() => {});
      } catch (e) {
        await withSystem(() => prisma.organization.delete({ where: { id: tu.orgId } })).catch(() => {});
        return NextResponse.json({ error: `Não foi possível validar o cartão: ${(e as Error).message}` }, { status: 400 });
      }
      const token = await signSession({ sub: tu.id, email: tu.email, name: tu.name });
      const res = NextResponse.json({ ok: true, trial: true, pay: false, invoiceUrl: "", extras: [] });
      res.cookies.set(SESSION_COOKIE, token, cookieOptions());
      res.cookies.set("theme", "light", { path: "/", maxAge: 31536000, sameSite: "lax" });
      res.cookies.set("black", "0", { path: "/", maxAge: 31536000, sameSite: "lax" });
      return res;
    }
    const pay = billing.required && !bought;
    if (pay && document.length !== 11 && document.length !== 14) return NextResponse.json({ error: "Informe o CPF ou CNPJ para emitir a cobrança." }, { status: 400 });
    if (pay && !billing.ready) return NextResponse.json({ error: "Os pagamentos ainda não estão configurados. Fale com o suporte." }, { status: 503 });

    const user = await withSystem(async () => {
      if (await prisma.user.findUnique({ where: { email } })) throw new Error("Este e-mail já tem cadastro. Faça login.");
      const recent = await prisma.organization.count({ where: { source: "link", createdAt: { gt: new Date(Date.now() - 10 * 60_000) } } });
      if (recent > 30) throw new Error("Muitos cadastros agora. Tente novamente em alguns minutos.");
      const modules = tier ? planModules(tier, keys, sector) : ALL_MODULES.filter((m) => m !== "global_keys" || cfg.SIGNUP_GLOBAL_KEYS === "1");
      const limits = tier ? { planTier: tier, keysIncluded: keys, sector, waLimit: PLAN_BY_ID[tier].wa, agentLimit: PLAN_BY_ID[tier].agents } : { waLimit: 1 };
      const org = await prisma.organization.create({
        data: {
          name: company, contactName: name, status: pay ? "BLOCKED" : "ACTIVE", blockedReason: pay ? "awaiting_payment" : "", modules, ...limits,
          plan, expiresAt: pay ? null : new Date(Date.now() + PLAN_DAYS[plan] * 86400_000), autoBlock: cfg.SIGNUP_AUTOBLOCK !== "0",
          source: "link", phone, document, ...(bought ? { paidAt: new Date(), lastPaymentValue: bought.value, lastPaymentMethod: bought.ref.split(":")[0], lastPaymentId: bought.ref.split(":").slice(1).join(":") } : {}), ...(seller ? { referredBy: seller.id, referralCode: seller.code } : {}),
          users: { create: { email, name, role: "cliente", passwordHash: await bcrypt.hash(password, 10) } },
        },
        include: { users: true },
      });
      return { ...org.users[0], orgId: org.id };
    });
    let invoiceUrl = "";
    if (pay) {
      try { invoiceUrl = (await startPanelCheckout(user.orgId, plan, { name, company, email, phone, document }, tier ? { tier, keys, sector, method: normMethod(b.metodo), promo, next: String(b.next ?? "") } : { method: normMethod(b.metodo), next: String(b.next ?? "") })).invoiceUrl; }
      catch (e) {
        await withSystem(() => prisma.organization.delete({ where: { id: user.orgId } })).catch(() => {}); // não deixa cadastro pela metade
        return NextResponse.json({ error: `Não foi possível gerar a cobrança: ${(e as Error).message}` }, { status: 400 });
      }
    }
    // Order bumps marcados no checkout (ex.: Criação de Sites e Script de Vendas): cada um vira uma cobrança própria da Matriz
    const extras: { name: string; invoiceUrl: string }[] = [];
    if (pay && Array.isArray(b.bumps) && b.bumps.length) {
      const offer = await resolveCheckout("p", MAIN_PRODUCT, { hideSite: b.de === "site" }).catch(() => null);
      const allowed = new Map((offer?.bumps ?? []).map((x) => [x.id, x.name]));
      for (const id of (b.bumps as unknown[]).map(String).filter((x) => allowed.has(x)).slice(0, 3)) {
        const r = await withOrg(MASTER_ORG_ID, () => buyProduct({ productId: id, buyer: { name, document, email, phone }, method: normMethod(b.metodo), kind: "bump", buyerOrgId: user.orgId, ref: b.ref ? String(b.ref) : undefined })).catch(() => null);
        if (r?.invoiceUrl) extras.push({ name: allowed.get(id) ?? "Adicional", invoiceUrl: r.invoiceUrl });
      }
    }
    if (bought) await removePendingFor(bought.email, phone, bought.doc || (b.primeiroAcesso ? document : "")).catch(() => {});
    await withOrg(MASTER_ORG_ID, () => logActivity("admin", bought ? `🆕 Cadastro de quem já comprou (${bought.ref}): ${company} (${email}) – plano ${PLAN_BY_ID[bought.tier].name} ${plan} liberado` : `🆕 Novo cliente pelo link universal: ${company} (${email}) – plano ${plan}`)).catch(() => {});

    const token = await signSession({ sub: user.id, email: user.email, name: user.name });
    const res = NextResponse.json({ ok: true, pay, invoiceUrl, extras });
    res.cookies.set(SESSION_COOKIE, token, cookieOptions());
    // Painel do cliente começa no tema claro
    res.cookies.set("theme", "light", { path: "/", maxAge: 31536000, sameSite: "lax" });
    res.cookies.set("black", "0", { path: "/", maxAge: 31536000, sameSite: "lax" });
    return res;
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Erro no cadastro" }, { status: 400 });
  }
}

// Preços e regras exibidos na tela de cadastro
export async function GET(req: Request) {
  const b = await panelBilling();
  const de = new URL(req.url).searchParams.get("de");
  const offer = await resolveCheckout("p", MAIN_PRODUCT, { hideSite: de === "site" }).catch(() => null);
  const ups = await withOrg(MASTER_ORG_ID, () => prisma.product.findMany({ where: { id: { in: ["prod_ba_lancha", "prod_ba_online"] }, active: true }, select: { id: true, name: true, description: true, price: true, imageUrl: true } })).catch(() => []);
  const cfg = await getMasterConfig();
  return NextResponse.json({
    open: cfg.SIGNUP_ENABLED !== "0", pay: b.required, prices: b.prices, plans: await planPrices(), trial: await trialInfo().catch(() => null),
    bumps: offer?.bumps ?? [],
    // Depois do pagamento: oferta da mentoria (primeiro a mais completa, depois a Online)
    upsell: ["prod_ba_lancha", "prod_ba_online"].map((id) => ups.find((x) => x.id === id)).filter(Boolean),
    // Sem link cadastrado, usa os vídeos próprios publicados com o site
    vsl: { url: cfg.VSL_VIDEO_URL || "/videos/vsl-scala-ai.mp4", poster: cfg.VSL_POSTER_URL || "/videos/vsl-poster.jpg", revealSeconds: Number(cfg.VSL_REVEAL_SECONDS || 0) || 0 },
    tour: { url: cfg.TOUR_VIDEO_URL || "/videos/tour-painel-scala-ai.mp4?v=3", poster: "/videos/tour-poster.jpg?v=3" },
  });
}
