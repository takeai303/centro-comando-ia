import { api } from "@/lib/api";
import { getStatus } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

export const GET = api(async (req) => getStatus(new URL(req.url).searchParams.get("qr") === "1"), { module: "whatsapp" });
