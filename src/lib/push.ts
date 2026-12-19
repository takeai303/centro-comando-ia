// Notificações push (Web Push + VAPID) para avisar vendas no celular, PC e tablet — mesmo com o app fechado.
// O aviso vai sem conteúdo (não precisa criptografar); o service worker busca a última venda em /api/push/latest.
import { createPrivateKey, generateKeyPairSync, sign } from "node:crypto";
import { prisma } from "./db";
import { currentOrgId, withOrg } from "./context";

const b64url = (b: Buffer) => b.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64url = (s: string) => Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64");

type Vapid = { publicKey: string; jwk: { kty: string; crv: string; x: string; y: string; d: string } };
let cached: Vapid | null = null;

export async function getVapid(): Promise<Vapid> {
  if (cached) return cached;
  const { getMasterConfig, saveSettings } = await import("./settings");
  const { MASTER_ORG_ID } = await import("./auth");
  const cfg = await getMasterConfig();
  let priv = cfg.VAPID_PRIVATE;
  if (!priv) {
    const { privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
    priv = JSON.stringify(privateKey.export({ format: "jwk" }));
    await withOrg(MASTER_ORG_ID, () => saveSettings({ VAPID_PRIVATE: priv }));
  }
  const jwk = JSON.parse(priv);
  const publicKey = b64url(Buffer.concat([Buffer.from([4]), fromB64url(jwk.x), fromB64url(jwk.y)]));
  if (cfg.VAPID_PUBLIC !== publicKey) await withOrg(MASTER_ORG_ID, () => saveSettings({ VAPID_PUBLIC: publicKey })).catch(() => {});
  cached = { publicKey, jwk };
  return cached;
}

function vapidJwt(aud: string, v: Vapid) {
  const head = b64url(Buffer.from(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const body = b64url(Buffer.from(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "mailto:suporte@scalaai.com.br" })));
  const key = createPrivateKey({ key: v.jwk, format: "jwk" });
  const sig = sign("sha256", Buffer.from(`${head}.${body}`), { key, dsaEncoding: "ieee-p1363" });
  return `${head}.${body}.${b64url(sig)}`;
}

async function sendOne(endpoint: string, v: Vapid) {
  const aud = new URL(endpoint).origin;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { TTL: "86400", Urgency: "high", Authorization: `vapid t=${vapidJwt(aud, v)}, k=${v.publicKey}`, "Content-Length": "0" },
    signal: AbortSignal.timeout(6000),
  });
  return res.status;
}

// Dispara o aviso para todos os aparelhos da empresa atual (PC, celular, tablet)
export async function pushToOrg() {
  // Aparelho com o painel aberto agora (sinal nos últimos 70 s) já vê o aviso verde com o som: não manda a notificação do sistema
  const subs = await prisma.pushSubscription.findMany({ where: { organizationId: currentOrgId(), OR: [{ activeAt: null }, { activeAt: { lt: new Date(Date.now() - 70_000) } }] } });
  if (!subs.length) return;
  const v = await getVapid();
  await Promise.all(subs.map(async (s) => {
    try {
      const st = await sendOne(s.endpoint, v);
      if (st === 404 || st === 410) await prisma.pushSubscription.delete({ where: { id: s.id } }).catch(() => {});
    } catch { /* aparelho offline: ignora */ }
  }));
}
