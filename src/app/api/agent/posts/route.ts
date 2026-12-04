import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";
import { postData, type PostInput } from "@/lib/posts";

export const dynamic = "force-dynamic";

export const GET = api(async () => prisma.scheduledPost.findMany({ where: { organizationId: currentOrgId() }, orderBy: { createdAt: "desc" } }), { module: "whatsapp" });

export const POST = api(async (req) => {
  const data = await postData(await body<PostInput>(req));
  return prisma.scheduledPost.create({ data: { organizationId: currentOrgId(), ...data } });
}, { module: "whatsapp" });
