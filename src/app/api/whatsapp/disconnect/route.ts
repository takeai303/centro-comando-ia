import { api } from "@/lib/api";
import { disconnect } from "@/lib/whatsapp";

export const POST = api(async () => {
  await disconnect();
  return { ok: true };
}, { module: "whatsapp" });
