import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { prisma, logActivity } from "@/lib/db";
import { getConfig } from "@/lib/settings";
import { withOrg, currentOrgId } from "@/lib/context";
import { orgByInstagramId, orgByVerifyToken, orgByFacebookPageId } from "@/lib/webhook-org";
import { messengerProfileName } from "@/lib/facebook";
import { handleInbound } from "@/lib/attendant";
import { instagramProfileName, sendPrivateReply, replyComment, mediaCaption } from "@/lib/meta";
import { addMessage, ensureTags, mergeTags, ensureStages, stageFor } from "@/lib/crm";
import { generateText, generateJSON } from "@/lib/ai";
import { igAppCreds } from "@/lib/instagram-login";

export const maxDuration = 60;

/* eslint-disable @typescript-eslint/no-explicit-any */

// Verificação do webhook (Meta envia hub.challenge). Aceita ?org=<id> ou procura pelo verify token.
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const token = sp.get("hub.verify_token") ?? "";
  if (sp.get("hub.mode") !== "subscribe" || !token) return new Response("Forbidden", { status: 403 });
  const orgParam = sp.get("org");
  const ok = orgParam
    ? await withOrg(orgParam, async () => (await getConfig()).META_WEBHOOK_VERIFY_TOKEN === token).catch(() => false)
    : Boolean(await orgByVerifyToken(token));
  return ok ? new Response(sp.get("hub.challenge") ?? "", { status: 200 }) : new Response("Forbidden", { status: 403 });
}

// Assinatura da Meta: vale se bater com algum dos apps cadastrados (app antigo da organização ou o app Scala AI do servidor)
function validSignature(raw: string, signature: string, secrets: (string | undefined)[]) {
  const list = [...new Set(secrets.filter((x): x is string => Boolean(x)))];
  if (!list.length) return true;
  return list.some((sec) => {
    const expected = "sha256=" + crypto.createHmac("sha256", sec).update(raw).digest("hex");
    return signature.length === expected.length && crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  });
}

// Instagram Direct: cada DM recebida vai para o atendente de IA (CRM + agenda)
async function processEntry(entry: any, raw: string, signature: string) {
  const cfg = await getConfig();
  const secrets = [cfg.META_APP_SECRET, cfg.IG_LOGIN_MODE === "instagram" ? (await igAppCreds()).appSecret : "", process.env.META_APP_SECRET];
  if (!validSignature(raw, signature, secrets)) {
    await logActivity("instagram", "Webhook com assinatura inválida ignorado", "warn");
    return;
  }
  await prisma.webhookEvent.create({ data: { organizationId: currentOrgId(), source: "INSTAGRAM", event: "messaging", payload: entry } });
  const ownId = cfg.INSTAGRAM_BUSINESS_ID;
  for (const ch of entry.changes ?? []) {
    if (ch?.field === "comments") await processComment(ch.value).catch((e) => logActivity("instagram", `Erro no comentário: ${e instanceof Error ? e.message : e}`, "error"));
  }
  for (const m of entry.messaging ?? []) {
    const sender = m.sender?.id;
    if (!sender || sender === ownId || m.message?.is_echo || !m.message?.text) continue;
    // "Quem a IA responde no Direct": só quem comentou nos posts (amigos ficam de fora) ou ninguém
    const dmMode = cfg.IG_DM_AI || "all";
    if (dmMode === "off") continue;
    if (dmMode === "comment") {
      const known = await prisma.contact.findFirst({ where: { organizationId: currentOrgId(), channel: "instagram", externalId: String(sender) }, select: { tags: true } });
      const tags = Array.isArray(known?.tags) ? (known!.tags as string[]) : [];
      if (!tags.includes("Comentou no Instagram")) continue;
    }
    await handleInbound({
      channel: "instagram",
      externalId: sender,
      replyTo: sender,
      name: (await instagramProfileName(sender)) ?? undefined,
      text: m.message.text,
      messageId: m.message.mid,
    }).catch((e) => logActivity("instagram", `Erro ao responder: ${e instanceof Error ? e.message : e}`, "error"));
  }
}

