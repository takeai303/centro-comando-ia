import { api } from "@/lib/api";
import { getEmail } from "@/lib/email";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export const GET = api(async (req) => {
  const id = new URL(req.url).searchParams.get("id");
  if (!id) throw new Error("id obrigatório");
  return getEmail(id);
}, { module: "emails" });
