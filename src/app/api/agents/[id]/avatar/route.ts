import sharp from "sharp";
import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { generatePortrait } from "@/lib/site-ai";

export const maxDuration = 26;

// Gera um rosto realista para o agente com IA (Gemini → OpenAI) e salva como foto de perfil (256×256)
export const POST = api(async (req, ctx) => {
  const { id } = await ctx.params;
  const b = await body<{ look?: string }>(req);
  const agent = await prisma.aiAgent.findUniqueOrThrow({ where: { id } });
  const role = agent.type === "sdr" ? "friendly sales consultant" : "welcoming customer service attendant";
  const prompt = `Professional studio headshot portrait of a ${role} named ${agent.name}, ${b.look?.trim() || "Brazilian, warm confident smile"}, wearing a modern thin headset with microphone, business casual outfit, looking at the camera, soft studio lighting, clean softly blurred modern office background with subtle teal and blue tones, photorealistic, centered face, square framing, no text, no logo, no watermark.`;
  const img = await generatePortrait(prompt);
  const out = await sharp(Buffer.from(img.b64, "base64")).resize(256, 256, { fit: "cover", position: "attention" }).jpeg({ quality: 84 }).toBuffer();
  return prisma.aiAgent.update({ where: { id }, data: { avatarUrl: `data:image/jpeg;base64,${out.toString("base64")}` } });
}, { module: "agentes" });
