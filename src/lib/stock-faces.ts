// Rostos realistas da galeria (Time de Vendas e Especialistas): gerados 1 vez pela IA da Matriz e servidos para todos.
// Cada índice segue o rosto ilustrado de mesmo número (homem/mulher, tom de pele, cabelo, barba).
import sharp from "sharp";
import { prisma } from "./db";
import { withOrg, withSystem } from "./context";
import { MASTER_ORG_ID } from "./auth";
import { getConfig, saveSettings } from "./settings";
import { generateImage } from "./ai";

const PEOPLE = [
  "a Brazilian man in his 30s, light skin, short dark brown hair",
  "a Brazilian woman in her late 20s, light tan skin, long straight black hair",
  "a Brazilian man in his 30s, dark brown skin, short black curly hair",
  "a Brazilian woman in her 20s, fair skin, blonde hair in a bun",
  "a Brazilian man in his 40s, medium brown skin, short dark hair and a well-groomed beard",
  "a Brazilian woman in her 30s, deep dark skin, natural afro hair",
  "a Brazilian man in his 40s, fair skin, light brown hair, clean shaven",
  "a Brazilian woman in her 30s, medium tan skin, long wavy auburn hair",
  "a Brazilian man in his 30s, brown skin, short black hair and a short beard",
  "a Brazilian woman in her 20s, fair skin, black hair in a high bun",
  "a Brazilian man in his 50s, light skin, short gray hair, friendly",
  "a Brazilian woman in her 30s, dark brown skin, long straight black hair",
];
export const STOCK_FACE_COUNT = PEOPLE.length;

const prompt = (i: number) => `Professional corporate headshot photograph of ${PEOPLE[i]}, wearing a modern call-center headset with microphone and a smart casual shirt, warm genuine smile, looking at the camera, shoulders up, centered, soft studio lighting, clean light neutral background, photorealistic, sharp focus, high detail, natural skin texture. No text, no logos.`;

async function faces(): Promise<Record<string, string>> {
  const c = await withOrg(MASTER_ORG_ID, () => getConfig());
  try { return JSON.parse(c.STOCK_FACES || "{}"); } catch { return {}; }
}
export async function stockFaceId(i: number) { return (await faces())[String(i)] ?? null; }

// Chamado pelo cron: gera 1 rosto que ainda falta por vez (não pesa nem estoura o tempo do cron)
export async function ensureStockFaces() {
  const have = await faces();
  const i = Array.from({ length: STOCK_FACE_COUNT }, (_, k) => k).find((k) => !have[String(k)]);
  if (i === undefined) return 0;
  return withOrg(MASTER_ORG_ID, async () => {
    const img = await generateImage(prompt(i));
    const small = await sharp(Buffer.from(img.base64, "base64")).resize(384, 384, { fit: "cover", position: "attention" }).webp({ quality: 82 }).toBuffer();
    const st = await prisma.storedImage.create({ data: { organizationId: MASTER_ORG_ID, data: small.toString("base64"), mimeType: "image/webp", prompt: `stock-face:${i}` } });
    const now = await faces();
    await saveSettings({ STOCK_FACES: JSON.stringify({ ...now, [String(i)]: st.id }) });
    return 1;
  });
}

export async function stockFaceImage(i: number) {
  const id = await stockFaceId(i);
  return id ? withSystem(() => prisma.storedImage.findUnique({ where: { id } })) : null;
}
