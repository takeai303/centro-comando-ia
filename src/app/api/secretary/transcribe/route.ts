import { api } from "@/lib/api";
import { transcribeAudio } from "@/lib/ai";

export const maxDuration = 30;

// Fallback de reconhecimento de voz (navegadores sem SpeechRecognition)
export const POST = api(async (req) => {
  const mime = req.headers.get("content-type") || "audio/webm";
  const buf = Buffer.from(await req.arrayBuffer());
  if (buf.length > 8 * 1024 * 1024) throw new Error("Áudio muito longo.");
  return { text: await transcribeAudio(buf.toString("base64"), mime) };
}, { module: "secretario" });
