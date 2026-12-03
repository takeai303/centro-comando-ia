import { api } from "@/lib/api";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";
export const GET = api(async () => prisma.activityLog.findMany({ orderBy: { createdAt: "desc" }, take: 15 }));
