import { api, body } from "@/lib/api";
import { suggestCaption } from "@/lib/ig-publish";

export const maxDuration = 120;

// Legenda com hashtags para postar o criativo
export const POST = api(async (req) => {
  const b = await body<{ brief?: string }>(req);
  return { caption: await suggestCaption(String(b.brief || "Criativo da empresa")) };
}, { module: "especialistas" });
