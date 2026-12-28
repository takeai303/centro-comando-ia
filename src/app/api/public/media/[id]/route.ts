import { publicMediaBytes } from "@/lib/product-media";

export const dynamic = "force-dynamic";

// Foto/vídeo de produto (link enviado ao cliente e prévia no painel). Suporta Range (vídeo em partes de até 4 MB)
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const range = req.headers.get("range");
  const m = range?.match(/bytes=(\d+)-(\d*)/);
  const start = m ? Number(m[1]) : 0;
  const end = m && m[2] ? Number(m[2]) : null;
  const r = await publicMediaBytes(id, start, end, !m); // sem Range: manda o arquivo inteiro (o Instagram baixa assim)
  if (!r) return new Response("Não encontrada", { status: 404 });
  const partial = Boolean(m) || r.end < r.total - 1;
  return new Response(new Uint8Array(r.body), {
    status: partial ? 206 : 200,
    headers: {
      "Content-Type": r.mime, "Accept-Ranges": "bytes", "Content-Length": String(r.body.length), "Cache-Control": "public, max-age=31536000, immutable",
      ...(partial ? { "Content-Range": `bytes ${r.start}-${r.end}/${r.total}` } : {}),
    },
  });
}
