// Fotos e vídeos dos produtos da Vitrine (enviados do computador, guardados em partes) + envio ao cliente pelo WhatsApp
import { productPayUrl, absUrl } from "./checkout";
import { prisma } from "./db";
import { currentOrgId, withSystem } from "./context";
import { appUrl } from "./settings";
import { sendText, sendMedia } from "./whatsapp";
import { brl } from "./format";

export const MAX_VIDEO_BYTES = 16 * 1024 * 1024; // limite de vídeo do WhatsApp
export const mediaUrl = (id: string) => `${appUrl()}/api/public/media/${id}`;
export const kindOf = (mime: string) => (mime.startsWith("video/") ? "video" : mime.startsWith("image/") ? "image" : "document");

export async function listProductMedia(productIds: string[]) {
  if (!productIds.length) return [];
  const rows = await prisma.productMedia.findMany({ where: { organizationId: currentOrgId(), productId: { in: productIds }, ready: true }, orderBy: [{ position: "asc" }, { createdAt: "asc" }] });
  return rows.map((m) => ({ id: m.id, productId: m.productId, kind: m.kind, mime: m.mime, name: m.name, size: m.size, url: mediaUrl(m.id) }));
}

export async function mediaBase64(id: string) {
  const chunks = await prisma.mediaChunk.findMany({ where: { mediaId: id }, orderBy: { idx: "asc" } });
  return Buffer.concat(chunks.map((c) => Buffer.from(c.data, "base64"))).toString("base64");
}

// Leitura pública (link enviado ao cliente / prévia no painel) – sem login
export async function publicMediaBytes(id: string, start: number, endIncl: number | null, full = false) {
  return withSystem(async () => {
    const m = await prisma.productMedia.findUnique({ where: { id } });
    if (!m || !m.ready) return null;
    const all = await prisma.mediaChunk.findMany({ where: { mediaId: id }, orderBy: { idx: "asc" }, select: { idx: true, data: true } });
    const buf = Buffer.concat(all.map((c) => Buffer.from(c.data, "base64")));
    // Com Range (navegador): no máx. 4 MB por resposta. Sem Range (Instagram, WhatsApp baixando o arquivo): o arquivo inteiro
    const end = full ? buf.length - 1 : Math.min(endIncl ?? buf.length - 1, buf.length - 1, start + 4 * 1024 * 1024 - 1);
    return { mime: m.mime, total: buf.length, start, end, body: buf.subarray(start, end + 1) };
  });
}

// Envia o produto: foto/vídeo com legenda (nome, preço e link) e depois as demais mídias
export async function sendProductWhatsapp(to: string, productId: string) {
  const p = await prisma.product.findUniqueOrThrow({ where: { id: productId } });
  const pay = productPayUrl(p);
  const price = p.meetingOnly || !(p.price > 0) ? "💬 Valor sob consulta: vamos marcar uma conversa rápida para entender o seu projeto." : `💰 ${brl(p.price)}${p.billing === "monthly" ? "/mês" : ""}`;
  const text = `*${p.name}*\n${p.description ? `${p.description}\n` : ""}${price}${pay ? `\n\n👉 ${/\/pagar\//.test(pay) ? "Pague aqui (Pix ou cartão)" : "Garanta aqui"}: ${pay}` : ""}`;
  const image = absUrl(p.imageUrl);
  const media = await prisma.productMedia.findMany({ where: { productId, ready: true }, orderBy: [{ position: "asc" }, { createdAt: "asc" }], take: 4 });
  if (!media.length) {
    if (/^https?:\/\//.test(image)) return sendMedia(to, { mediatype: "image", mimetype: "image/jpeg", base64: image, fileName: "produto.jpg", caption: text }).catch(() => sendText(to, text));
    return sendText(to, text);
  }
  let first: string | undefined;
  for (const [i, m] of media.entries()) {
    const id = await sendMedia(to, { mediatype: m.kind as "image" | "video" | "document", mimetype: m.mime, base64: await mediaBase64(m.id), fileName: m.name || `produto.${m.mime.split("/")[1] ?? "bin"}`, caption: i === 0 ? text : "" })
      .catch(async () => (i === 0 ? sendText(to, `${text}\n${mediaUrl(m.id)}`) : undefined));
    if (i === 0) first = id;
  }
  return first;
}
