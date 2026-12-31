// Escritório Virtual: membros, presença online (heartbeat) e chat interno da equipe
import { prisma } from "./db";
import { currentOrgId, withSystem } from "./context";
import { getConfig } from "./settings";

export type MemberStatus = "online" | "atendimento" | "offline";
const ONLINE_MS = 75_000;

export async function heartbeat(userId: string, status?: string, pos?: { x?: number; y?: number }) {
  const data: Record<string, unknown> = { lastSeenAt: new Date() };
  if (pos && typeof pos.x === "number" && typeof pos.y === "number" && isFinite(pos.x) && isFinite(pos.y)) { data.posX = pos.x; data.posY = pos.y; data.movedAt = new Date(); }
  if (status === "online" || status === "atendimento") data.presence = status;
  await withSystem(() => prisma.user.update({ where: { id: userId }, data })).catch(() => {});
}

export async function teamMembers() {
  const organizationId = currentOrgId();
  const [users, sellers, cfg] = await Promise.all([
    withSystem(() => prisma.user.findMany({ where: { organizationId }, select: { id: true, name: true, email: true, role: true, sellerId: true, lastSeenAt: true, presence: true, posX: true, posY: true, movedAt: true, title: true, photoUrl: true } })),
    prisma.seller.findMany({ where: { organizationId, active: true } }),
    getConfig(),
  ]);
  const now = Date.now();
  const status = (u: { lastSeenAt: Date | null; presence: string }): MemberStatus =>
    u.lastSeenAt && now - u.lastSeenAt.getTime() < ONLINE_MS ? (u.presence === "atendimento" ? "atendimento" : "online") : "offline";
  const members: { id: string; name: string; sector: "diretoria" | "comercial" | "contabilidade"; role: string; status: MemberStatus; lastSeenAt: Date | null; hasLogin: boolean; x?: number | null; y?: number | null; talking?: boolean; ai?: boolean; home?: string; photo?: string; face?: string; real?: string; live?: { with: string; channel: string; by: "ia" | "humano" }[] }[] = [];
  const recent = await prisma.teamMessage.findMany({ where: { organizationId, createdAt: { gt: new Date(now - 25_000) } }, select: { userId: true } });
  for (const u of users) {
    const sector = u.role === "contador" ? "contabilidade" : u.role === "vendedor" ? "comercial" : "diretoria";
    const seller = u.sellerId ? sellers.find((s) => s.id === u.sellerId) : null;
    members.push({ id: u.id, name: seller?.name || u.name, sector, role: u.title || (u.role === "vendedor" ? "Vendedor" : u.role === "contador" ? "Contador" : "Admin"), status: status(u), lastSeenAt: u.lastSeenAt, hasLogin: true, photo: seller?.photoUrl || u.photoUrl || undefined,
      // posição no mapa só vale se andou nos últimos 10 min
      x: u.movedAt && now - u.movedAt.getTime() < 600_000 ? u.posX : null, y: u.movedAt && now - u.movedAt.getTime() < 600_000 ? u.posY : null,
      talking: recent.some((r) => r.userId === u.id) });
  }
  // Vendedores e contador cadastrados que ainda não têm login aparecem na mesa (offline)
  for (const s of sellers) if (!users.some((u) => u.sellerId === s.id)) members.push({ id: `seller:${s.id}`, name: s.name, sector: "comercial", role: "Vendedor", status: "offline", lastSeenAt: null, hasLogin: false, photo: s.photoUrl || undefined });
  if (cfg.ACCOUNTANT_NAME && !users.some((u) => u.role === "contador")) members.push({ id: "contador", name: cfg.ACCOUNTANT_NAME, sector: "contabilidade", role: "Contador", status: "offline", lastSeenAt: null, hasLogin: false });
  // Time de IA: agentes de vendas, especialistas, assistente, financeiro e treinamento – sempre online e andando pelo escritório
  const [agents, { SPECIALISTS }] = await Promise.all([
    prisma.aiAgent.findMany({ where: { organizationId, active: true }, select: { id: true, name: true, type: true, avatarUrl: true } }),
    import("./specialists"),
  ]);
  const bot = (id: string, name: string, role: string, home: string, face = "", sector: "diretoria" | "comercial" | "contabilidade" = "comercial", real?: string) =>
    members.push({ id, name, sector, role, status: "online", lastSeenAt: null, hasLogin: false, ai: true, home, face, real });
  // Time de vendas IA: um agente por conexão de WhatsApp (o que atende aquele número)
  const conns = (await withSystem(() => prisma.waConnection.findMany({ where: { organizationId }, orderBy: { slot: "asc" }, select: { id: true, slot: true, name: true, agentId: true } }))).slice(0, 4);
  const short = (n: string) => n.split(/\s[–-]\s/)[0];
  // Sem nome escolhido, a atendente é a Carla (mesmo nome do vídeo de apresentação)
  const defName = cfg.AGENT_NAME && cfg.AGENT_NAME !== "Assistente" ? cfg.AGENT_NAME : "Carla";
  const salesBots: { id: string; conn: string; name: string }[] = conns.length
    ? conns.map((c) => { const a = agents.find((x) => x.id === c.agentId); return { id: `ai:wa:${c.id}`, conn: c.id, name: short(a?.name || defName), label: c.name || `WhatsApp ${c.slot}`, avatar: a?.avatarUrl || "" }; }).map((b) => { bot(b.id, b.name, `Vendedor IA · ${b.label}`, "comercial", b.avatar); return b; })
    : [(() => { bot("ai:wa:main", short(defName), "Atendente IA · WhatsApp", "comercial"); return { id: "ai:wa:main", conn: "", name: defName }; })()];
  const rh = agents.filter((x) => x.type === "rh");
  for (const a of rh) bot(`ai:${a.id}`, short(a.name), "Recrutadora IA", "reuniao", a.avatarUrl);
  if (!rh.length) bot("ai:rh", "Sofia", "Recrutamento IA", "reuniao", "face:5");
  // O mesmo time do vídeo de apresentação
  bot("ai:sdr", "Vitor", "SDR IA · Prospecção por CNPJ", "comercial", "face:2");
  bot("ai:disparo", "Nina", "Disparos IA · WhatsApp, SMS e e-mail", "comercial", "face:9");
  bot("ai:secretaria", "Lia", "Secretária IA · Google Agenda", "diretoria", "face:11", "diretoria");
  bot("ai:espiao", "Nando", "Espião de Mercado IA", "lounge", "face:6");
  for (const sp of SPECIALISTS) bot(`sp:${sp.id}`, sp.person, sp.name, ["juridico", "contabil"].includes(sp.id) ? "contabilidade" : ["estrategista"].includes(sp.id) ? "ceo" : ["trafego", "socialmedia", "webdesigner", "copywriter", "dev", "video"].includes(sp.id) ? "lounge" : "lazer", `face:${sp.face}`, "comercial", `/api/public/face/spec-${sp.id}`);
  bot("ai:alfred", "Alfred", "Assistente IA", "diretoria", "face:0", "diretoria");

  // Atendimento ao vivo: conversas com mensagem nos últimos 10 minutos, com quem está atendendo (IA ou humano)
  for (const l of await liveSessions(organizationId)) {
    const m = l.by === "ia"
      ? members.find((x) => x.id === (salesBots.find((b) => b.conn === l.conn)?.id ?? salesBots[0]?.id))
      : members.find((x) => !x.ai && x.name.toLowerCase() === l.who.toLowerCase());
    if (!m) continue;
    (m.live ??= []).push({ with: l.contact, channel: l.channel, by: l.by });
    if (!m.ai && m.status !== "offline") m.status = "atendimento";
  }
  return members;
}

