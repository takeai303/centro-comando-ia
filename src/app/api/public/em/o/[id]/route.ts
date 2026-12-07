import { prisma } from "@/lib/db";
import { withSystem } from "@/lib/context";

export const dynamic = "force-dynamic";
const GIF = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");

// Pixel de abertura do e-mail marketing
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (/^[a-z0-9]{10,40}$/i.test(id)) {
    await withSystem(async () => {
      await prisma.emailRecipient.updateMany({ where: { id, openedAt: null }, data: { openedAt: new Date() } });
      await prisma.emailRecipient.updateMany({ where: { id }, data: { opens: { increment: 1 } } });
    }).catch(() => {});
  }
  return new Response(GIF, { headers: { "Content-Type": "image/gif", "Cache-Control": "no-store, max-age=0" } });
}
