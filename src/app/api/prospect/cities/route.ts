import { api } from "@/lib/api";
import { ibgeCities } from "@/lib/prospect";

export const GET = api(async (req) => {
  const uf = new URL(req.url).searchParams.get("uf") ?? "";
  if (!/^[A-Za-z]{2}$/.test(uf)) throw new Error("UF inválida.");
  return ibgeCities(uf);
}, { module: "prospeccao" });