export type LiveSession = { contactId: string; contact: string; channel: string; by: "ia" | "humano"; who: string; conn: string; connLabel: string; at: Date; face?: string; photo?: string };

export async function liveSessions(organizationId: string): Promise<LiveSession[]> {
  const since = new Date(Date.now() - 10 * 60_000);
  const contacts = await prisma.contact.findMany({ where: { organizationId, lastMessageAt: { gt: since } }, orderBy: { lastMessageAt: "desc" }, take: 30, select: { id: true, name: true, phone: true, channel: true, aiPaused: true, aiPausedUntil: true, waConnection: true, lastMessageAt: true } });
  if (!contacts.length) return [];
  const cfg = await getConfig();
  const [msgs, conns, agents] = await Promise.all([
    prisma.chatMessage.findMany({ where: { organizationId, contactId: { in: contacts.map((c) => c.id) }, direction: "out", createdAt: { gt: new Date(Date.now() - 30 * 60_000) } }, orderBy: { createdAt: "desc" }, select: { contactId: true, author: true, senderName: true } }),
    withSystem(() => prisma.waConnection.findMany({ where: { organizationId }, select: { id: true, slot: true, name: true, agentId: true } })),
    prisma.aiAgent.findMany({ where: { organizationId }, select: { id: true, name: true, avatarUrl: true } }),
  ]);
  const sellers = await prisma.seller.findMany({ where: { organizationId }, select: { name: true, photoUrl: true } }).catch(() => [] as { name: string; photoUrl: string | null }[]);
  const CH: Record<string, string> = { whatsapp: "WhatsApp", instagram: "Instagram", facebook: "Facebook" };
  return contacts.map((c) => {
    const last = msgs.find((m) => m.contactId === c.id);
    const paused = c.aiPaused && (!c.aiPausedUntil || c.aiPausedUntil > new Date());
    const human = paused || last?.author === "human";
    const conn = conns.find((x) => x.id === c.waConnection);
    const agentRow = agents.find((a) => a.id === conn?.agentId);
    const agent = agentRow?.name || cfg.AGENT_NAME || "Assistente";
    const humanName = last?.author === "human" && last.senderName ? last.senderName : "";
    return {
      contactId: c.id, contact: c.name || c.phone || "Cliente", channel: CH[c.channel] ?? c.channel,
      by: human ? "humano" as const : "ia" as const,
      who: human ? (last?.author === "human" && last.senderName ? last.senderName : "Atendente humano") : agent.split(/\s[–-]\s/)[0],
      conn: c.waConnection, connLabel: conn ? conn.name || `WhatsApp ${conn.slot}` : CH[c.channel] ?? "", at: c.lastMessageAt ?? new Date(),
      face: human ? undefined : agentRow?.avatarUrl || undefined,
      photo: human && humanName ? sellers.find((x) => x.name === humanName)?.photoUrl || undefined : undefined,
    };
  });
}
