import { api } from "@/lib/api";
import { appUrl } from "@/lib/settings";
import { manychatKey, manychatUrl } from "@/lib/manychat";

export const dynamic = "force-dynamic";

// URL do webhook pronta para colar no ManyChat
export const GET = api(async (req) => ({ url: manychatUrl(appUrl(req), await manychatKey(true)) }), { module: "instagram" });
