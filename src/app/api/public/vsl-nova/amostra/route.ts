import { vslVoiceSample } from "@/lib/vsl";

export const dynamic = "force-dynamic";

// Amostra curta da voz do narrador da VSL (para aprovar a voz clonada)
export async function GET() {
  try {
    const s = await vslVoiceSample();
    return new Response(new Uint8Array(s.buf), { headers: { "Content-Type": "audio/mpeg", "X-Voice": encodeURIComponent(s.name || ""), "Cache-Control": "no-store" } });
  } catch (e) {
    return new Response(`Não consegui gerar a amostra: ${(e as Error).message}`, { status: 500, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}
