import { api } from "@/lib/api";
import { brevoTrace } from "@/lib/brevo";

export const dynamic = "force-dynamic";

// O que aconteceu com os últimos e-mails enviados para um endereço (consulta os logs da Brevo)
export const GET = api(async (req) => {
  const email = (new URL(req.url).searchParams.get("email") || "").trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error("Informe um e-mail válido.");
  return brevoTrace(email);
}, { module: "marketing" });
