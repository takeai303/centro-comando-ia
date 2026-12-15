// "Esqueci minha senha": link assinado (vale 1 hora e só uma vez) enviado no e-mail e no WhatsApp do usuário
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "./db";
import { withOrg, withSystem } from "./context";
import { MASTER_ORG_ID } from "./auth";
import { appUrl, getConfig } from "./settings";
import { sendText } from "./whatsapp";

const TTL = 60 * 60_000;
const secret = () => process.env.AUTH_SECRET || "scala-reset";
// A assinatura usa o hash da senha atual: depois de trocar a senha, o link deixa de valer
const sign = (id: string, exp: number, hash: string) => crypto.createHmac("sha256", secret()).update(`reset:${id}:${exp}:${hash}`).digest("base64url");
const brPhone = (p: string) => { const d = p.replace(/\D/g, ""); return d.length >= 10 && d.length <= 11 ? `55${d}` : d; };

export async function requestPasswordReset(email: string) {
  const e = String(email ?? "").trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(e)) throw new Error("Informe o e-mail do seu acesso.");
  const user = await withSystem(() => prisma.user.findUnique({ where: { email: e }, include: { organization: { select: { phone: true, name: true } } } }));
  if (!user || user.role === "super_admin") throw new Error("Este e-mail não tem acesso ao painel. Use exatamente o e-mail que você usou na compra.");
  const exp = Date.now() + TTL;
  const t = `${Buffer.from(`${user.id}.${exp}`).toString("base64url")}.${sign(user.id, exp, user.passwordHash)}`;
  const link = `${appUrl()}/redefinir-senha?t=${t}`;
  const first = user.name.split(" ")[0];
  const text = `Olá${first ? ` ${first}` : ""}! Recebemos um pedido para criar uma nova senha do seu painel Scala AI.\n\nCrie a nova senha por este link (vale por 1 hora):\n${link}\n\nSe não foi você, pode ignorar esta mensagem.`;
  let phone = user.organization?.phone ?? "";
  if (user.role === "vendedor" && user.sellerId) {
    const s = await withSystem(() => prisma.seller.findUnique({ where: { id: user.sellerId! }, select: { whatsapp: true } }));
    phone = s?.whatsapp || phone;
  }
  await withOrg(MASTER_ORG_ID, async () => {
    if (phone) await sendText(brPhone(phone), text).catch(() => {});
    const cfg = await getConfig();
    const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#0b2342;max-width:600px;margin:0 auto;padding:24px">${text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>").replace(/(https?:\/\/\S+)/g, '<a href="$1">$1</a>')}</div>`;
    try {
      if (cfg.BREVO_API_KEY && cfg.BREVO_SENDER_EMAIL) { const { sendBrevo } = await import("./brevo"); await sendBrevo({ to: [{ email: user.email, name: user.name }], subject: "Crie sua nova senha – Scala AI", htmlContent: html }); }
      else { const { sendEmail } = await import("./email"); await sendEmail({ to: user.email, subject: "Crie sua nova senha – Scala AI", html, text }); }
    } catch { /* e-mail da Matriz não configurado: segue pelo WhatsApp */ }
  });
}

async function userFromToken(t: string) {
  const [payload, sig] = String(t ?? "").split(".");
  if (!payload || !sig) return null;
  const [id, expS] = Buffer.from(payload, "base64url").toString().split(".");
  const exp = Number(expS);
  if (!id || !exp || exp < Date.now()) return null;
  const user = await withSystem(() => prisma.user.findUnique({ where: { id } }));
  if (!user || user.role === "super_admin") return null;
  const good = sign(user.id, exp, user.passwordHash);
  if (good.length !== sig.length || !crypto.timingSafeEqual(Buffer.from(good), Buffer.from(sig))) return null;
  return user;
}

export async function checkResetToken(t: string) {
  const u = await userFromToken(t);
  return u ? { email: u.email } : null;
}

export async function confirmPasswordReset(t: string, password: string) {
  if (String(password ?? "").length < 6) throw new Error("A senha precisa ter pelo menos 6 caracteres.");
  const user = await userFromToken(t);
  if (!user) throw new Error("Este link expirou ou já foi usado. Peça um novo em \"Esqueci minha senha\".");
  await withSystem(() => prisma.user.update({ where: { id: user.id }, data: { passwordHash: bcrypt.hashSync(password, 10) } }));
  return { email: user.email };
}