// Comentou no post ou Reels: a IA chama no Direct (1 mensagem, regra da Meta) e marca como prospecção.
// Quando a pessoa responder, o atendente segue o roteiro de prospecção (SDR) até a venda.
const COMMENT_TAGS = ["Prospecção", "Comentou no Instagram"];
async function processComment(v: any) {
  const cfg = await getConfig();
  const mode = cfg.IG_COMMENT_DM || "all";
  await logActivity("instagram", `Comentário recebido de @${v?.from?.username ?? v?.from?.id ?? "?"}: "${String(v?.text ?? "").slice(0, 80)}"`);
  if (mode === "off" || cfg.AGENT_ENABLED === "off") { await logActivity("instagram", "Comentário ignorado: chamar no Direct quem comenta está desligado (Configurações → Instagram) ou a IA está pausada", "warn"); return; }
  const commentId = String(v?.id ?? ""); const fromId = String(v?.from?.id ?? ""); const text = String(v?.text ?? "").trim();
  if (!commentId || !fromId || fromId === cfg.INSTAGRAM_BUSINESS_ID || (cfg.IG_USERNAME && v?.from?.username === cfg.IG_USERNAME)) { await logActivity("instagram", "Comentário ignorado: foi feito pela própria conta da empresa (teste com outro perfil)", "warn"); return; }
  if (mode === "keyword") {
    const keys = String(cfg.IG_COMMENT_KEYWORDS || "").split(",").map((k) => k.trim().toLowerCase()).filter(Boolean);
    if (!keys.length || !keys.some((k) => text.toLowerCase().includes(k))) { await logActivity("instagram", "Comentário ignorado: não tem a palavra-chave configurada", "warn"); return; }
  }
  const organizationId = currentOrgId();
  // A Meta pode mandar o mesmo comentário mais de uma vez: chama só uma vez
  if (await prisma.webhookEvent.findFirst({ where: { organizationId, source: "INSTAGRAM", event: `comment:${commentId}` } })) return;
  await prisma.webhookEvent.create({ data: { organizationId, source: "INSTAGRAM", event: `comment:${commentId}`, payload: v } });
  // Quem já conversa no Direct não recebe de novo a abordagem
  const existing = await prisma.contact.findFirst({ where: { organizationId, channel: "instagram", externalId: fromId } });
  if (existing && await prisma.chatMessage.findFirst({ where: { contactId: existing.id, createdAt: { gte: new Date(Date.now() - 7 * 86400_000) } } })) { await logActivity("instagram", `Comentário ignorado: @${v?.from?.username ?? fromId} já conversou no Direct nos últimos 7 dias`, "warn"); return; }
  const username = String(v?.from?.username ?? "");
  const name = (await instagramProfileName(fromId).catch(() => null)) || username;
  const first = (name || "").split(/\s+/)[0] || "";
  // Modo "A IA decide": lê o post e o comentário, responde em público de acordo com o conteúdo e a pergunta,
  // e só chama no Direct (SDR) quem demonstrar interesse de compra ou perguntar sobre o produto/preço.
  let aiDmText = "";
  let aiPublicText = "";
  if (mode === "ai") {
    const caption = await mediaCaption(String(v?.media?.id ?? ""));
    const r = await generateJSON<{ intencao: string; resposta_publica: string; dm: string }>({
      system: `${cfg.AGENT_PROMPT || ""}\n\nVocê cuida dos comentários do Instagram da empresa. Leia a legenda do post e o comentário e responda em JSON:
{"intencao": "compra" (quer comprar, pergunta preço, como funciona, como contratar, pede informação do produto/serviço) | "duvida" (pergunta sobre o assunto do post, sem sinal de compra) | "elogio" | "amigo" (brincadeira, conversa pessoal, marcação de amigos, emoji solto) | "outro",
 "resposta_publica": resposta curta e natural para o comentário em público (1 frase, máx. 140 caracteres), de acordo com o conteúdo do post e com o que a pessoa disse: responda a dúvida de forma objetiva, agradeça o elogio, brinque de volta com amigo. Se a intenção for "compra", termine com algo como "te chamei no Direct 😉". Nunca passe preço em público.
 "dm": só se a intenção for "compra": mensagem de Direct (2 a 3 frases) puxando do que a pessoa comentou e do assunto do post, mostrando que pode ajudar e terminando com UMA pergunta simples${organizationId === "org_matriz" ? " oferecendo enviar o vídeo de 7 minutos que explica o sistema (com a condição de R$ 29,90 no 1º mês no final)" : ""}. Senão, "".}
Português do Brasil, sem markdown. Nunca diga que é resposta automática.`,
      prompt: `Legenda do post: ${caption || "(sem legenda)"}\nNome: ${first || "(sem nome)"}\nComentário: ${text || "(sem texto)"}`,
    }).catch(() => null);
    if (!r) { await logActivity("instagram", "Comentário sem resposta: a IA não respondeu agora", "warn"); return; }
    const intent = String(r.intencao || "outro");
    const pub = String(r.resposta_publica || "").trim();
    if (intent !== "compra") {
      if (cfg.IG_COMMENT_PUBLIC !== "off" && pub) await replyComment(commentId, pub).catch(() => {});
      await logActivity("instagram", `Comentário de @${username || fromId} respondido em público (${intent}, sem interesse de compra: não chamou no Direct)`);
      return;
    }
    const aiDm = String(r.dm || "").trim();
    aiDmText = aiDm;
    aiPublicText = pub;
  }
  let dm = String(aiDmText || cfg.IG_COMMENT_DM_TEXT || "").trim().replace(/\{nome\}/gi, first).replace(/\s+([,!?.])/g, "$1");
  // Matriz (venda da Scala AI): a 1ª mensagem é a abertura do roteiro de prospecção do Instagram
  if (!dm && organizationId === "org_matriz" && mode !== "ai") {
    dm = `Olá${first ? `, ${first}` : ""}! Vi que você comentou no nosso post 😊 Estamos liberando uma condição especial na nossa plataforma: o primeiro mês por R$ 29,90, com a inteligência artificial já ligada.\n\nEu tenho um vídeo de 7 minutinhos explicando bem rápido tudo do sistema. Também após o vídeo vai aparecer um presente 🎁: um botão verde para liberar o sistema por R$ 29,90 no primeiro mês.\n\nO número de empresários que conseguimos liberar nessa condição é limitado, por isso só tenho uma vaga. O link expira se não usar.\n\nSe você me confirmar que tem interesse, posso te enviar agora! Faz sentido?`;
  }
  if (!dm) {
    dm = await generateText({
      system: `${cfg.AGENT_PROMPT || ""}\n\nVocê é ${cfg.AGENT_NAME || "a atendente"} da empresa. Escreva UMA mensagem curta (1 a 2 frases) de Instagram Direct para quem comentou no nosso post. Puxe assunto a partir do comentário, de forma simpática e natural, e termine com UMA pergunta simples para a pessoa responder. Não venda nada ainda, não mande link, sem markdown, sem aspas. Nunca diga que é mensagem automática.`,
      prompt: `Nome: ${first || "(sem nome)"}\nComentário: ${text || "(sem texto)"}`,
    }).then((t) => t.replace(/^["']|["']$/g, "").trim()).catch(() => "");
    if (!dm) dm = `Oi${first ? ` ${first}` : ""}! Vi seu comentário no nosso post 😊 Posso te contar mais por aqui?`;
  }
  try {
    await sendPrivateReply(commentId, dm);
  } catch (e) {
    await logActivity("instagram", `Não consegui chamar no Direct quem comentou (@${username}): ${e instanceof Error ? e.message : e}`, "warn");
    return;
  }
  if (cfg.IG_COMMENT_PUBLIC !== "off") await replyComment(commentId, aiPublicText || cfg.IG_COMMENT_PUBLIC_TEXT || "Te chamei no Direct! 😉").catch(() => {});
  // Entra no CRM como lead de prospecção, com o comentário e a mensagem no histórico
  await ensureTags(COMMENT_TAGS).catch(() => {});
  let contact = existing;
  if (!contact) {
    await ensureStages();
    const stage = await stageFor("new");
    contact = await prisma.contact.create({ data: { organizationId, channel: "instagram", externalId: fromId, name: name || "", phone: "", stageId: stage.id, origin: "Instagram (comentário)", tags: COMMENT_TAGS } });
  } else {
    contact = await prisma.contact.update({ where: { id: contact.id }, data: { tags: mergeTags(contact.tags, COMMENT_TAGS), ...(!contact.name && name ? { name } : {}) } });
  }
  await addMessage(contact.id, { direction: "in", author: "patient", text: `💬 Comentou no post: "${text}"` });
  await addMessage(contact.id, { direction: "out", author: "ai", text: dm });
  await logActivity("instagram", `IA chamou no Direct quem comentou: @${username || fromId}`);
}

// Facebook Messenger (object "page"): mensagens da Página vão para a mesma IA
async function processPageEntry(entry: any, raw: string, signature: string) {
  const cfg = await getConfig();
  if (!validSignature(raw, signature, [cfg.META_APP_SECRET, process.env.META_APP_SECRET])) {
    await logActivity("facebook", "Webhook do Messenger com assinatura inválida ignorado", "warn");
    return;
  }
  if (cfg.FB_AI_ENABLED === "off") return;
  for (const m of entry.messaging ?? []) {
    const sender = m.sender?.id;
    if (!sender || sender === cfg.FB_PAGE_ID || m.message?.is_echo || !m.message?.text) continue;
    await handleInbound({ channel: "facebook", externalId: sender, replyTo: sender, name: (await messengerProfileName(sender)) ?? undefined, text: m.message.text, messageId: m.message.mid })
      .catch((e) => logActivity("facebook", `Erro ao responder: ${e instanceof Error ? e.message : e}`, "error"));
  }
}

export async function POST(req: Request) {
  const raw = await req.text();
  const signature = req.headers.get("x-hub-signature-256") ?? "";
  const data = JSON.parse(raw || "{}");
  const orgParam = new URL(req.url).searchParams.get("org");
  if (data.object === "page") {
    for (const entry of data.entry ?? []) {
      // Um único webhook para todos: a página/conta decide de qual cliente é; ?org= só como reserva
      const orgId = (await orgByFacebookPageId(String(entry.id))) || orgParam;
      if (!orgId) continue;
      await withOrg(orgId, () => processPageEntry(entry, raw, signature)).catch((e) => console.error("[messenger]", e));
    }
    return NextResponse.json({ ok: true });
  }
  for (const entry of data.entry ?? []) {
    const orgId = (await orgByInstagramId(String(entry.id))) || orgParam;
    if (!orgId) continue;
    await withOrg(orgId, () => processEntry(entry, raw, signature)).catch((e) => console.error("[instagram]", e));
  }
  return NextResponse.json({ ok: true });
}
