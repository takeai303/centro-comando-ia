import { withSystem } from "@/lib/context";
import { devAppPublic } from "@/lib/dev";

export const dynamic = "force-dynamic";

// Link público dos programas/apps do Desenvolvedor Web. Roda isolado (sandbox): não acessa o painel nem os dados de quem abre.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const app = await withSystem(() => devAppPublic(id)).catch(() => null);
  if (!app) return new Response("Não encontrado", { status: 404 });
  const download = new URL(req.url).searchParams.has("baixar");
  const file = app.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9 _-]/g, "").trim().replace(/\s+/g, "-") || "app";
  return new Response(app.html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": "sandbox allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads",
      "X-Robots-Tag": "noindex",
      "Cache-Control": "no-store",
      ...(download ? { "Content-Disposition": `attachment; filename="${file}.html"` } : {}),
    },
  });
}
