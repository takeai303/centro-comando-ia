import bcrypt from "bcryptjs";
import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";

export const POST = api(async (req, _ctx, app) => {
  if (app.impersonating) throw new Error("Você está acessando como cliente. Volte ao Super Admin para alterar a sua conta.");
  const { current, next, email, name } = await body<{ current: string; next?: string; email?: string; name?: string }>(req);
  const user = await prisma.user.findUnique({ where: { id: app.userId } });
  if (!user || !(await bcrypt.compare(current ?? "", user.passwordHash))) throw new Error("Senha atual incorreta.");
  if (next && next.length < 8) throw new Error("A nova senha precisa ter pelo menos 8 caracteres.");
  await prisma.user.update({
    where: { id: user.id },
    data: {
      ...(next ? { passwordHash: await bcrypt.hash(next, 10) } : {}),
      ...(email ? { email: email.trim().toLowerCase() } : {}),
      ...(name ? { name } : {}),
    },
  });
  return { ok: true };
});
