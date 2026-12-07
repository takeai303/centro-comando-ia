import { prisma } from "@/lib/db";
import { withSystem } from "@/lib/context";

export const dynamic = "force-dynamic";

// Clique rastreado do e-mail marketing → registra e redireciona para o link original
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const u = new URL(req.url).searchParams.get("u") ?? "";
  let target: URL | null = null;
  try { target = new URL(u); } catch { target = null; }
  if (!target || !/^https?:$/.test(target.protocol)) return new Response("Link inválido.", { status: 400 });
  if (/^[a-z0-9]{10,40}$/i.test(id)) {
    await withSystem(async () => {
      const now = new Date();
      await prisma.emailRecipient.updateMany({ where: { id, clickedAt: null }, data: { clickedAt: now } });
      await prisma.emailRecipient.updateMany({ where: { id, openedAt: null }, data: { openedAt: now } }); // clicou = abriu (imagens bloqueadas)
      await prisma.emailRecipient.updateMany({ where: { id }, data: { clicks: { increment: 1 } } });
    }).catch(() => {});
  }
  return Response.redirect(target.toString(), 302);
}
