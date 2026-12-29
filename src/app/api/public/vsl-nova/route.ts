import { vslNovaStatus } from "@/lib/vsl";
import { appUrl } from "@/lib/settings";

export const dynamic = "force-dynamic";

// Link para assistir à VSL nova assim que a narração terminar de ser montada no servidor
export async function GET() {
  const s = await vslNovaStatus().catch(() => ({ status: "", media: "" }));
  if (s.media && s.status.endsWith(":ok")) return Response.redirect(`${appUrl()}/api/public/media/${s.media}`, 302);
  return new Response(`A VSL nova ainda está sendo montada (${s.status || "na fila"}). Atualize em alguns minutos.`, { status: 202, headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
