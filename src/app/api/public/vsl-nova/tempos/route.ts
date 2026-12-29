import { vslNarration } from "@/lib/vsl";

export const dynamic = "force-dynamic";

// Duração de cada fala da narração (o vídeo é montado em cima destes tempos)
export async function GET() {
  return Response.json(await vslNarration().catch((e) => ({ error: (e as Error).message })), { headers: { "Cache-Control": "no-store" } });
}
