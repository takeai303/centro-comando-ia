import { api, body } from "@/lib/api";
import { STEPS, createMission, listMissions } from "@/lib/mission";

export const dynamic = "force-dynamic";

export const GET = api(async () => ({ steps: STEPS, missions: await listMissions() }), { module: "especialistas" });
export const POST = api(async (req) => {
  const b = await body<{ goal?: string; own?: Record<string, unknown> }>(req);
  const m = await createMission(String(b.goal ?? ""), b.own ? { productId: b.own.productId ? String(b.own.productId) : undefined, nome: String(b.own.nome ?? ""), preco: Number(b.own.preco) || 0, descricao: String(b.own.descricao ?? ""), link: String(b.own.link ?? ""), checkout: String(b.own.checkout ?? "") } : undefined);
  void import("@/lib/mission").then((x) => x.runMissions()).catch(() => {});
  return m;
}, { module: "especialistas" });
