import { api } from "@/lib/api";
import { igDisconnect } from "@/lib/instagram-login";

export const POST = api(async () => { await igDisconnect(); return { ok: true }; }, { module: "instagram" });
