import { api, body } from "@/lib/api";
import { generateCreativeImage } from "@/lib/agents";

export const maxDuration = 60;

export const POST = api(async (req) => {
  const { prompt } = await body<{ prompt: string }>(req);
  if (!prompt) throw new Error("Prompt da imagem vazio.");
  return { imageId: await generateCreativeImage(prompt) };
}, { module: "trafego" });
