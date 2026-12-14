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
    withSystem(() => prisma.user.findMany({ where: { organizationId }, select: { id: true, name: true, email: true, role: true, sellerId: true, lastSeenAt: true, presence: true, posX: true, posY: true, movedAt: true } })),
    prisma.seller.findMany({ where: { organizationId, active: true } }),
    getConfig(),
  ]);
  const now = Date.now();
  const status = (u: { lastSeenAt: Date | null; presence: string }): MemberStatus =>
    u.lastSeenAt && now - u.lastSeenAt.getTime() < ONLINE_MS ? (u.presence === "atendimento" ? "atendimento" : "online") : "offline";
  const members: { id: string; name: string; sector: "diretoria" | "comercial" | "contabilidade"; role: string; status: MemberStatus; lastSeenAt: Date | null; hasLogin: boolean; x?: number | null; y?: number | null; talking?: boolean; ai?: boolean; home?: string; photo?: string; face?: string }[] = [];
  const recent = await prisma.teamMessage.findMany({ where: { organizationId, createdAt: { gt: new Date(now - 25_000) } }, select: { userId: true } });
  for (const u of users) {
    const sector = u.role === "contador" ? "contabilidade" : u.role === "vendedor" ? "comercial" : "diretoria";
    const seller = u.sellerId ? sellers.find((s) => s.id === u.sellerId) : null;
    members.push({ id: u.id, name: seller?.name || u.name, sector, role: u.role === "vendedor" ? "Vendedor" : u.role === "contador" ? "Contador" : "Admin", status: status(u), lastSeenAt: u.lastSeenAt, hasLogin: true, photo: seller?.photoUrl || undefined,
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
  const bot = (id: string, name: string, role: string, home: string, face = "", sector: "diretoria" | "comercial" | "contabilidade" = "comercial") =>
    members.push({ id, name, sector, role, status: "online", lastSeenAt: null, hasLogin: false, ai: true, home, face });
  for (const a of agents) bot(`ai:${a.id}`, a.name.split(/\s[–-]\s/)[0], a.type === "rh" ? "Recrutadora IA" : a.type === "sdr" ? "Vendedor IA (SDR)" : "Atendente IA", a.type === "rh" ? "reuniao" : "comercial", a.avatarUrl);
  for (const sp of SPECIALISTS) bot(`sp:${sp.id}`, sp.person, sp.name, ["juridico", "contabil"].includes(sp.id) ? "contabilidade" : ["estrategista"].includes(sp.id) ? "ceo" : ["trafego", "socialmedia", "webdesigner", "copywriter"].includes(sp.id) ? "lounge" : "lazer", `face:${sp.face}`);
  bot("ai:alfred", "Alfred", "Assistente IA", "diretoria", "", "diretoria");
  bot("ai:financeiro", "Financeiro Asaas", "Financeiro IA", "contabilidade", "face:11", "contabilidade");
  bot("ai:treino", "Treinamento IA", "Treina os agentes", "reuniao", "face:9");
  return members;
}
